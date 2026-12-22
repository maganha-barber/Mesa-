import "server-only";
import { guardar, lerGuardado } from "./store";
import type { NumerosClarity, Fatia } from "./clarity-tipos";

/*
 * Números do Microsoft Clarity pra aba Cookies do admin, pela API de exportação dele.
 * Limites da Microsoft: últimos 3 dias e 10 pedidos por dia por projeto. Cada leitura gasta 5 (as VISOES
 * aqui embaixo), então o resultado fica guardado no banco e só é pedido de novo depois de 12 horas ou no botão.
 * Precisa de CLARITY_API_TOKEN na Vercel (Clarity › Settings › Data Export).
 */
const API = "https://www.clarity.ms/export-data/api/v1/project-live-insights";
const CHAVE = "clarity";
const VALIDADE = 12 * 3600_000;
const LIMITE_DIA = 10;
const VISOES = [["geral", []], ["tecnica", ["Device", "OS", "Browser"]], ["origem", ["Source", "Campaign"]], ["pagina", ["URL"]], ["pais", ["Country/Region"]]] as const;

type Linha = Record<string, string | number | null>;
type Metrica = { metricName: string; information: Linha[] };
interface Guardado { numeros: NumerosClarity | null; uso: { dia: string; n: number }; erro: string | null; tentouEm: string }

const id = () => process.env.NEXT_PUBLIC_CLARITY_ID?.trim() ?? "";
const token = () => process.env.CLARITY_API_TOKEN?.trim() ?? "";

async function pedir(dimensoes: readonly string[]): Promise<Metrica[]> {
  const u = new URL(API);
  u.searchParams.set("numOfDays", "3");
  dimensoes.forEach((d, i) => u.searchParams.set(`dimension${i + 1}`, d));
  const r = await fetch(u, { headers: { Authorization: `Bearer ${token()}` }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (r.status === 401 || r.status === 403) throw new Error("O token do Clarity não vale mais. Gere outro em Settings › Data Export.");
  if (r.status === 429) throw new Error("O Clarity já atendeu os 10 pedidos de hoje. Amanhã atualiza sozinho.");
  if (!r.ok) throw new Error(`O Clarity respondeu com erro ${r.status}.`);
  const j: unknown = await r.json();
  return Array.isArray(j) ? j.filter((m) => typeof m?.metricName === "string" && Array.isArray(m.information)) : [];
}

// A Microsoft só documenta os campos de "Traffic"; os outros são achados pelo jeito do nome.
const limpo = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
const linhas = (m: Metrica[], nome: string) => m.find((x) => limpo(x.metricName) === limpo(nome))?.information ?? [];
function campo(l: Linha | undefined, ...padroes: RegExp[]): number | null {
  for (const re of padroes) for (const [k, v] of Object.entries(l ?? {})) {
    const n = re.test(k) && v !== null && v !== "" ? Number(v) : NaN;
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function fatias(m: Metrica[], dimensao: string): Fatia[] {
  const soma = new Map<string, number>();
  for (const l of linhas(m, "Traffic")) {
    const n = campo(l, /^totalsessioncount$/i) ?? 0;
    const k = Object.keys(l).find((x) => limpo(x) === limpo(dimensao) || (dimensao === "Country/Region" && /country|region/i.test(x)));
    let nome = String((k && l[k]) || "Outros");
    // só o caminho da página: o resto do endereço pode trazer parâmetros
    if (dimensao === "URL") try { nome = new URL(nome).pathname; } catch { /* já veio sem endereço */ }
    if (n > 0) soma.set(nome, (soma.get(nome) ?? 0) + n);
  }
  return [...soma].map(([nome, n]) => ({ nome, n })).sort((a, b) => b.n - a.n).slice(0, 8);
}

async function ler(uso: Guardado["uso"]): Promise<NumerosClarity> {
  const r: Record<string, Metrica[]> = {};
  for (const [visao, dims] of VISOES) { uso.n++; r[visao] = await pedir(dims); }
  const g = r.geral, t = linhas(g, "Traffic")[0];
  const trava = (nome: string) => {
    const l = linhas(g, nome)[0], pct = campo(l, /withmetricpercent/i, /^(?!.*without).*percent/i), total = campo(l, /^sessionscount$/i);
    return { pct, visitas: pct === null || total === null ? null : Math.round((total * pct) / 100) };
  };
  return {
    em: new Date().toISOString(),
    visitas: campo(t, /^totalsessioncount$/i), robos: campo(t, /bot/i), pessoas: campo(t, /usercount/i), paginasPorVisita: campo(t, /pagespersession/i),
    rolagemPct: campo(linhas(g, "ScrollDepth")[0], /average|scroll|depth/i), tempoAtivoSeg: campo(linhas(g, "EngagementTime")[0], /active/i),
    travas: { raiva: trava("RageClickCount"), mortos: trava("DeadClickCount"), voltou: trava("QuickbackClick"), rolou: trava("ExcessiveScroll"), erro: trava("ErrorClickCount") },
    aparelhos: fatias(r.tecnica, "Device"), sistemas: fatias(r.tecnica, "OS"), navegadores: fatias(r.tecnica, "Browser"),
    origens: fatias(r.origem, "Source"), campanhas: fatias(r.origem, "Campaign").filter((f) => f.nome !== "Outros"),
    paginas: fatias(r.pagina, "URL"), paises: fatias(r.pais, "Country/Region"),
  };
}

export async function resumoClarity(forcar = false) {
  const base = { id: id(), temToken: !!token() };
  if (!base.temToken) return { ...base, numeros: null, aviso: null };
  const g = (await lerGuardado(CHAVE)) as Guardado | null;
  const velho = !g || Date.now() - Date.parse(g.tentouEm) > VALIDADE;
  if (!(velho || forcar)) return { ...base, numeros: g?.numeros ?? null, aviso: g?.erro ?? null };

  const dia = new Date().toISOString().slice(0, 10);
  const uso = { dia, n: g?.uso.dia === dia ? g.uso.n : 0 };
  if (uso.n + VISOES.length > LIMITE_DIA) return { ...base, numeros: g?.numeros ?? null, aviso: "Os pedidos de hoje ao Clarity acabaram (são 10 por dia). Amanhã atualiza sozinho." };
  let numeros = g?.numeros ?? null, erro: string | null = null;
  try { numeros = await ler(uso); } catch (e) {
    console.error("[clarity]", e);
    erro = (e as Error).name === "TimeoutError" ? "O Clarity demorou demais pra responder. Tente de novo mais tarde." : (e as Error).message;
  }
  await guardar(CHAVE, { numeros, uso, erro, tentouEm: new Date().toISOString() } satisfies Guardado);
  return { ...base, numeros, aviso: erro };
}
