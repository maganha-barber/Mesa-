/* Comanda impressa: monta o papel do pedido e manda pra impressora deste computador. Só roda no navegador. */
import type { ExtraLinha } from "./opcoes";
import { brl, contaAberta, pct, type Call, type Conta, type Order, type PanelView } from "./types";

export type Papel = 80 | 58;

/** Escolhas da linha agrupadas: [["Proteína", "Salmão, 2× Frango"], …] */
export function gruposDaLinha(extras: ExtraLinha[] | undefined): [string, string][] {
  const m = new Map<string, string[]>();
  for (const e of extras ?? []) m.set(e.group, [...(m.get(e.group) ?? []), `${e.qty > 1 ? `${e.qty}× ` : ""}${e.name}`]);
  return [...m].map(([g, ns]) => [g, ns.join(", ")]);
}

// nome de prato e observação vêm de fora: nada entra no papel sem passar por aqui
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** O HTML da comanda, na largura da bobina. Preto no branco: térmica não faz cinza. */
export function htmlDaComanda(o: Pick<Order, "tableNumber" | "createdAt" | "lines">, papel: Papel) {
  const quando = new Date(o.createdAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const itens = o.lines.map((l) => `<li><p class="item"><b>${l.qty}x</b> ${esc(l.name)}${l.variant ? ` (${esc(l.variant)})` : ""}</p>${
    gruposDaLinha(l.extras).map(([g, ns]) => `<p>${esc(g)}: ${esc(ns)}</p>`).join("")}${
    l.note ? `<p class="obs">OBS: ${esc(l.note)}</p>` : ""}</li>`).join("");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Mesa ${o.tableNumber}</title><style>
@page{margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{width:${papel === 80 ? 72 : 48}mm;padding:3mm 1mm 8mm;color:#000;background:#fff;font:${papel === 80 ? 14 : 12}px/1.35 Arial,sans-serif;overflow-wrap:anywhere}
h1{font-size:${papel === 80 ? 38 : 30}px;line-height:1.1}
ul{list-style:none;border-top:2px dashed #000;margin-top:2mm}
li{padding:2mm 0;border-bottom:1px dashed #000;break-inside:avoid}
.item{font-size:${papel === 80 ? 18 : 15}px}.obs{margin-top:1mm;border:2px solid #000;padding:1mm;font-weight:700}
</style></head><body><h1>MESA ${o.tableNumber}</h1><p>${esc(quando)}</p><ul>${itens}</ul></body></html>`;
}

/** A conta que o garçom leva pra mesa. */
export function htmlDaConta(casa: string, mesa: number, c: Conta, papel: Papel, agora = new Date()) {
  const quando = agora.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const par = (nome: string, valor: string, classe = "") => `<div class="par ${classe}"><span>${esc(nome)}</span><b>${esc(valor)}</b></div>`;
  const itens = c.linhas.map((l) => `<li>${par(`${l.qty}x ${l.name}`, brl(l.totalCents))}${l.detalhe ? `<p>${esc(l.detalhe)}</p>` : ""}${l.qty > 1 && l.priceCents ? `<p>${esc(brl(l.priceCents))} cada</p>` : ""}</li>`).join("");
  const temMais = c.taxaCents > 0 || c.couvertCents > 0;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Conta da mesa ${mesa}</title><style>
@page{margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{width:${papel === 80 ? 72 : 48}mm;padding:3mm 1mm 8mm;color:#000;background:#fff;font:${papel === 80 ? 14 : 12}px/1.35 Arial,sans-serif;overflow-wrap:anywhere}
h1{font-size:${papel === 80 ? 20 : 17}px;line-height:1.2;text-align:center}.topo{display:flex;justify-content:space-between;gap:2mm;margin-top:2mm}
ul{list-style:none;border-top:2px dashed #000;border-bottom:2px dashed #000;margin:2mm 0;padding:1mm 0}
li{padding:1mm 0;break-inside:avoid}.par{display:flex;justify-content:space-between;gap:2mm}.par b{white-space:nowrap}
.total{font-size:${papel === 80 ? 24 : 19}px;font-weight:700;border-top:2px solid #000;margin-top:2mm;padding-top:2mm;break-inside:avoid}.total b{font-weight:inherit}
.fim{margin-top:4mm;text-align:center}
</style></head><body><h1>${esc(casa)}</h1><div class="topo"><b>Conta da mesa ${mesa}</b><span>${esc(quando)}</span></div><ul>${itens}</ul>${
    temMais ? par("Subtotal", brl(c.subtotalCents)) : ""}${
    c.taxaCents > 0 ? par(`Serviço ${pct(c.taxaPct)} (opcional)`, brl(c.taxaCents)) : ""}${
    c.couvertCents > 0 ? par(`Couvert (${c.pessoas} ${c.pessoas === 1 ? "pessoa" : "pessoas"})`, brl(c.couvertCents)) : ""}${
    par("TOTAL", brl(c.totalCents), "total")}<p class="fim">Obrigado e volte sempre!<br>Conferência de mesa.<br>Não é documento fiscal.</p></body></html>`;
}

let fila: Promise<void> = Promise.resolve();
export const imprimirComanda = (o: Pick<Order, "tableNumber" | "createdAt" | "lines">, papel: Papel) => imprimir(htmlDaComanda(o, papel));
/** Imprime a conta aberta da mesa. Mesa sem pedido não gasta papel. */
export function imprimirConta(d: Pick<PanelView, "restaurant" | "tables" | "orders">, tableId: string, papel: Papel) {
  const conta = contaAberta(d, tableId), mesa = d.tables.find((t) => t.id === tableId);
  if (!mesa || !conta.linhas.length) return Promise.resolve();
  return imprimir(htmlDaConta(d.restaurant.name, mesa.number, conta, papel));
}

/** Um papel por vez, cada um separado (a impressora corta entre eles). */
function imprimir(html: string) {
  fila = fila.then(() => new Promise<void>((pronto) => {
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true");
    f.tabIndex = -1;
    f.style.cssText = "position:fixed;left:-9999px;top:0;width:80mm;height:200mm;border:0";
    f.srcdoc = html;
    f.onload = () => {
      // o próximo papel não espera o relógio: com a aba escondida o Chrome atrasa os setTimeout
      f.contentWindow!.addEventListener("afterprint", () => pronto());
      try {
        f.contentWindow!.focus();
        f.contentWindow!.print(); // com a janela de impressão aberta, para aqui até fechar
      } catch (e) { console.error("[comanda] imprimir", e); }
      // tirar o papel da página cedo demais cancela a impressão em alguns navegadores
      setTimeout(() => { f.remove(); pronto(); }, 1500);
    };
    document.body.appendChild(f);
  }));
  return fila;
}

/* ───── Impressão automática: ligada por aparelho (só no computador que tem a impressora) ───── */
/** `ligada`: pedidos pra cozinha. `contas`: a conta, quando a mesa pede. Separadas porque a casa pode ter uma impressora em cada lugar. */
export interface AjusteImpressao { ligada: boolean; contas: boolean; papel: Papel }
const chaveAjuste = (slug: string) => `mesai:impressao:${slug}`;
const chaveFeitas = (slug: string) => `mesai:impressas:${slug}`;
const chaveContas = (slug: string) => `mesai:contas:${slug}`;

export function lerImpressao(slug: string): AjusteImpressao {
  try {
    const v = JSON.parse(localStorage.getItem(chaveAjuste(slug)) ?? "{}");
    return { ligada: v.ligada === true, contas: (v.contas ?? v.ligada) === true, papel: v.papel === 58 ? 58 : 80 };
  } catch { return { ligada: false, contas: false, papel: 80 }; }
}
export const salvarImpressao = (slug: string, a: AjusteImpressao) => localStorage.setItem(chaveAjuste(slug), JSON.stringify(a));

function lerIds(chave: string): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(chave) ?? "[]")); } catch { return new Set(); }
}
/** Ao ligar: o que já está na tela conta como impresso, senão sai a noite inteira de uma vez. */
export const marcarImpressas = (slug: string, orders: Order[]) => localStorage.setItem(chaveFeitas(slug), JSON.stringify(orders.map((o) => o.id)));

/** Separa os pedidos novos que ainda não saíram no papel e já marca. A trava evita comanda em dobro com duas abas abertas. */
export async function pegarNovas(slug: string, orders: Order[]): Promise<Order[]> {
  const pegar = () => {
    const feitas = lerIds(chaveFeitas(slug));
    const novas = orders.filter((o) => o.status === "recebido" && !feitas.has(o.id));
    // guarda só o que o servidor ainda manda (últimas 24h), pra lista não crescer pra sempre
    if (novas.length) localStorage.setItem(chaveFeitas(slug), JSON.stringify(orders.filter((o) => feitas.has(o.id) || novas.includes(o)).map((o) => o.id)));
    return novas.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  };
  return navigator.locks ? navigator.locks.request(chaveFeitas(slug), pegar) : pegar();
}

/** Ao ligar: conta que já estava pedida não sai de novo. */
export const marcarContas = (slug: string, chamados: Call[]) => localStorage.setItem(chaveContas(slug), JSON.stringify(chamados.map((c) => c.id)));

/** Mais velho que isso, o garçom já resolveu e só esqueceu de marcar. */
const MIN_CONTA_VELHA = 30;
/** Separa as mesas que acabaram de pedir a conta e já marca, com a mesma trava das comandas. */
export async function pegarContas(slug: string, chamados: Call[]): Promise<Call[]> {
  const pegar = () => {
    const feitas = lerIds(chaveContas(slug));
    const novas = chamados.filter((c) => c.type === "conta" && !feitas.has(c.id) && Date.now() - Date.parse(c.createdAt) < MIN_CONTA_VELHA * 60_000);
    if (novas.length) localStorage.setItem(chaveContas(slug), JSON.stringify([...feitas, ...novas.map((c) => c.id)].slice(-300)));
    return novas;
  };
  return navigator.locks ? navigator.locks.request(chaveContas(slug), pegar) : pegar();
}
