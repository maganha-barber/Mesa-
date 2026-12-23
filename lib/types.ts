import type { TextosBoasVindas } from "./boasVindas";
import type { Tema } from "./tema";
import type { NoRodizio, Rodizio } from "./rodizio";
import type { Ingrediente, LinhaReceita } from "./estoque";
import { descreverEscolhas, type ExtraLinha, type GrupoOpcoes, type Variacao } from "./opcoes";

export type OrderStatus = "recebido" | "preparando" | "pronto" | "entregue" | "cancelado";
export type CallType = "garcom" | "conta";

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  coverPhoto: string;
  address: string;
  hours: string;
  isDemo: boolean;
  serviceFeePct: number; // taxa de serviço, em %, de 0 a 30
  plan: "mesa" | "salao";
  billing: "mensal" | "anual";
  /** plano que passa a valer na próxima mensalidade (descida marcada); null = segue o mesmo */
  proximoPlano?: "mesa" | "salao" | null;
  /** mesas compradas além do limite do plano Mesa */
  mesasExtras?: number;
  hasStaffPin: boolean; // a senha dos garçons nunca sai do servidor, só se existe
  /** cupom da assinatura. Com desconto: tira por mês até `ate`. Sem desconto (0): dias grátis, e `ate` é o último deles */
  coupon?: { codigo: string; descontoCents: number; ate: string } | null;
  /** mensalidade paga até essa data (null = ainda não pagou nenhuma) */
  paidUntil?: string | null;
  /** assinatura cancelada: quando o acesso acaba (null = normal) */
  cancelaEm?: string | null;
  /** fim dos dias grátis da casa nova */
  testeAte?: string | null;
  /** couvert artístico por pessoa; só entra na conta com `couvertOn` (noite de música) */
  couvertCents: number;
  couvertOn: boolean;
  /** cores da casa no cardápio da mesa; null = cores do Mesaí */
  tema: Tema | null;
  /** rodízio da casa (preço por pessoa); null = a casa não tem */
  rodizio: Rodizio | null;
  /** textos da tela de boas-vindas (null = textos padrão) */
  boasVindas?: TextosBoasVindas | null;
}

export interface Table {
  id: string;
  restaurantId: string;
  number: number;
  token: string; // vai no QR code: /m/<token>
  openedAt: string | null; // começo da conta atual; fechar a conta põe "agora" e a mesa volta zerada
  people: number | null; // pessoas na mesa, pro couvert; zera ao fechar a conta
}

/** Desde quando contam os pedidos da conta aberta. Sem fechamento registrado, as últimas 6h. Nunca mais de 16h. */
export function inicioSessao(t: Pick<Table, "openedAt">, agora = Date.now(), demo = false) {
  // casa de exemplo: a conta "fecha sozinha" em 30 min, pro próximo visitante ver as boas-vindas de novo
  const teto = agora - (demo ? 30 * 60_000 : 16 * 3600_000);
  return t.openedAt ? Math.max(Date.parse(t.openedAt), teto) : agora - 6 * 3600_000;
}

/** A conta aberta de uma mesa, com taxa e couvert: a mesma que o cliente vê. Pedido de quem já saiu não entra. */
export function contaAberta(d: Pick<PanelView, "restaurant" | "tables" | "orders">, tableId: string) {
  const mesa = d.tables.find((t) => t.id === tableId);
  const pedidos = mesa ? mesasOcupadas([mesa], d.orders).get(tableId)?.pedidos ?? [] : [];
  return contaDaMesa(pedidos, d.restaurant.serviceFeePct, couvertDaMesa(d.restaurant, mesa));
}

/** A conta que está aberta em cada mesa (pedidos não cancelados desde o início da sessão). */
export function mesasOcupadas(tables: Table[], orders: Order[]) {
  const m = new Map<string, { pedidos: Order[]; totalCents: number }>();
  for (const t of tables) {
    const desde = inicioSessao(t);
    const pedidos = orders.filter((o) => o.tableId === t.id && o.status !== "cancelado" && Date.parse(o.createdAt) >= desde);
    if (pedidos.length) m.set(t.id, { pedidos, totalCents: pedidos.reduce((s, o) => s + o.totalCents, 0) });
  }
  return m;
}

export interface Category {
  id: string;
  restaurantId: string;
  name: string;
  position: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string;
  priceCents: number;
  photo: string; // caminho em /public ou URL do Storage
  available: boolean;
  variantLabel: string; // "Tamanho", "Sabor"… vazio = sem variação
  variants: Variacao[];
  groups: GrupoOpcoes[];
  rodizio: NoRodizio; // se entra no rodízio da casa
  receita?: LinhaReceita[]; // ingredientes de uma porção (só o painel recebe)
  semEstoque?: boolean; // algum ingrediente da receita não dá mais uma porção
}

export interface OrderLine {
  itemId: string;
  name: string;
  priceCents: number;
  qty: number;
  note: string;
  variant?: string; // nome da variação escolhida
  extras?: ExtraLinha[]; // escolhas e adicionais
  /** "pessoa" = a cobrança do rodízio (qty = pessoas); "item" = prato que saiu de graça porque a mesa está no rodízio */
  rodizio?: "pessoa" | "item";
}

export interface Order {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: number;
  lines: OrderLine[];
  totalCents: number;
  status: OrderStatus;
  cancelReason: string; // aparece pro cliente quando a casa cancela
  unpaidReason?: string; // a conta foi fechada sem pagamento: o motivo que o garçom deu
  estoqueBaixado?: boolean; // a receita dos pratos já saiu do estoque (ao marcar Pronto)
  createdAt: string;
}

export interface Call {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: number;
  type: CallType;
  createdAt: string;
  resolvedAt: string | null;
}

/** O que a tela da mesa recebe. */
/**
 * O que o cliente da mesa pode ver da casa: tira o que é da assinatura (plano, período, cupom) e o endereço do painel.
 * Tudo que vai pra mesa passa por aqui.
 */
export const casaPraMesa = (r: Restaurant): Restaurant => ({ ...r, slug: "", plan: "mesa", billing: "mensal", proximoPlano: null, mesasExtras: 0, coupon: null, paidUntil: null, testeAte: null, cancelaEm: null });

/** Pedidos seguidos que uma mesa pode mandar por minuto (evita alguém inundar a cozinha). */
export const PEDIDOS_POR_MINUTO = 6;

export interface TableView {
  restaurant: Restaurant;
  table: Table;
  categories: Category[];
  items: MenuItem[];
  orders: Order[]; // pedidos desta mesa na sessão aberta
  openCalls: Call[];
}

/** O que o painel do restaurante recebe. */
export interface PanelView {
  restaurant: Restaurant;
  tables: Table[];
  categories: Category[];
  items: MenuItem[];
  orders: Order[];
  openCalls: Call[];
  ingredientes: Ingrediente[];
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  recebido: "Recebido",
  preparando: "Preparando",
  pronto: "Pronto",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  recebido: "preparando",
  preparando: "pronto",
  pronto: "entregue",
};

/** O que o dono vê ao entrar: as casas dele. */
export interface MyRestaurant {
  slug: string;
  name: string;
  role: "dono" | "equipe";
}

export const MOTIVOS_CANCELAMENTO = ["Acabou o ingrediente", "Pedido em dobro", "O cliente pediu pra cancelar", "A cozinha não vai conseguir fazer"];

export interface LinhaConta { name: string; detalhe: string; priceCents: number; qty: number; totalCents: number }
export interface Conta {
  linhas: LinhaConta[];
  subtotalCents: number;
  taxaPct: number;
  taxaCents: number;
  /** couvert: valor por pessoa, pessoas e total (0 quando a casa não cobra hoje) */
  couvertPorPessoaCents: number;
  pessoas: number;
  couvertCents: number;
  totalCents: number;
  cancelados: Order[];
}

/** A conta da mesa: soma o que foi pedido (menos o cancelado), junta itens iguais e aplica a taxa de serviço. */
/** Couvert da mesa: valor por pessoa × pessoas, se a casa cobra hoje. Sem pessoas informadas, conta 1. */
export function couvertDaMesa(r: Pick<Restaurant, "couvertCents" | "couvertOn">, t: Pick<Table, "people"> | null | undefined) {
  if (!r.couvertOn || !r.couvertCents) return null;
  return { porPessoaCents: r.couvertCents, pessoas: Math.max(1, t?.people ?? 1) };
}

export function contaDaMesa(orders: Order[], taxaPct: number, couvert: { porPessoaCents: number; pessoas: number } | null = null): Conta {
  const validos = orders.filter((o) => o.status !== "cancelado");
  const mapa = new Map<string, LinhaConta>();
  for (const o of [...validos].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    for (const l of o.lines) {
      const detalhe = descreverEscolhas(l.variant, l.extras);
      const k = `${l.itemId}|${l.priceCents}|${detalhe}`;
      const cur = mapa.get(k) ?? { name: l.name, detalhe, priceCents: l.priceCents, qty: 0, totalCents: 0 };
      cur.qty += l.qty;
      cur.totalCents += l.qty * l.priceCents;
      mapa.set(k, cur);
    }
  }
  const subtotalCents = validos.reduce((s, o) => s + o.totalCents, 0);
  const pct = Number.isFinite(taxaPct) ? Math.min(30, Math.max(0, taxaPct)) : 0;
  const taxaCents = Math.round((subtotalCents * pct) / 100);
  // couvert só entra se a mesa pediu alguma coisa (mesa vazia não paga música)
  const pessoas = couvert && validos.length ? couvert.pessoas : 0;
  const couvertCents = couvert ? couvert.porPessoaCents * pessoas : 0;
  return {
    linhas: [...mapa.values()], subtotalCents, taxaPct: pct, taxaCents,
    couvertPorPessoaCents: couvert?.porPessoaCents ?? 0, pessoas, couvertCents,
    totalCents: subtotalCents + taxaCents + couvertCents,
    cancelados: orders.filter((o) => o.status === "cancelado"),
  };
}

/** Divide em partes iguais sem perder centavo: os que sobram vão um pra cada um dos primeiros. */
export function dividirConta(totalCents: number, pessoas: number): { pessoas: number; cents: number }[] {
  const base = Math.floor(totalCents / pessoas), sobra = totalCents - base * pessoas;
  return [...(sobra ? [{ pessoas: sobra, cents: base + 1 }] : []), { pessoas: pessoas - sobra, cents: base }];
}

export const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export function brl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
