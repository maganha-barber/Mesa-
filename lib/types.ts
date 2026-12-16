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
}

export interface Table {
  id: string;
  restaurantId: string;
  number: number;
  token: string; // vai no QR code: /m/<token>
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
}

export interface OrderLine {
  itemId: string;
  name: string;
  priceCents: number;
  qty: number;
  note: string;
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

export interface LinhaConta { name: string; priceCents: number; qty: number; totalCents: number }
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
      const k = `${l.itemId}|${l.priceCents}`;
      const cur = mapa.get(k) ?? { name: l.name, priceCents: l.priceCents, qty: 0, totalCents: 0 };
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
