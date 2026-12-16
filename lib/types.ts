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

export function brl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
