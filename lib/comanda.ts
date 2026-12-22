/* Comanda impressa: monta o papel do pedido e manda pra impressora deste computador. Só roda no navegador. */
import type { ExtraLinha } from "./opcoes";
import type { Order } from "./types";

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

let fila: Promise<void> = Promise.resolve();
/** Uma comanda por vez, cada uma no seu papel (a impressora corta entre elas). */
export function imprimirComanda(o: Pick<Order, "tableNumber" | "createdAt" | "lines">, papel: Papel) {
  fila = fila.then(() => new Promise<void>((pronto) => {
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true");
    f.tabIndex = -1;
    f.style.cssText = "position:fixed;left:-9999px;top:0;width:80mm;height:200mm;border:0";
    f.srcdoc = htmlDaComanda(o, papel);
    f.onload = () => {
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
export interface AjusteImpressao { ligada: boolean; papel: Papel }
const chaveAjuste = (slug: string) => `mesai:impressao:${slug}`;
const chaveFeitas = (slug: string) => `mesai:impressas:${slug}`;

export function lerImpressao(slug: string): AjusteImpressao {
  try {
    const v = JSON.parse(localStorage.getItem(chaveAjuste(slug)) ?? "{}");
    return { ligada: v.ligada === true, papel: v.papel === 58 ? 58 : 80 };
  } catch { return { ligada: false, papel: 80 }; }
}
export const salvarImpressao = (slug: string, a: AjusteImpressao) => localStorage.setItem(chaveAjuste(slug), JSON.stringify(a));

function lerFeitas(slug: string): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(chaveFeitas(slug)) ?? "[]")); } catch { return new Set(); }
}
/** Ao ligar: o que já está na tela conta como impresso, senão sai a noite inteira de uma vez. */
export const marcarImpressas = (slug: string, orders: Order[]) => localStorage.setItem(chaveFeitas(slug), JSON.stringify(orders.map((o) => o.id)));

/** Separa os pedidos novos que ainda não saíram no papel e já marca. A trava evita comanda em dobro com duas abas abertas. */
export async function pegarNovas(slug: string, orders: Order[]): Promise<Order[]> {
  const pegar = () => {
    const feitas = lerFeitas(slug);
    const novas = orders.filter((o) => o.status === "recebido" && !feitas.has(o.id));
    // guarda só o que o servidor ainda manda (últimas 24h), pra lista não crescer pra sempre
    if (novas.length) localStorage.setItem(chaveFeitas(slug), JSON.stringify(orders.filter((o) => feitas.has(o.id) || novas.includes(o)).map((o) => o.id)));
    return novas.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  };
  return navigator.locks ? navigator.locks.request(chaveFeitas(slug), pegar) : pegar();
}
