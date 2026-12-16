import "server-only";
import { ApiError } from "./erros";
import { CALL_TYPES, ORDER_STATUSES, slugify, tableToken, validateOrderLines, type RawLine } from "./regras";
import { supabaseAdmin } from "./supabaseAdmin";
import type {
  Call, CallType, Category, MenuItem, MyRestaurant, Order, OrderStatus, PanelView, Restaurant, Table, TableView,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = () => supabaseAdmin();

/** Lança se o Supabase deu erro. Listas vêm sempre como array; maybeSingle pode vir null (o código confere). */
function check<T>(res: { data: T | null; error: { message: string; code?: string } | null }, what: string): T {
  if (res.error) {
    console.error(`[supabase] ${what}:`, res.error);
    throw new ApiError("Falha no banco, tente de novo", 500);
  }
  return res.data as T;
}

const toRestaurant = (r: any): Restaurant => ({
  id: r.id, slug: r.slug, name: r.name, tagline: r.tagline, coverPhoto: r.cover_photo,
  address: r.address, hours: r.hours, isDemo: r.is_demo,
});
const toTable = (t: any): Table => ({ id: t.id, restaurantId: t.restaurant_id, number: t.number, token: t.token });
const toCategory = (c: any): Category => ({ id: c.id, restaurantId: c.restaurant_id, name: c.name, position: c.position });
const toItem = (i: any): MenuItem => ({
  id: i.id, restaurantId: i.restaurant_id, categoryId: i.category_id, name: i.name, description: i.description,
  priceCents: i.price_cents, photo: i.photo, available: i.available,
});
const toOrder = (o: any): Order => ({
  id: o.id, restaurantId: o.restaurant_id, tableId: o.table_id, tableNumber: o.table_number, lines: o.lines,
  totalCents: o.total_cents, status: o.status, createdAt: o.created_at,
});
const toCall = (c: any): Call => ({
  id: c.id, restaurantId: c.restaurant_id, tableId: c.table_id, tableNumber: c.table_number, type: c.type,
  createdAt: c.created_at, resolvedAt: c.resolved_at,
});

async function tableByToken(token: string) {
  const row = check(await db().from("tables").select("*, restaurants(*)").eq("token", token).maybeSingle(), "mesa");
  if (!row) throw new ApiError("Mesa não encontrada", 404);
  return { table: toTable(row), restaurant: toRestaurant((row as any).restaurants) };
}

async function restaurantBySlug(slug: string) {
  const row = check(await db().from("restaurants").select("*").eq("slug", slug).maybeSingle(), "restaurante");
  if (!row) throw new ApiError("Restaurante não encontrado", 404);
  return toRestaurant(row);
}

async function menuOf(restaurantId: string) {
  const [cats, items] = await Promise.all([
    db().from("categories").select("*").eq("restaurant_id", restaurantId).order("position"),
    db().from("items").select("*").eq("restaurant_id", restaurantId).order("position"),
  ]);
  return { categories: check(cats, "categorias").map(toCategory), items: check(items, "itens").map(toItem) };
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

export async function getTableView(token: string): Promise<TableView> {
  const { table, restaurant } = await tableByToken(token);
  const [menu, orders, calls] = await Promise.all([
    menuOf(restaurant.id),
    db().from("orders").select("*").eq("table_id", table.id).gt("created_at", hoursAgo(6)).order("created_at", { ascending: false }).limit(50),
    db().from("calls").select("*").eq("table_id", table.id).is("resolved_at", null),
  ]);
  return {
    restaurant, table, ...menu,
    orders: check(orders, "pedidos da mesa").map(toOrder),
    openCalls: check(calls, "chamados da mesa").map(toCall),
  };
}

export async function placeOrder(token: string, lines: RawLine[]): Promise<Order> {
  const { table, restaurant } = await tableByToken(token);
  const ids = Array.isArray(lines) ? lines.map((l) => String(l?.itemId ?? "")).filter((x) => /^[0-9a-f-]{36}$/.test(x)) : [];
  const menu = ids.length
    ? check(await db().from("items").select("*").eq("restaurant_id", restaurant.id).in("id", ids), "itens do pedido").map(toItem)
    : [];
  const built = validateOrderLines(lines, menu);
  const row = check(await db().from("orders").insert({
    restaurant_id: restaurant.id, table_id: table.id, table_number: table.number, lines: built,
    total_cents: built.reduce((s, l) => s + l.priceCents * l.qty, 0),
  }).select().single(), "criar pedido");
  return toOrder(row);
}

export async function callWaiter(token: string, type: CallType): Promise<Call> {
  if (!CALL_TYPES.includes(type)) throw new ApiError("Tipo de chamado inválido");
  const { table, restaurant } = await tableByToken(token);
  const res = await db().from("calls").insert({
    restaurant_id: restaurant.id, table_id: table.id, table_number: table.number, type,
  }).select().single();
  // Já tem um aberto (índice único): devolve ele em vez de duplicar.
  if (res.error?.code === "23505") {
    const open = check(await db().from("calls").select("*").eq("table_id", table.id).eq("type", type).is("resolved_at", null).single(), "chamado aberto");
    return toCall(open);
  }
  return toCall(check(res, "criar chamado"));
}

export async function getPanelView(slug: string): Promise<PanelView> {
  const r = await restaurantBySlug(slug);
  const [tables, menu, orders, calls] = await Promise.all([
    db().from("tables").select("*").eq("restaurant_id", r.id).order("number"),
    menuOf(r.id),
    db().from("orders").select("*").eq("restaurant_id", r.id).gt("created_at", hoursAgo(24)).order("created_at", { ascending: false }).limit(500),
    db().from("calls").select("*").eq("restaurant_id", r.id).is("resolved_at", null).order("created_at"),
  ]);
  return {
    restaurant: r, ...menu,
    tables: check(tables, "mesas").map(toTable),
    orders: check(orders, "pedidos").map(toOrder),
    openCalls: check(calls, "chamados").map(toCall),
  };
}

export async function setOrderStatus(slug: string, orderId: string, status: OrderStatus) {
  if (!ORDER_STATUSES.includes(status)) throw new ApiError("Status inválido");
  const r = await restaurantBySlug(slug);
  const rows = check(await db().from("orders").update({ status }).eq("id", orderId).eq("restaurant_id", r.id).select("id"), "status do pedido");
  if (!rows.length) throw new ApiError("Pedido não encontrado", 404);
}

export async function resolveCall(slug: string, callId: string) {
  const r = await restaurantBySlug(slug);
  const rows = check(await db().from("calls").update({ resolved_at: new Date().toISOString() })
    .eq("id", callId).eq("restaurant_id", r.id).is("resolved_at", null).select("id"), "resolver chamado");
  if (!rows.length) throw new ApiError("Chamado não encontrado", 404);
}

export async function setItemAvailable(slug: string, itemId: string, available: boolean) {
  const r = await restaurantBySlug(slug);
  const rows = check(await db().from("items").update({ available: !!available }).eq("id", itemId).eq("restaurant_id", r.id).select("id"), "disponibilidade");
  if (!rows.length) throw new ApiError("Item não encontrado", 404);
}

export async function getRestaurantAccess(slug: string) {
  const r = await restaurantBySlug(slug);
  return { id: r.id, isDemo: r.isDemo };
}

export async function isMember(restaurantId: string, userId: string) {
  const row = check(await db().from("restaurant_members").select("user_id").eq("restaurant_id", restaurantId).eq("user_id", userId).maybeSingle(), "membro");
  return !!row;
}

export async function listMyRestaurants(userId: string): Promise<MyRestaurant[]> {
  const rows = check(await db().from("restaurant_members").select("role, restaurants(slug, name)").eq("user_id", userId), "minhas casas");
  return (rows as any[]).map((m) => ({ slug: m.restaurants.slug, name: m.restaurants.name, role: m.role }));
}

export async function createRestaurant(userId: string, name: string, tableCount: number): Promise<{ slug: string }> {
  // Tenta o slug do nome; se já existe, põe um número no fim.
  let created: any = null;
  for (let n = 1; n <= 20 && !created; n++) {
    const slug = n === 1 ? slugify(name) : `${slugify(name)}-${n}`;
    const res = await db().from("restaurants").insert({ slug, name }).select().single();
    if (res.error?.code === "23505") continue;
    created = check(res, "criar restaurante");
  }
  if (!created) throw new ApiError("Não deu pra criar o endereço do restaurante, tente outro nome");
  try {
    check(await db().from("restaurant_members").insert({ restaurant_id: created.id, user_id: userId, role: "dono" }), "dono");
    check(await db().from("tables").insert(
      Array.from({ length: tableCount }, (_, i) => ({ restaurant_id: created.id, number: i + 1, token: tableToken() })),
    ), "mesas");
    check(await db().from("categories").insert(
      ["Entradas", "Pratos", "Bebidas", "Sobremesas"].map((name, i) => ({ restaurant_id: created.id, name, position: i + 1 })),
    ), "categorias");
  } catch (e) {
    await db().from("restaurants").delete().eq("id", created.id); // não deixa casa pela metade
    throw e;
  }
  return { slug: created.slug };
}
