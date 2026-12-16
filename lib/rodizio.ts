/**
 * Rodízio: a mesa paga um valor por pessoa e pede à vontade o que estiver marcado como "entra no rodízio".
 *
 * - A casa liga o rodízio no painel (preço por pessoa, nome, limite de itens por rodada).
 * - Cada prato diz se entra: "nao" (cobra sempre, ex.: bebida), "inclui" (grátis pra quem está no rodízio,
 *   pago na carta) ou "so" (só existe no rodízio, ex.: porção de rodízio).
 * - A mesa entra no rodízio dizendo quantas pessoas. Isso vira uma linha na conta ("Rodízio × 4"), já entregue.
 *   É essa linha que diz se a mesa está no rodízio: se a casa cancelar, a mesa volta pra carta.
 * O servidor decide o preço de tudo; a tela só mostra.
 */
import type { MenuItem, Order, OrderLine } from "./types";

export type NoRodizio = "nao" | "inclui" | "so";
export interface Rodizio { on: boolean; precoCents: number; nome: string; detalhe: string; limite: number }

export const RODIZIO_PADRAO: Rodizio = { on: false, precoCents: 0, nome: "Rodízio", detalhe: "", limite: 0 };
/** Id fixo da linha "Rodízio × pessoas" na conta (não é um prato do cardápio). */
export const ID_RODIZIO = "rodizio";

export function lerRodizio(v: unknown): Rodizio | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const precoCents = Math.round(Number(r.precoCents));
  return {
    on: r.on === true && precoCents > 0,
    precoCents: Number.isFinite(precoCents) && precoCents > 0 ? precoCents : 0,
    nome: typeof r.nome === "string" && r.nome.trim() ? r.nome.trim().slice(0, 40) : "Rodízio",
    detalhe: typeof r.detalhe === "string" ? r.detalhe.trim().slice(0, 200) : "",
    limite: Math.min(50, Math.max(0, Math.floor(Number(r.limite) || 0))),
  };
}

export const lerNoRodizio = (v: unknown): NoRodizio => (v === "inclui" || v === "so" ? v : "nao");

/** A mesa está no rodízio se tem uma linha de rodízio não cancelada nesta sessão. */
export const pessoasNoRodizio = (orders: Order[]) =>
  orders.filter((o) => o.status !== "cancelado").flatMap((o) => o.lines).filter((l) => l.rodizio === "pessoa").reduce((s, l) => s + l.qty, 0);
export const mesaNoRodizio = (orders: Order[]) => pessoasNoRodizio(orders) > 0;

/** Os dois cardápios da mesa. Numa mesa mista (2 no rodízio, 2 na carta) cada pedido sai de um deles. */
export type Cardapio = "rodizio" | "carta";

/** Se este prato sai de graça: pedido pelo cardápio do rodízio, numa mesa que está no rodízio. */
export const gratisNoRodizio = (item: Pick<MenuItem, "rodizio">, pelaRodizio: boolean) => pelaRodizio && item.rodizio !== "nao";

/** O que cada cardápio mostra: o do rodízio só o que entra nele; a carta tudo menos o "só no rodízio". */
export const noCardapio = (item: Pick<MenuItem, "rodizio">, cardapio: Cardapio) =>
  cardapio === "rodizio" ? item.rodizio !== "nao" : item.rodizio !== "so";

/** Etiqueta do pedido na cozinha: de qual cardápio veio. */
export function origemDoPedido(lines: OrderLine[]): "rodizio" | "carta" | "misto" | null {
  const comida = lines.filter((l) => l.rodizio !== "pessoa");
  if (!comida.length) return null;
  const r = comida.some((l) => l.rodizio === "item"), c = comida.some((l) => !l.rodizio);
  return r && c ? "misto" : r ? "rodizio" : "carta";
}

export function linhaDoRodizio(r: Rodizio, pessoas: number): OrderLine {
  return { itemId: ID_RODIZIO, name: r.nome, priceCents: r.precoCents, qty: pessoas, note: "", rodizio: "pessoa" };
}

/** Casa de exemplo: rodízio de massas, pra quem testa ver as duas abas. */
export const RODIZIO_DEMO: Rodizio = { on: true, precoCents: 6990, nome: "Rodízio de massas", detalhe: "Massas, risoto e entradas à vontade", limite: 6 };
export const NO_RODIZIO_DEMO = ["Bruschetta", "Batata rústica", "Bolinho de bacalhau", "Massa do seu jeito", "Fettuccine Alfredo", "Lasanha à bolonhesa", "Risoto de cogumelos"];
