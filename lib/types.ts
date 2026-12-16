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
  hasStaffPin: boolean; // a senha dos garçons nunca sai do servidor, só se existe
  /** cupom da assinatura: desconto por mês até a data `ate` */
  coupon?: { codigo: string; descontoCents: number; ate: string } | null;
}

export interface Table {
  id: string;
  restaurantId: string;
  number: number;
  token: string; // vai no QR code: /m/<token>
  openedAt: string | null; // começo da conta atual; fechar a conta põe "agora" e a mesa volta zerada
}

/** Desde quando contam os pedidos da conta aberta. Sem fechamento registrado, as últimas 6h. Nunca mais de 16h. */
export function inicioSessao(t: Pick<Table, "openedAt">, agora = Date.now()) {
  const teto = agora - 16 * 3600_000;
  return t.openedAt ? Math.max(Date.parse(t.openedAt), teto) : agora - 6 * 3600_000;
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
}

export interface OrderLine {
  itemId: string;
  name: string;
  priceCents: number;
  qty: number;
  note: string;
  variant?: string; // nome da variação escolhida
  extras?: ExtraLinha[]; // escolhas e adicionais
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
  totalCents: number;
  cancelados: Order[];
}

/** A conta da mesa: soma o que foi pedido (menos o cancelado), junta itens iguais e aplica a taxa de serviço. */
export function contaDaMesa(orders: Order[], taxaPct: number): Conta {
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
  return {
    linhas: [...mapa.values()], subtotalCents, taxaPct: pct, taxaCents, totalCents: subtotalCents + taxaCents,
    cancelados: orders.filter((o) => o.status === "cancelado"),
  };
}

export const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export function brl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
