/**
 * Estoque: cada prato tem uma receita (ingrediente × quantidade). Quando a cozinha marca o pedido como
 * Pronto, a receita de cada prato sai do estoque. Prato que precisa de um ingrediente que não dá mais
 * esgota sozinho nas mesas e volta quando o estoque é reposto.
 * Serve pro servidor e pro navegador (sem nada de server-only aqui).
 */

export const UNIDADES = ["un", "g", "kg", "ml", "l"] as const;
export type Unidade = (typeof UNIDADES)[number];
export const NOME_UNIDADE: Record<Unidade, string> = { un: "unidades", g: "gramas", kg: "quilos", ml: "mililitros", l: "litros" };

export interface Ingrediente {
  id: string;
  restaurantId: string;
  name: string;
  unit: Unidade;
  qty: number; // quanto tem agora
  minQty: number; // abaixo disso o painel avisa que está acabando
}

/** Uma linha da receita: quanto de um ingrediente vai em UMA porção do prato. */
export interface LinhaReceita { ingredientId: string; qty: number }

export const MAX_INGREDIENTES = 300;
export const MAX_LINHAS_RECEITA = 30;

/** 1234.5 → "1.234,5"; até 3 casas, sem zeros sobrando. */
export const qtdTexto = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export function lerReceita(v: unknown): LinhaReceita[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((l) => ({ ingredientId: String(l?.ingredientId ?? ""), qty: Number(l?.qty) }))
    .filter((l) => l.ingredientId && Number.isFinite(l.qty) && l.qty > 0)
    .slice(0, MAX_LINHAS_RECEITA);
}

/** O prato não dá pra sair: algum ingrediente da receita tem menos do que uma porção pede. */
export function faltaEstoque(receita: LinhaReceita[], ingredientes: Map<string, Ingrediente>): boolean {
  return receita.some((l) => {
    const ing = ingredientes.get(l.ingredientId);
    return !!ing && ing.qty < l.qty; // ingrediente apagado não trava o prato
  });
}

export type SituacaoEstoque = "ok" | "baixo" | "acabou";
export function situacao(i: Ingrediente): SituacaoEstoque {
  if (i.qty <= 0) return "acabou";
  if (i.minQty > 0 && i.qty <= i.minQty) return "baixo";
  return "ok";
}

/**
 * Quanto de cada ingrediente um pedido gasta. `receitas`: itemId → receita.
 * Linha que não é prato do cardápio (rodízio, couvert) ou prato sem receita não gasta nada.
 */
export function consumoDoPedido(lines: { itemId: string; qty: number }[], receitas: Map<string, LinhaReceita[]>): Map<string, number> {
  const uso = new Map<string, number>();
  for (const l of lines) {
    for (const r of receitas.get(l.itemId) ?? []) uso.set(r.ingredientId, (uso.get(r.ingredientId) ?? 0) + r.qty * l.qty);
  }
  return uso;
}

/** Marca `semEstoque` em cada prato conforme o estoque de agora. */
export function comEstoque<T extends { receita?: LinhaReceita[] }>(items: T[], ingredientes: Ingrediente[]): (T & { semEstoque: boolean })[] {
  const porId = new Map(ingredientes.map((i) => [i.id, i]));
  return items.map((i) => ({ ...i, semEstoque: faltaEstoque(i.receita ?? [], porId) }));
}

/** Como o prato vai pra mesa e pra conferência do pedido: sem estoque = esgotado; a receita não sai do servidor. */
export function praMesa<T extends { available: boolean; semEstoque?: boolean; receita?: LinhaReceita[] }>(i: T): T {
  const { receita: _r, ...resto } = i;
  void _r;
  return { ...resto, available: i.available && !i.semEstoque } as T;
}

/** Arredonda pra 3 casas (evita 0.30000000000000004 no estoque). */
export const arred = (n: number) => Math.round(n * 1000) / 1000;
