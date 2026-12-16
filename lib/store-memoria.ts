import "server-only";
import { ApiError } from "./erros";
import { slugify, tableToken, validateOrderLines, type RawLine } from "./regras";
import type {
  Call, CallType, Category, MenuItem, MyRestaurant, Order, OrderStatus,
  PanelView, Restaurant, Table, TableView,
} from "./types";

/**
 * Banco em memória pra desenvolver sem Supabase.
 * Mesma interface da versão Supabase (store-supabase.ts). Usada quando não há chave do Supabase.
 * Reinicia quando o servidor reinicia.
 */
interface Db {
  restaurants: Restaurant[];
  tables: Table[];
  categories: Category[];
  items: MenuItem[];
  orders: Order[];
  calls: Call[];
  members: { restaurantId: string; userId: string; role: "dono" | "equipe" }[];
}

const uid = () => crypto.randomUUID();

function seed(): Db {
  const r: Restaurant = { id: uid(), slug: "demo", name: "Cantina da Praça", tagline: "Massa fresca e chope gelado",
    coverPhoto: "/fotos/salao.jpg", address: "Praça da Matriz, 41", hours: "Ter a dom · 11h30 às 23h", isDemo: true };
  const tables: Table[] = Array.from({ length: 8 }, (_, i) => ({
    id: uid(), restaurantId: r.id, number: i + 1, token: `demo-${i + 1}`,
  }));
  const cat = (name: string, position: number): Category => ({ id: uid(), restaurantId: r.id, name, position });
  const entradas = cat("Entradas", 1), pratos = cat("Pratos", 2), bebidas = cat("Bebidas", 3), sobremesas = cat("Sobremesas", 4);
  const it = (c: Category, name: string, description: string, price: number, photo: string): MenuItem => ({
    id: uid(), restaurantId: r.id, categoryId: c.id, name, description, priceCents: price, photo: `/fotos/${photo}`, available: true,
  });
  return {
    restaurants: [r],
    tables,
    categories: [entradas, pratos, bebidas, sobremesas],
    items: [
      it(entradas, "Bruschetta", "Pão italiano tostado, tomate, manjericão e azeite", 2890, "bruschetta.jpg"),
      it(entradas, "Batata rústica", "Com alecrim e maionese da casa", 3290, "batata.webp"),
      it(entradas, "Bolinho de bacalhau", "6 unidades", 3990, "bolinho.jpg"),
      it(pratos, "Fettuccine Alfredo", "Molho de creme de leite e parmesão", 5890, "fettuccine.jpg"),
      it(pratos, "Lasanha à bolonhesa", "Massa fresca, ragu de carne e queijo gratinado", 6290, "lasanha.jpg"),
      it(pratos, "Risoto de cogumelos", "Arbóreo, mix de cogumelos e grana padano", 6490, "risoto.jpg"),
      it(pratos, "Frango à parmegiana", "Com espaguete na manteiga e manjericão", 6990, "parmegiana.jpg"),
      it(bebidas, "Água sem gás", "500 ml", 600, "agua.jpg"),
      it(bebidas, "Água com gás", "500 ml", 650, "agua-gas.jpg"),
      it(bebidas, "Refrigerante lata", "Consulte os sabores", 790, "refri.jpg"),
      it(bebidas, "Suco natural", "Laranja, limão ou abacaxi", 1190, "suco.jpg"),
      it(bebidas, "Chope Pilsen", "300 ml", 1290, "chope.jpg"),
      it(sobremesas, "Tiramisù", "Receita da nonna", 2490, "tiramisu.jpg"),
      it(sobremesas, "Petit gâteau", "Com sorvete de creme", 2790, "petit-gateau.jpg"),
    ],
    orders: [],
    calls: [],
    members: [],
  };
}

const g = globalThis as unknown as { __mesaiDb?: Db };
const db = (g.__mesaiDb ??= seed());

function tableByToken(token: string) {
  const table = db.tables.find((t) => t.token === token);
  if (!table) throw new ApiError("Mesa não encontrada", 404);
  const restaurant = db.restaurants.find((r) => r.id === table.restaurantId)!;
  return { table, restaurant };
}

function restaurantBySlug(slug: string) {
  const r = db.restaurants.find((x) => x.slug === slug);
  if (!r) throw new ApiError("Restaurante não encontrado", 404);
  return r;
}

const byPosition = (a: Category, b: Category) => a.position - b.position;
const openCallsOf = (restaurantId: string, tableId?: string) =>
  db.calls.filter((c) => c.restaurantId === restaurantId && !c.resolvedAt && (!tableId || c.tableId === tableId));

export async function getTableView(token: string): Promise<TableView> {
  const { table, restaurant } = tableByToken(token);
  const since = Date.now() - 6 * 60 * 60 * 1000; // "sessão" da mesa: últimas 6h (até ter fechamento de conta)
  return {
    restaurant,
    table,
    categories: db.categories.filter((c) => c.restaurantId === restaurant.id).sort(byPosition),
    items: db.items.filter((i) => i.restaurantId === restaurant.id),
    orders: db.orders
      .filter((o) => o.tableId === table.id && Date.parse(o.createdAt) > since)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    openCalls: openCallsOf(restaurant.id, table.id),
  };
}

export async function placeOrder(token: string, lines: RawLine[]): Promise<Order> {
  const { table, restaurant } = tableByToken(token);
  const built = validateOrderLines(lines, db.items.filter((i) => i.restaurantId === restaurant.id));

  const order: Order = {
    id: uid(),
    restaurantId: restaurant.id,
    tableId: table.id,
    tableNumber: table.number,
    lines: built,
    totalCents: built.reduce((s, l) => s + l.priceCents * l.qty, 0),
    status: "recebido",
    createdAt: new Date().toISOString(),
  };
  db.orders.push(order);
  return order;
}

export async function callWaiter(token: string, type: CallType): Promise<Call> {
  const { table, restaurant } = tableByToken(token);
  if (type !== "garcom" && type !== "conta") throw new ApiError("Tipo de chamado inválido");
  // Não duplica: se já tem chamado aberto do mesmo tipo, devolve ele.
  const open = openCallsOf(restaurant.id, table.id).find((c) => c.type === type);
  if (open) return open;
  const call: Call = {
    id: uid(), restaurantId: restaurant.id, tableId: table.id, tableNumber: table.number,
    type, createdAt: new Date().toISOString(), resolvedAt: null,
  };
  db.calls.push(call);
  return call;
}

export async function getPanelView(slug: string): Promise<PanelView> {
  const r = restaurantBySlug(slug);
  const since = Date.now() - 24 * 60 * 60 * 1000;
  return {
    restaurant: r,
    tables: db.tables.filter((t) => t.restaurantId === r.id).sort((a, b) => a.number - b.number),
    categories: db.categories.filter((c) => c.restaurantId === r.id).sort(byPosition),
    items: db.items.filter((i) => i.restaurantId === r.id),
    orders: db.orders
      .filter((o) => o.restaurantId === r.id && Date.parse(o.createdAt) > since)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    openCalls: openCallsOf(r.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

export async function setOrderStatus(slug: string, orderId: string, status: OrderStatus) {
  const r = restaurantBySlug(slug);
  const o = db.orders.find((x) => x.id === orderId && x.restaurantId === r.id);
  if (!o) throw new ApiError("Pedido não encontrado", 404);
  if (!["recebido", "preparando", "pronto", "entregue", "cancelado"].includes(status)) throw new ApiError("Status inválido");
  o.status = status;
}

export async function resolveCall(slug: string, callId: string) {
  const r = restaurantBySlug(slug);
  const c = db.calls.find((x) => x.id === callId && x.restaurantId === r.id);
  if (!c) throw new ApiError("Chamado não encontrado", 404);
  c.resolvedAt = new Date().toISOString();
}

export async function setItemAvailable(slug: string, itemId: string, available: boolean) {
  const r = restaurantBySlug(slug);
  const i = db.items.find((x) => x.id === itemId && x.restaurantId === r.id);
  if (!i) throw new ApiError("Item não encontrado", 404);
  i.available = !!available;
}

export async function getRestaurantAccess(slug: string) {
  const r = restaurantBySlug(slug);
  return { id: r.id, isDemo: r.isDemo };
}

export async function isMember(restaurantId: string, userId: string) {
  return db.members.some((m) => m.restaurantId === restaurantId && m.userId === userId);
}

export async function listMyRestaurants(userId: string): Promise<MyRestaurant[]> {
  return db.members
    .filter((m) => m.userId === userId)
    .map((m) => {
      const r = db.restaurants.find((x) => x.id === m.restaurantId)!;
      return { slug: r.slug, name: r.name, role: m.role };
    });
}

export async function createRestaurant(userId: string, name: string, tableCount: number): Promise<{ slug: string }> {
  let slug = slugify(name);
  for (let n = 2; db.restaurants.some((r) => r.slug === slug); n++) slug = `${slugify(name)}-${n}`;
  const r: Restaurant = { id: uid(), slug, name, tagline: "", coverPhoto: "/fotos/salao.jpg", address: "", hours: "", isDemo: false };
  db.restaurants.push(r);
  db.members.push({ restaurantId: r.id, userId, role: "dono" });
  for (let i = 1; i <= tableCount; i++) db.tables.push({ id: uid(), restaurantId: r.id, number: i, token: tableToken() });
  ["Entradas", "Pratos", "Bebidas", "Sobremesas"].forEach((name, i) => db.categories.push({ id: uid(), restaurantId: r.id, name, position: i + 1 }));
  return { slug };
}
