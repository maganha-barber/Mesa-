import "server-only";
import { lerBoasVindas } from "./boasVindas";
import type { InfoCasa } from "./regras";
import { ApiError } from "./erros";
import { type DadosCobranca, CALL_TYPES, ORDER_STATUSES, slugify, tableToken, validateOrderLines, type ItemInput, planejarImportacao, type PratoImportado, type RawLine } from "./regras";
import { hashPin, PIN_DEMO, pinConfere } from "./regras";
import { supabaseAdmin } from "./supabaseAdmin";
import { lerOpcoes, type OpcoesPrato } from "./opcoes";
import { PLANOS, type Cupom, type Periodo, type PlanoId } from "./planos";
import { limiteDeMesas, maisDias, mesaForaDoPlano, novoPagoAte, type Libera, type Cobranca, baseDoPeriodo, fimDoAnual, cupomNaCasa, testeDaCasa, travada } from "./assinatura";
import { CUPOM_JA_USADO, chaveNome, hashDoc, hashIp, hashTel } from "./cupomUso";
import type { AdminDados } from "./adminStats";
import type { Cancelamento } from "./cancelamento";
import { EMPRESA } from "./legal";
import type { NovoCancelamento } from "./store-memoria";
import type {
  Call, CallType, Category, MenuItem, MyRestaurant, Order, OrderStatus, PanelView, Restaurant, Table, TableView,
} from "./types";
import { lerTema, type Tema } from "./tema";
import { lerRodizio, linhaDoRodizio, mesaNoRodizio, pessoasNoRodizio, type Rodizio } from "./rodizio";
import { casaPraMesa, inicioSessao, PEDIDOS_POR_MINUTO } from "./types";
import { comEstoque, lerReceita, MAX_INGREDIENTES, praMesa, UNIDADES, type Ingrediente, type LinhaReceita, type Unidade } from "./estoque";
import type { IngredienteInput } from "./estoque-regras";
import { diaBR, type ContagemDia, type Evento, type Lead, type LeadInput, type StatusLead } from "./leads";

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
  address: r.address, hours: r.hours, isDemo: r.is_demo, serviceFeePct: Number(r.service_fee_pct ?? 0),
  plan: r.plan === "salao" ? "salao" : "mesa", billing: r.billing === "anual" ? "anual" : "mensal",
  proximoPlano: r.next_plan === "mesa" || r.next_plan === "salao" ? r.next_plan : null, mesasExtras: Number(r.extra_tables ?? 0),
  hasStaffPin: !!r.staff_pin_hash,
  couvertCents: Number(r.couvert_cents ?? 0), couvertOn: !!r.couvert_on, tema: lerTema(r.tema), rodizio: lerRodizio(r.rodizio),
  boasVindas: r.boas_vindas ? lerBoasVindas(r.boas_vindas) : null,
  coupon: r.coupon_code ? { codigo: r.coupon_code, descontoCents: r.coupon_discount_cents ?? 0, ate: r.coupon_until } : null,
  paidUntil: r.paid_until ?? null, cancelaEm: r.cancel_at ?? null, testeAte: testeDaCasa(r.created_at, r.coupon_until, r.coupon_discount_cents),
});
const toTable = (t: any): Table => ({ id: t.id, restaurantId: t.restaurant_id, number: t.number, token: t.token, openedAt: t.opened_at ?? null, people: t.people ?? null });
const toCategory = (c: any): Category => ({ id: c.id, restaurantId: c.restaurant_id, name: c.name, position: c.position });
const toItem = (i: any): MenuItem => ({
  id: i.id, restaurantId: i.restaurant_id, categoryId: i.category_id, name: i.name, description: i.description,
  priceCents: i.price_cents, photo: i.photo, available: i.available, ...lerOpcoes(i.options), receita: lerReceita(i.receita),
});
const toIngrediente = (g: any): Ingrediente => ({
  id: g.id, restaurantId: g.restaurant_id, name: g.name, unit: (UNIDADES as readonly string[]).includes(g.unit) ? (g.unit as Unidade) : "un",
  qty: Number(g.qty ?? 0), minQty: Number(g.min_qty ?? 0),
});
const toOrder = (o: any): Order => ({
  id: o.id, restaurantId: o.restaurant_id, tableId: o.table_id ?? "", tableNumber: o.table_number, lines: o.lines,
  totalCents: o.total_cents, status: o.status, cancelReason: o.cancel_reason ?? "", unpaidReason: o.unpaid_reason ?? "", estoqueBaixado: !!o.estoque_baixado, createdAt: o.created_at,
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

/** Casa travada por falta de pagamento: ninguém vê o painel, então pedido e chamado não podem entrar. */
function exigirAberta(r: Restaurant, mesa: Table) {
  if (travada(r) || mesaForaDoPlano(mesa.number, r)) throw new ApiError("Os pedidos por aqui estão pausados. Peça direto ao garçom.", 409);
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

/** Tabela/função do estoque ainda não existe: o dono não rodou a migração 15. */
const semEstoqueNoBanco = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || e.code === "PGRST202" || e.code === "42883" || /ingredients|baixar_estoque|mexer_estoque|receita|estoque_baixado/.test(e.message ?? ""));
const FALTA_15 = "Falta rodar a migração 15 (estoque) no Supabase.";

async function ingredientesDe(restaurantId: string): Promise<Ingrediente[]> {
  const res = await db().from("ingredients").select("*").eq("restaurant_id", restaurantId).order("name");
  if (semEstoqueNoBanco(res.error)) return [];
  return check(res, "ingredientes").map(toIngrediente);
}

/** Como a mesa vê os pratos: sem estoque = esgotado. Na casa de exemplo o prato não some por estoque. */
function pratosPraMesa(r: Restaurant, items: MenuItem[], ingredientes: Ingrediente[]) {
  return comEstoque(items, ingredientes).map((i) => praMesa(r.isDemo ? { ...i, semEstoque: false } : i));
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

export async function getTableView(token: string): Promise<TableView> {
  const { table, restaurant } = await tableByToken(token);
  const [menu, orders, calls, ingredientes] = await Promise.all([
    menuOf(restaurant.id),
    db().from("orders").select("*").eq("table_id", table.id).gte("created_at", new Date(inicioSessao(table, Date.now(), restaurant.isDemo)).toISOString()).order("created_at", { ascending: false }).limit(50),
    db().from("calls").select("*").eq("table_id", table.id).is("resolved_at", null),
    ingredientesDe(restaurant.id),
  ]);
  return {
    restaurant: casaPraMesa(restaurant), table, categories: menu.categories, items: pratosPraMesa(restaurant, menu.items, ingredientes),
    orders: check(orders, "pedidos da mesa").map(toOrder),
    openCalls: check(calls, "chamados da mesa").map(toCall),
  };
}

export async function placeOrder(token: string, lines: RawLine[]): Promise<Order> {
  const { table, restaurant } = await tableByToken(token);
  exigirAberta(restaurant, table);
  const ids = Array.isArray(lines) ? lines.map((l) => String(l?.itemId ?? "")).filter((x) => /^[0-9a-f-]{36}$/.test(x)) : [];
  const menu = ids.length
    ? pratosPraMesa(restaurant, check(await db().from("items").select("*").eq("restaurant_id", restaurant.id).in("id", ids), "itens do pedido").map(toItem), await ingredientesDe(restaurant.id))
    : [];
  const sessao = await pedidosDaSessao(table, restaurant.isDemo);
  const built = validateOrderLines(lines, menu, { emRodizio: mesaNoRodizio(sessao), rodizio: restaurant.rodizio });
  await semEnxurrada(table.id);
  const row = check(await db().from("orders").insert({
    restaurant_id: restaurant.id, table_id: table.id, table_number: table.number, lines: built,
    total_cents: built.reduce((s, l) => s + l.priceCents * l.qty, 0),
  }).select().single(), "criar pedido");
  return toOrder(row);
}

async function pedidosDaSessao(table: Table, demo = false): Promise<Order[]> {
  return check(await db().from("orders").select("*").eq("table_id", table.id)
    .gte("created_at", new Date(inicioSessao(table, Date.now(), demo)).toISOString()).limit(200), "pedidos da mesa").map(toOrder);
}
async function semEnxurrada(tableId: string) {
  const umMinuto = new Date(Date.now() - 60_000).toISOString();
  const recentes = await db().from("orders").select("id", { count: "exact", head: true }).eq("table_id", tableId).gte("created_at", umMinuto);
  if ((recentes.count ?? 0) >= PEDIDOS_POR_MINUTO) throw new ApiError("Muitos pedidos seguidos. Espere um minutinho e mande de novo.", 429);
}

/**
 * A mesa entra no rodízio (ou chega mais gente): vira uma linha "Rodízio × pessoas" na conta, já entregue.
 * O total de pessoas da mesa acompanha (vale pro couvert também).
 */
export async function entrarNoRodizio(token: string, pessoas: number): Promise<Order> {
  const { table, restaurant } = await tableByToken(token);
  exigirAberta(restaurant, table);
  const rod = restaurant.rodizio;
  if (!rod?.on) throw new ApiError("Essa casa não está com rodízio agora", 409);
  const sessao = await pedidosDaSessao(table, restaurant.isDemo);
  const total = pessoasNoRodizio(sessao) + pessoas;
  if (total > 30) throw new ApiError("No máximo 30 pessoas no rodízio por mesa");
  await semEnxurrada(table.id);
  const linha = linhaDoRodizio(rod, pessoas);
  const row = check(await db().from("orders").insert({
    restaurant_id: restaurant.id, table_id: table.id, table_number: table.number, lines: [linha],
    total_cents: linha.priceCents * linha.qty, status: "entregue",
  }).select().single(), "entrar no rodízio");
  await gravarPessoas(table.id, Math.max(total, table.people ?? 0)).catch(() => {});
  return toOrder(row);
}

export async function setRodizio(restaurantId: string, rodizio: Rodizio) {
  const res = await db().from("restaurants").update({ rodizio }).eq("id", restaurantId);
  if (semColuna(res.error)) throw new ApiError("Falta rodar a migração 08 (rodízio) no Supabase.", 503);
  check(res, "rodízio");
}

export async function callWaiter(token: string, type: CallType): Promise<Call> {
  if (!CALL_TYPES.includes(type)) throw new ApiError("Tipo de chamado inválido");
  const { table, restaurant } = await tableByToken(token);
  exigirAberta(restaurant, table);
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
  const [tables, menu, orders, calls, ingredientes] = await Promise.all([
    db().from("tables").select("*").eq("restaurant_id", r.id).order("number"),
    menuOf(r.id),
    db().from("orders").select("*").eq("restaurant_id", r.id).gt("created_at", hoursAgo(24)).order("created_at", { ascending: false }).limit(500),
    db().from("calls").select("*").eq("restaurant_id", r.id).is("resolved_at", null).order("created_at"),
    ingredientesDe(r.id),
  ]);
  return {
    restaurant: r, categories: menu.categories, items: comEstoque(menu.items, ingredientes), ingredientes,
    tables: check(tables, "mesas").map(toTable),
    orders: check(orders, "pedidos").map(toOrder),
    openCalls: check(calls, "chamados").map(toCall),
  };
}

/** Pedidos desde uma data, pras finanças. Vem em lotes de 1000 (limite do Supabase por consulta). */
export async function ordersSince(slug: string, desde: string) {
  const r = await restaurantBySlug(slug);
  const todos: Order[] = [];
  for (let de = 0; de < 30_000; de += 1000) {
    const lote = check(await db().from("orders").select("*").eq("restaurant_id", r.id).gte("created_at", desde)
      .order("created_at", { ascending: false }).range(de, de + 999), "pedidos").map(toOrder);
    todos.push(...lote);
    if (lote.length < 1000) break;
  }
  return { restaurant: r, orders: todos };
}

/** Coluna nova que ainda não existe no banco: o dono não rodou a migração. */
const semColuna = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|schema cache/i.test(e.message ?? ""));
const RODAR_MIGRACAO = "Falta rodar supabase/migracao-02-conta-e-fotos.sql no Supabase";

export async function setOrderStatus(slug: string, orderId: string, status: OrderStatus, reason = "") {
  if (!ORDER_STATUSES.includes(status)) throw new ApiError("Status inválido");
  const r = await restaurantBySlug(slug);
  const motivo = status === "cancelado" ? String(reason ?? "").trim().slice(0, 120) : "";
  let res = await db().from("orders").update({ status, cancel_reason: motivo }).eq("id", orderId).eq("restaurant_id", r.id).select("id");
  // sem a coluna do motivo ainda, muda só o status
  if (semColuna(res.error)) res = await db().from("orders").update({ status }).eq("id", orderId).eq("restaurant_id", r.id).select("id");
  const rows = check(res, "status do pedido");
  if (!rows.length) throw new ApiError("Pedido não encontrado", 404);
  // o prato saiu: a receita sai do estoque (a função no banco garante que é uma vez só)
  if (status === "pronto" || status === "entregue") {
    const baixa = await db().rpc("baixar_estoque", { p_order: orderId });
    if (baixa.error && !semEstoqueNoBanco(baixa.error)) console.error("[supabase] baixar estoque:", baixa.error);
  }
}

/** Erro do banco do estoque: falta migração, nome repetido, ou falha comum. */
function checkEstoque<T>(res: { data: T | null; error: { message: string; code?: string } | null }, what: string): T {
  if (semEstoqueNoBanco(res.error)) throw new ApiError(FALTA_15, 503);
  return check(res, what);
}

export async function salvarIngrediente(restaurantId: string, id: string | null, input: IngredienteInput) {
  const daCasa = checkEstoque(await db().from("ingredients").select("id, name").eq("restaurant_id", restaurantId), "ingredientes") as { id: string; name: string }[];
  const nome = input.name.toLocaleLowerCase("pt-BR");
  if (daCasa.some((x) => x.id !== id && x.name.toLocaleLowerCase("pt-BR") === nome)) throw new ApiError(`Já tem um ingrediente chamado ${input.name}`);
  const linha = { name: input.name, unit: input.unit, qty: input.qty, min_qty: input.minQty };
  if (id) {
    const rows = check(await db().from("ingredients").update(linha).eq("id", id).eq("restaurant_id", restaurantId).select("id"), "editar ingrediente");
    if (!rows.length) throw new ApiError("Ingrediente não encontrado", 404);
    return;
  }
  if (daCasa.length >= MAX_INGREDIENTES) throw new ApiError(`Máximo de ${MAX_INGREDIENTES} ingredientes`);
  check(await db().from("ingredients").insert({ restaurant_id: restaurantId, ...linha }), "novo ingrediente");
}

export async function apagarIngrediente(restaurantId: string, id: string) {
  const rows = checkEstoque(await db().from("ingredients").delete().eq("id", id).eq("restaurant_id", restaurantId).select("id"), "apagar ingrediente");
  if (!rows.length) throw new ApiError("Ingrediente não encontrado", 404);
  // sai das receitas também
  const pratos = check(await db().from("items").select("id, receita").eq("restaurant_id", restaurantId), "receitas") as { id: string; receita: unknown }[];
  for (const p of pratos) {
    const receita = lerReceita(p.receita);
    if (receita.some((l) => l.ingredientId === id)) {
      check(await db().from("items").update({ receita: receita.filter((l) => l.ingredientId !== id) }).eq("id", p.id).eq("restaurant_id", restaurantId), "receita");
    }
  }
}

/** Entrada (repor) ou saída (perda) manual, de uma vez no banco. Nunca fica negativo. */
export async function mexerEstoque(restaurantId: string, id: string, delta: number) {
  const res = await db().rpc("mexer_estoque", { p_id: id, p_rest: restaurantId, p_delta: delta });
  const qty = checkEstoque(res, "mexer no estoque");
  if (qty === null || qty === undefined) throw new ApiError("Ingrediente não encontrado", 404);
  return { qty: Number(qty) };
}

export async function salvarReceita(restaurantId: string, itemId: string, receita: LinhaReceita[]) {
  if (receita.length) {
    const ids = receita.map((l) => l.ingredientId);
    const achados = checkEstoque(await db().from("ingredients").select("id").eq("restaurant_id", restaurantId).in("id", ids), "ingredientes") as { id: string }[];
    if (achados.length !== new Set(ids).size) throw new ApiError("Ingrediente não encontrado", 404);
  }
  const rows = checkEstoque(await db().from("items").update({ receita }).eq("id", itemId).eq("restaurant_id", restaurantId).select("id"), "receita");
  if (!rows.length) throw new ApiError("Prato não encontrado", 404);
}

export async function setServiceFee(slug: string, value: number) {
  const r = await restaurantBySlug(slug);
  const res = await db().from("restaurants").update({ service_fee_pct: value }).eq("id", r.id).select("id");
  if (semColuna(res.error)) throw new ApiError(RODAR_MIGRACAO, 500);
  check(res, "taxa de serviço");
}

const RODAR_MIGRACAO_04 = "Falta rodar supabase/migracao-04-couvert.sql no Supabase";

export async function setCouvert(restaurantId: string, cents: number, on: boolean) {
  const res = await db().from("restaurants").update({ couvert_cents: cents, couvert_on: on }).eq("id", restaurantId);
  if (semColuna(res.error)) throw new ApiError(RODAR_MIGRACAO_04, 503);
  check(res, "couvert");
}

export async function setTema(restaurantId: string, tema: Tema | null) {
  const res = await db().from("restaurants").update({ tema }).eq("id", restaurantId);
  if (semColuna(res.error)) throw new ApiError(RODAR_MIGRACAO_07, 503);
  check(res, "cores");
}
const RODAR_MIGRACAO_07 = "Falta rodar a migração 07 (cores do cardápio) no Supabase.";

/** Pessoas na mesa (pro couvert). Vem do tablet do cliente ou do painel. */
async function gravarPessoas(tableId: string, people: number | null) {
  const res = await db().from("tables").update({ people }).eq("id", tableId);
  if (semColuna(res.error)) { if (people === null) return; throw new ApiError(RODAR_MIGRACAO_04, 503); }
  check(res, "pessoas na mesa");
}
export async function setTablePeople(restaurantId: string, tableId: string, people: number) {
  const t = await mesaDaCasa(restaurantId, tableId);
  await gravarPessoas(t.id, people);
}
export async function setTablePeopleByToken(token: string, people: number) {
  const row = check(await db().from("tables").select("id").eq("token", token).maybeSingle(), "mesa") as { id: string } | null;
  if (!row) throw new ApiError("Mesa não encontrada", 404);
  await gravarPessoas(row.id, people);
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
  return { id: r.id, isDemo: r.isDemo, travada: travada(r), paidUntil: r.paidUntil ?? null };
}

export async function isMember(restaurantId: string, userId: string) {
  const row = check(await db().from("restaurant_members").select("user_id").eq("restaurant_id", restaurantId).eq("user_id", userId).maybeSingle(), "membro");
  return !!row;
}

export async function listMyRestaurants(userId: string): Promise<MyRestaurant[]> {
  const rows = check(await db().from("restaurant_members").select("role, restaurants(slug, name)").eq("user_id", userId), "minhas casas");
  return (rows as any[]).map((m) => ({ slug: m.restaurants.slug, name: m.restaurants.name, role: m.role }));
}

export async function createRestaurant(userId: string, name: string, tableCount: number, plan: PlanoId = "mesa", billing: Periodo = "mensal", cupom: Cupom | null = null, dados: DadosCobranca | null = null, ip = ""): Promise<{ slug: string }> {
  // quem paga e como; a cobrança (Pix ou cartão) começa com payment_status "pendente"
  const cobranca = dados ? { billing_name: dados.nome, billing_doc: dados.documento, billing_phone: dados.telefone, billing_method: dados.metodo, payment_status: "pendente" } : {};
  const naCasa = cupomNaCasa(cupom);
  const comCupom = naCasa ? { coupon_code: naCasa.codigo, coupon_discount_cents: naCasa.descontoCents, coupon_until: naCasa.ate } : {};
  // cupom: uma vez por CPF/CNPJ, celular e conta, mesmo que a casa antiga tenha sido apagada (migração 12)
  const uso = cupom ? {
    coupon_code: cupom.codigo, doc_hash: dados ? hashDoc(dados.documento) : `conta:${userId}`,
    phone_hash: dados ? hashTel(dados.telefone) : null, user_id: userId,
    name_key: chaveNome(name) || null, ip_hash: ip ? hashIp(ip) : null, suspeita: null as string | null,
  } : null;
  if (uso) {
    const filtros = [`doc_hash.eq.${uso.doc_hash}`, `user_id.eq.${userId}`, ...(uso.phone_hash ? [`phone_hash.eq.${uso.phone_hash}`] : [])];
    const ja = await db().from("coupon_uses").select("id").eq("coupon_code", uso.coupon_code).or(filtros.join(",")).limit(1);
    if (ja.error && (ja.error.code === "42P01" || ja.error.code === "PGRST205")) throw new ApiError("Falta rodar a migração 12 (cupom uma vez) no Supabase.", 503);
    if (check(ja, "cupom usado").length) throw new ApiError(CUPOM_JA_USADO, 409);
    // CPF de outra pessoa da família passa aqui, mas o mesmo nome de casa ou o mesmo IP ficam marcados pro admin olhar
    const pistas = [...(uso.name_key ? [`name_key.eq.${uso.name_key}`] : []), ...(uso.ip_hash ? [`ip_hash.eq.${uso.ip_hash}`] : [])];
    if (pistas.length) {
      const parecidos: any[] = check(await db().from("coupon_uses").select("name_key, ip_hash").eq("coupon_code", uso.coupon_code).or(pistas.join(",")).limit(20), "cupom parecido") ?? [];
      const motivos = [
        parecidos.some((p) => uso.name_key && p.name_key === uso.name_key) && "mesmo nome de casa",
        parecidos.some((p) => uso.ip_hash && p.ip_hash === uso.ip_hash) && "mesma internet (IP)",
      ].filter(Boolean);
      if (motivos.length) uso.suspeita = `Já usaram o cupom com ${motivos.join(" e ")}`;
    }
  }
  // Tenta o slug do nome; se já existe, põe um número no fim.
  let created: any = null;
  for (let n = 1; n <= 20 && !created; n++) {
    const slug = n === 1 ? slugify(name) : `${slugify(name)}-${n}`;
    let res = await db().from("restaurants").insert({ slug, name, plan, billing, ...comCupom, ...cobranca }).select().single();
    // cupom não pode sumir calado: sem as colunas, pede a migração
    if ((cupom || dados) && semColuna(res.error)) throw new ApiError("Falta rodar no Supabase as migrações 03 (cupom) e 05 (assinatura)", 503);
    // banco sem a coluna do período ainda: grava sem ela
    if (semColuna(res.error)) res = await db().from("restaurants").insert({ slug, name, plan }).select().single();
    if (res.error?.code === "23505") continue;
    created = check(res, "criar restaurante");
  }
  if (!created) throw new ApiError("Não deu pra criar o endereço do restaurante, tente outro nome");
  try {
    if (uso) {
      const ins = await db().from("coupon_uses").insert({ ...uso, restaurant_id: created.id });
      if (ins.error?.code === "23505") throw new ApiError(CUPOM_JA_USADO, 409); // dois cadastros ao mesmo tempo
      check(ins, "registrar cupom");
    }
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

/* ───── Edição do cardápio ───── */

async function categoriaDaCasa(restaurantId: string, categoryId: string) {
  const row = check(await db().from("categories").select("id").eq("id", categoryId).eq("restaurant_id", restaurantId).maybeSingle(), "categoria");
  if (!row) throw new ApiError("Categoria não encontrada", 404);
}

export async function createCategory(slug: string, name: string) {
  const r = await restaurantBySlug(slug);
  const last = check(await db().from("categories").select("position").eq("restaurant_id", r.id).order("position", { ascending: false }).limit(1), "categorias");
  const count = check(await db().from("categories").select("id").eq("restaurant_id", r.id), "categorias").length;
  if (count >= 30) throw new ApiError("Máximo de 30 categorias");
  check(await db().from("categories").insert({ restaurant_id: r.id, name, position: (last[0]?.position ?? 0) + 1 }), "nova categoria");
}

export async function renameCategory(slug: string, id: string, name: string) {
  const r = await restaurantBySlug(slug);
  const rows = check(await db().from("categories").update({ name }).eq("id", id).eq("restaurant_id", r.id).select("id"), "renomear categoria");
  if (!rows.length) throw new ApiError("Categoria não encontrada", 404);
}

export async function deleteCategory(slug: string, id: string) {
  const r = await restaurantBySlug(slug);
  const items = check(await db().from("items").select("id").eq("category_id", id).eq("restaurant_id", r.id).limit(1), "itens da categoria");
  if (items.length) throw new ApiError("Tire ou mova os pratos dessa categoria antes de apagar");
  const rows = check(await db().from("categories").delete().eq("id", id).eq("restaurant_id", r.id).select("id"), "apagar categoria");
  if (!rows.length) throw new ApiError("Categoria não encontrada", 404);
}

/** Sobe ou desce a categoria trocando de lugar com a vizinha. */
export async function moveCategory(slug: string, id: string, dir: -1 | 1) {
  const r = await restaurantBySlug(slug);
  const cats = check(await db().from("categories").select("id, position").eq("restaurant_id", r.id).order("position"), "categorias") as { id: string; position: number }[];
  const i = cats.findIndex((c) => c.id === id);
  const j = i + dir;
  if (i < 0) throw new ApiError("Categoria não encontrada", 404);
  if (j < 0 || j >= cats.length) return;
  const ordem = [...cats];
  [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
  await Promise.all(ordem.map((c, k) => db().from("categories").update({ position: k + 1 }).eq("id", c.id).eq("restaurant_id", r.id)));
}

/** Grava junto as variações/escolhas. Banco sem a coluna ainda: grava o resto se não tem opção, senão pede a migração. */
async function comOpcoes(opcoes: OpcoesPrato, run: (extra: Record<string, unknown>) => PromiseLike<{ data: any; error: any }>, oque: string) {
  const vazio = !opcoes.variants.length && !opcoes.groups.length && (opcoes.rodizio ?? "nao") === "nao";
  let res = await run({ options: vazio ? {} : opcoes });
  if (semColuna(res.error)) {
    if (!vazio) throw new ApiError(RODAR_MIGRACAO);
    res = await run({});
  }
  return check(res, oque) ?? [];
}

export async function createItem(slug: string, input: ItemInput) {
  const r = await restaurantBySlug(slug);
  await categoriaDaCasa(r.id, input.categoryId);
  const count = check(await db().from("items").select("id").eq("restaurant_id", r.id), "itens").length;
  if (count >= 400) throw new ApiError("Máximo de 400 pratos");
  const linha = {
    restaurant_id: r.id, category_id: input.categoryId, name: input.name, description: input.description,
    price_cents: input.priceCents, photo: input.photo, position: count + 1,
  };
  await comOpcoes(input.opcoes, (extra) => db().from("items").insert({ ...linha, ...extra }), "novo prato");
}

/** Cria de uma vez as categorias novas e os pratos lidos da foto. Se os pratos falharem, as categorias novas saem. */
export async function importarCardapio(slug: string, itens: PratoImportado[]) {
  const r = await restaurantBySlug(slug);
  const [cats, pratos] = await Promise.all([
    db().from("categories").select("id, name, position").eq("restaurant_id", r.id),
    db().from("items").select("category_id, name").eq("restaurant_id", r.id),
  ]);
  const categorias = check(cats, "categorias") as { id: string; name: string; position: number }[];
  const existentes = (check(pratos, "itens") as { category_id: string; name: string }[]).map((p) => ({ categoryId: p.category_id, name: p.name }));
  const { criar, novas, pulados } = planejarImportacao(itens, categorias, existentes);
  const ids = new Map<string, string>();
  if (novas.length) {
    const base = Math.max(0, ...categorias.map((c) => c.position ?? 0));
    const linhas = novas.map((n, i) => ({ id: crypto.randomUUID(), restaurant_id: r.id, name: n.nome, position: base + i + 1 }));
    check(await db().from("categories").insert(linhas), "novas categorias");
    novas.forEach((n, i) => ids.set(n.chave, linhas[i].id));
  }
  if (criar.length) {
    const linhas = criar.map((it, i) => ({
      restaurant_id: r.id, category_id: it.categoryId ?? ids.get(it.chaveCategoria), name: it.name, description: it.description,
      price_cents: it.priceCents, photo: "", position: existentes.length + i + 1,
    }));
    const { error } = await db().from("items").insert(linhas);
    if (error) {
      console.error("[importar cardápio]", error);
      if (ids.size) await db().from("categories").delete().eq("restaurant_id", r.id).in("id", [...ids.values()]);
      throw new ApiError("Não deu pra cadastrar os pratos. Nada foi salvo, tente de novo.", 500);
    }
  }
  return { criados: criar.length, pulados };
}

export async function updateItem(slug: string, id: string, input: ItemInput) {
  const r = await restaurantBySlug(slug);
  await categoriaDaCasa(r.id, input.categoryId);
  const campos = { category_id: input.categoryId, name: input.name, description: input.description, price_cents: input.priceCents, photo: input.photo };
  const rows = await comOpcoes(input.opcoes, (extra) => db().from("items").update({ ...campos, ...extra }).eq("id", id).eq("restaurant_id", r.id).select("id"), "editar prato");
  if (!rows.length) throw new ApiError("Prato não encontrado", 404);
}

export async function deleteItem(slug: string, id: string) {
  const r = await restaurantBySlug(slug);
  const rows = check(await db().from("items").delete().eq("id", id).eq("restaurant_id", r.id).select("id, photo"), "apagar prato") as { photo: string }[];
  if (!rows.length) throw new ApiError("Prato não encontrado", 404);
  const marca = "/storage/v1/object/public/cardapio/";
  const foto = rows[0].photo;
  if (foto.includes(marca)) await db().storage.from("cardapio").remove([foto.split(marca)[1]]);
}

/** Guarda a foto (já comprimida no navegador) na pasta da casa e devolve o link público. */
export async function uploadPhoto(slug: string, bytes: Uint8Array, type: string) {
  const r = await restaurantBySlug(slug);
  const ext = type === "image/webp" ? "webp" : type === "image/png" ? "png" : "jpg";
  const path = `${r.id}/${crypto.randomUUID()}.${ext}`;
  const up = await db().storage.from("cardapio").upload(path, bytes, { contentType: type, upsert: false });
  if (up.error) {
    console.error("[supabase] foto:", up.error);
    if (/bucket/i.test(up.error.message)) throw new ApiError(RODAR_MIGRACAO, 500);
    throw new ApiError("Não deu pra guardar a foto, tente de novo", 500);
  }
  return { url: db().storage.from("cardapio").getPublicUrl(path).data.publicUrl };
}

/* ───── Conta da mesa: fechar, trocar de mesa, senha dos garçons ───── */

async function mesaDaCasa(restaurantId: string, tableId: string) {
  const row = check(await db().from("tables").select("*").eq("id", tableId).eq("restaurant_id", restaurantId).maybeSingle(), "mesa");
  if (!row) throw new ApiError("Mesa não encontrada", 404);
  return toTable(row);
}
async function abrirEm(tableId: string, quando: string) {
  const res = await db().from("tables").update({ opened_at: quando }).eq("id", tableId);
  if (semColuna(res.error)) throw new ApiError(RODAR_MIGRACAO);
  check(res, "abrir mesa");
}

/** Fecha a conta da mesa. Com `naoPagou`, os pedidos daquela conta guardam o motivo (migração 14). */
export async function closeTable(restaurantId: string, tableId: string, naoPagou = "") {
  const t = await mesaDaCasa(restaurantId, tableId);
  if (naoPagou) {
    const ids = (await pedidosDaSessao(t)).filter((o) => o.status !== "cancelado").map((o) => o.id);
    if (!ids.length) throw new ApiError("Essa mesa não tem pedido pra marcar como não pago");
    const res = await db().from("orders").update({ unpaid_reason: naoPagou }).in("id", ids).eq("restaurant_id", restaurantId);
    if (semColuna(res.error)) throw new ApiError("Falta rodar supabase/migracao-14-nao-pagou.sql no Supabase", 503);
    check(res, "conta não paga");
  }
  const agora = new Date().toISOString();
  await abrirEm(t.id, agora);
  await gravarPessoas(t.id, null);
  check(await db().from("calls").update({ resolved_at: agora }).eq("table_id", t.id).is("resolved_at", null), "chamados");
}

export async function moveTable(restaurantId: string, fromId: string, toId: string) {
  const [de, para] = await Promise.all([mesaDaCasa(restaurantId, fromId), mesaDaCasa(restaurantId, toId)]);
  if (de.id === para.id) throw new ApiError("Escolha outra mesa");
  if ((await pedidosDaSessao(para)).some((o) => o.status !== "cancelado")) throw new ApiError(`A mesa ${para.number} já tem conta aberta`);
  const pedidos = await pedidosDaSessao(de);
  if (!pedidos.length) throw new ApiError(`A mesa ${de.number} não tem pedido pra levar`);
  const inicio = pedidos.map((o) => o.createdAt).sort()[0];
  await abrirEm(para.id, inicio); // primeiro: se a coluna não existe, nada muda
  check(await db().from("orders").update({ table_id: para.id, table_number: para.number }).in("id", pedidos.map((o) => o.id)), "levar pedidos");
  check(await db().from("calls").update({ table_id: para.id, table_number: para.number }).eq("table_id", de.id).is("resolved_at", null), "levar chamados");
  await abrirEm(de.id, new Date().toISOString());
  const pessoas = (await db().from("tables").select("people").eq("id", de.id).maybeSingle()).data?.people ?? null;
  if (pessoas) { await gravarPessoas(para.id, pessoas); await gravarPessoas(de.id, null); }
  return { token: para.token, number: para.number };
}

export async function setStaffPin(restaurantId: string, pin: string) {
  const res = await db().from("restaurants").update({ staff_pin_hash: hashPin(restaurantId, pin) }).eq("id", restaurantId);
  if (semColuna(res.error)) throw new ApiError(RODAR_MIGRACAO);
  check(res, "senha dos garçons");
}

export async function staffByPin(token: string, pin: string) {
  const row = check(await db().from("tables").select("*, restaurants(*)").eq("token", token).maybeSingle(), "mesa") as any;
  if (!row) throw new ApiError("Mesa não encontrada", 404);
  const restaurant = toRestaurant(row.restaurants);
  const bloqueadoAte = row.restaurants.pin_bloqueio_ate ? Date.parse(row.restaurants.pin_bloqueio_ate) : 0;
  const erros = Number(row.restaurants.pin_erros ?? 0);
  if (restaurant.isDemo) return { table: toTable(row), restaurant: { ...restaurant, hasStaffPin: true }, ok: pin === PIN_DEMO, bloqueadoAte: 0, erros: 0 };
  return { table: toTable(row), restaurant, ok: pinConfere(restaurant.id, pin, row.restaurants.staff_pin_hash), bloqueadoAte, erros };
}

/**
 * Conta os erros da senha dos garçons no banco (vale pra todos os servidores ao mesmo tempo).
 * 5 erros seguidos travam a senha da casa por 5 minutos. Sem a migração 06, não faz nada (a rota ainda tem o limite em memória).
 */
export async function anotarPin(restaurantId: string, acertou: boolean, errosAntes: number) {
  const erros = acertou ? 0 : errosAntes + 1;
  const trava = !acertou && erros >= 5;
  const res = await db().from("restaurants").update({
    pin_erros: trava ? 0 : erros,
    pin_bloqueio_ate: trava ? new Date(Date.now() + 5 * 60_000).toISOString() : null,
  }).eq("id", restaurantId);
  if (res.error && !semColuna(res.error)) console.error("[supabase] pin:", res.error);
}

export async function tablesWithStatus(restaurantId: string) {
  const tables = check(await db().from("tables").select("*").eq("restaurant_id", restaurantId).order("number"), "mesas").map(toTable);
  const desde = new Date(Math.min(...tables.map((t) => inicioSessao(t)))).toISOString();
  const orders = check(await db().from("orders").select("table_id, status, created_at").eq("restaurant_id", restaurantId).gte("created_at", desde), "pedidos") as { table_id: string; status: string; created_at: string }[];
  return tables.map((t) => ({
    id: t.id, number: t.number, token: t.token,
    ocupada: orders.some((o) => o.table_id === t.id && o.status !== "cancelado" && Date.parse(o.created_at) >= inicioSessao(t)),
  }));
}

export async function setInfoCasa(restaurantId: string, info: InfoCasa) {
  check(await db().from("restaurants").update({ ...(info.name ? { name: info.name } : {}), cover_photo: info.coverPhoto, tagline: info.tagline, address: info.address, hours: info.hours }).eq("id", restaurantId), "boas-vindas");
  // os textos ficam numa coluna própria (migração 09); foto, frase, endereço e horário já salvaram acima
  const res = await db().from("restaurants").update({ boas_vindas: info.boasVindas }).eq("id", restaurantId);
  if (semColuna(res.error)) throw new ApiError("Foto, frase, endereço e horário salvos. Pros outros textos, falta rodar a migração 09 no Supabase.", 503);
  check(res, "textos das boas-vindas");
}

/* ───── Mensalidade (migração 10) ───── */

const toCobranca = (p: any): Cobranca => ({
  orderNsu: p.order_nsu, description: p.description, amountCents: p.amount_cents, months: p.months, url: p.url,
  status: p.status === "paga" ? "paga" : "aberta", captureMethod: p.capture_method ?? null,
  paidAmountCents: p.paid_amount_cents ?? null, receiptUrl: p.receipt_url ?? null, createdAt: p.created_at, paidAt: p.paid_at ?? null,
});
const semTabelaPagamentos = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || semColuna(e) || /payments|paid_until/.test(e.message ?? ""));
const FALTA_10 = "Falta rodar a migração 10 (pagamentos) no Supabase.";

/** Dados de quem paga, pra já vir preenchido no checkout. */
export async function dadosDoPagador(restaurantId: string) {
  const res = await db().from("restaurants").select("billing_name, billing_phone").eq("id", restaurantId).maybeSingle();
  const r: any = res.data ?? {};
  return { nome: (r.billing_name as string) ?? "", telefone: (r.billing_phone as string) ?? "" };
}

export async function listarCobrancas(restaurantId: string): Promise<Cobranca[]> {
  const res = await db().from("payments").select("*").eq("restaurant_id", restaurantId).order("created_at", { ascending: false }).limit(100);
  if (semTabelaPagamentos(res.error)) return [];
  return check(res, "cobranças").map(toCobranca);
}

export async function salvarCobranca(restaurantId: string, c: Pick<Cobranca, "orderNsu" | "description" | "amountCents" | "months" | "url">) {
  const res = await db().from("payments").insert({
    restaurant_id: restaurantId, order_nsu: c.orderNsu, description: c.description, amount_cents: c.amountCents, months: c.months, url: c.url,
  });
  if (semTabelaPagamentos(res.error)) throw new ApiError(FALTA_10, 503);
  check(res, "salvar cobrança");
}

export async function cobrancaPorNsu(orderNsu: string) {
  const res = await db().from("payments").select("*").eq("order_nsu", orderNsu).maybeSingle();
  if (semTabelaPagamentos(res.error)) throw new ApiError(FALTA_10, 503);
  const p: any = check(res, "cobrança");
  return p ? { restaurantId: p.restaurant_id as string, ...toCobranca(p) } : null;
}

export async function casaPorId(id: string) {
  const row = check(await db().from("restaurants").select("*").eq("id", id).maybeSingle(), "casa");
  if (!row) throw new ApiError("Casa não encontrada", 404);
  return toRestaurant(row);
}

/** A mesma transação não pode quitar duas cobranças. */
export async function transacaoUsada(transactionNsu: string, orderNsu: string) {
  const res = await db().from("payments").select("order_nsu").eq("transaction_nsu", transactionNsu).neq("order_nsu", orderNsu).limit(1);
  return check(res, "transação repetida").length > 0;
}

/** Marca paga e soma os meses na casa. Só quem muda de "aberta" pra "paga" soma (webhook e volta do checkout podem chegar juntos). */
export async function marcarCobrancaPaga(orderNsu: string, info: { invoiceSlug: string; transactionNsu: string; metodo: string | null; paidAmountCents: number; receiptUrl: string | null }, libera: Libera) {
  const res = await db().from("payments").update({
    status: "paga", paid_at: new Date().toISOString(), invoice_slug: info.invoiceSlug, transaction_nsu: info.transactionNsu,
    capture_method: info.metodo, paid_amount_cents: info.paidAmountCents, receipt_url: info.receiptUrl,
  }).eq("order_nsu", orderNsu).eq("status", "aberta").select("restaurant_id");
  if (res.error?.code === "23505") return false; // essa transação já quitou outra cobrança (migração 21)
  const linhas = check(res, "marcar paga") as any[];
  if (!linhas.length) return false;
  try {
    await liberar(linhas[0].restaurant_id, libera);
  } catch (e) {
    // a casa não foi liberada: a cobrança volta a ficar aberta e o próximo aviso da InfinitePay tenta de novo
    await db().from("payments").update({ status: "aberta", paid_at: null }).eq("order_nsu", orderNsu);
    throw e;
  }
  return true;
}

async function liberar(restaurantId: string, libera: Libera) {
  if (libera.tipo === "mesas") return entregarMesas(restaurantId, libera.extras, libera.quantas);
  if (libera.tipo === "salao") return mudarPlano(restaurantId, { plan: "salao", proximoPlano: null });
  // dois pagamentos ao mesmo tempo: só grava se ninguém mexeu na data desde a leitura
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const casa: any = check(await db().from("restaurants").select("*").eq("id", restaurantId).single(), "casa paga");
    const r = toRestaurant(casa), base = baseDoPeriodo(r), plano = libera.plano ?? (libera.tipo === "meses" ? casa.next_plan : null);
    const muda = db().from("restaurants").update({
      paid_until: libera.tipo === "anual" ? fimDoAnual(r, libera.tirarMs) : libera.tipo === "meses" ? novoPagoAte(base, libera.meses) : maisDias(base, libera.dias), payment_status: "ativo",
      ...(libera.tipo === "anual" ? { billing: "anual" } : {}),
      ...(casa.cancel_at ? { cancel_at: null } : {}), // pagou de novo: a assinatura volta
      ...(plano ? { plan: plano } : {}), ...(plano && casa.next_plan ? { next_plan: null } : {}), // a descida marcada começa agora
      ...(plano === "salao" && casa.extra_tables ? { extra_tables: 0 } : {}),
    }).eq("id", restaurantId);
    if (check(await (casa.paid_until ? muda.eq("paid_until", casa.paid_until) : muda.is("paid_until", null)).select("id"), "liberar casa").length) return;
  }
  throw new ApiError("Falha no banco, tente de novo", 500);
}

const FALTA_20 = "Falta rodar a migração 20 (plano e mesas) no Supabase.";

export async function mudarPlano(restaurantId: string, { plan, billing, proximoPlano }: { plan?: PlanoId; billing?: Periodo; proximoPlano?: PlanoId | null }) {
  if (plan || billing) check(await db().from("restaurants").update({ ...(plan ? { plan } : {}), ...(billing ? { billing } : {}) }).eq("id", restaurantId), "mudar plano");
  if (plan === "salao") {
    const res = await db().from("restaurants").update({ extra_tables: 0 }).eq("id", restaurantId); // no Salão não existe mesa extra
    if (!semColuna(res.error)) check(res, "zerar extras");
  }
  if (proximoPlano === undefined) return;
  const res = await db().from("restaurants").update({ next_plan: proximoPlano }).eq("id", restaurantId);
  if (semColuna(res.error)) {
    if (proximoPlano === null) return; // sem a migração 20 não existe descida marcada pra limpar
    throw new ApiError(FALTA_20, 503);
  }
  check(res, "próximo plano");
}

/**
 * Continua a numeração das mesas que a casa já tem, sem passar do `limite`. A conta e o próximo número saem da mesma leitura:
 * se outro pedido criar mesas no meio, os números batem e o banco recusa. Clicar várias vezes junto não fura o limite.
 */
export async function criarMesas(restaurantId: string, quantas: number, limite: number) {
  const mudou = () => new ApiError("As mesas mudaram agora há pouco. Confira e tente de novo.", 409);
  const numeros = (check(await db().from("tables").select("number").eq("restaurant_id", restaurantId), "mesas da casa") as { number: number }[]).map((t) => t.number);
  if (numeros.length + quantas > limite) throw mudou();
  const ultima = Math.max(0, ...numeros);
  const res = await db().from("tables").insert(Array.from({ length: quantas }, (_, i) => ({ restaurant_id: restaurantId, number: ultima + i + 1, token: tableToken() })));
  if (res.error?.code === "23505") throw mudou();
  check(res, "novas mesas");
}

/** Soma mesas extras na casa. Com 0, só confere se o banco já tem a coluna. */
export async function somarExtras(restaurantId: string, extras: number) {
  const res = await db().from("restaurants").select("extra_tables").eq("id", restaurantId).maybeSingle();
  if (semColuna(res.error)) throw new ApiError(FALTA_20, 503);
  const casa: any = check(res, "extras");
  if (!casa) throw new ApiError("Casa não encontrada", 404);
  if (extras) check(await db().from("restaurants").update({ extra_tables: (casa.extra_tables ?? 0) + extras }).eq("id", restaurantId), "somar extras");
}

const contarMesas = async (restaurantId: string) => {
  const res = await db().from("tables").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurantId);
  check(res, "contar mesas");
  return res.count ?? 0;
};

/** Libera as extras pagas e cria as mesas, sem passar do novo limite. */
export async function entregarMesas(restaurantId: string, extras: number, quantas: number) {
  const ler = async () => toRestaurant(check(await db().from("restaurants").select("*").eq("id", restaurantId).single(), "casa das mesas"));
  if ((await ler()).plan === "mesa") await somarExtras(restaurantId, extras);
  const limite = limiteDeMesas(await ler()), criar = Math.min(quantas, limite - (await contarMesas(restaurantId)));
  // as extras já estão na casa: se criar falhar, a pessoa põe as mesas no painel sem pagar de novo
  if (criar > 0) await criarMesas(restaurantId, criar, limite).catch((e) => console.error("[mesas] pagas, mas não criadas", restaurantId, e));
}

/** Tira a última mesa da casa. As vendas dela ficam no histórico (migração 20). */
export async function tirarUltimaMesa(restaurantId: string) {
  await somarExtras(restaurantId, 0); // sem a migração 20, apagar a mesa levaria as vendas junto
  const linhas = check(await db().from("tables").select("*").eq("restaurant_id", restaurantId).order("number", { ascending: false }).limit(2), "última mesa") as any[];
  if (linhas.length < 2) throw new ApiError("A casa precisa de pelo menos uma mesa", 409);
  const t = toTable(linhas[0]);
  if ((await pedidosDaSessao(t)).some((o) => o.status !== "cancelado")) throw new ApiError(`A mesa ${t.number} está com a conta aberta. Feche a conta antes.`, 409);
  check(await db().from("tables").delete().eq("id", t.id).eq("restaurant_id", restaurantId), "tirar mesa");
  const cabem = Math.max(0, (await contarMesas(restaurantId)) - PLANOS.mesa.limiteMesas);
  check(await db().from("restaurants").update({ extra_tables: cabem }).eq("id", restaurantId).gt("extra_tables", cabem), "extras");
  return { numero: t.number };
}

/* ───── Admin do Mesaí ───── */

/** Lê tudo em lotes de 1000 (limite do Supabase por consulta). */
async function todasAsLinhas(monta: (de: number, ate: number) => PromiseLike<{ data: any[] | null; error: any }>, what: string) {
  const out: any[] = [];
  for (let de = 0; ; de += 1000) {
    const res = await monta(de, de + 999);
    if (semTabelaPagamentos(res.error) && what === "pagamentos") return out;
    const linhas = check(res, what) ?? [];
    out.push(...linhas);
    if (linhas.length < 1000) return out;
  }
}

export async function dadosDoAdmin(desde: string): Promise<AdminDados> {
  const [restaurants, tables, orders, members, payments] = await Promise.all([
    todasAsLinhas((a, b) => db().from("restaurants").select("*").range(a, b), "casas"),
    todasAsLinhas((a, b) => db().from("tables").select("id, restaurant_id, number, token").range(a, b), "mesas"),
    todasAsLinhas((a, b) => db().from("orders").select("restaurant_id, table_id, status, total_cents, created_at").gte("created_at", desde).order("created_at").range(a, b), "pedidos"),
    todasAsLinhas((a, b) => db().from("restaurant_members").select("restaurant_id, user_id, role").range(a, b), "donos"),
    todasAsLinhas((a, b) => db().from("payments").select("restaurant_id, amount_cents, paid_amount_cents, status, paid_at, created_at, capture_method").range(a, b), "pagamentos"),
  ]);
  const cancelados = await db().from("cancelamentos").select("*").order("criado_em", { ascending: false }).limit(1000);
  if (cancelados.error && !semTabelaPagamentos(cancelados.error)) check(cancelados, "cancelamentos");
  // cupons marcados (migração 12); sem a tabela, ninguém aparece como suspeito
  const suspeitas: Record<string, string> = {};
  const usos = await db().from("coupon_uses").select("restaurant_id, suspeita").not("suspeita", "is", null).limit(1000);
  if (!usos.error) for (const u of usos.data ?? []) if (u.restaurant_id) suspeitas[u.restaurant_id] = u.suspeita;
  const emails: Record<string, string> = {};
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db().auth.admin.listUsers({ page, perPage: 1000 });
    if (error) { console.error("[admin] usuários", error); break; }
    for (const u of data.users) if (u.email) emails[u.id] = u.email;
    if (data.users.length < 1000) break;
  }
  return {
    restaurants: restaurants.map((r) => ({
      id: r.id, slug: r.slug, name: r.name, isDemo: !!r.is_demo, plan: r.plan === "salao" ? "salao" : "mesa", billing: r.billing === "anual" ? "anual" : "mensal", mesasExtras: Number(r.extra_tables ?? 0),
      createdAt: r.created_at ?? null, paidUntil: r.paid_until ?? null, cancelaEm: r.cancel_at ?? null, billingName: r.billing_name ?? "", billingPhone: r.billing_phone ?? "",
      cupomAte: r.coupon_code ? r.coupon_until ?? null : null, cupomDescontoCents: r.coupon_code ? r.coupon_discount_cents ?? 0 : 0,
      suspeita: suspeitas[r.id] ?? null,
    })),
    tables: tables.map((t) => ({ id: t.id, restaurantId: t.restaurant_id, number: t.number, token: t.token })),
    orders: orders.map((o) => ({ restaurantId: o.restaurant_id, tableId: o.table_id ?? "", status: o.status, totalCents: o.total_cents, createdAt: o.created_at })),
    members: members.map((m) => ({ restaurantId: m.restaurant_id, userId: m.user_id, role: m.role })),
    emails, cancelamentos: (cancelados.data ?? []).map(toCancelamento),
    payments: payments.map((p) => ({ restaurantId: p.restaurant_id, amountCents: p.amount_cents, paidAmountCents: p.paid_amount_cents, status: p.status, paidAt: p.paid_at, createdAt: p.created_at, captureMethod: p.capture_method })),
  };
}

/** Admin tira o cupom: acaba o desconto ou os dias grátis extras. */
export async function tirarCupom(restaurantId: string) {
  const res = await db().from("restaurants").update({ coupon_code: null, coupon_discount_cents: null, coupon_until: null }).eq("id", restaurantId).select("id");
  if (!check(res, "tirar cupom")?.length) throw new ApiError("Casa não encontrada", 404);
  return { ok: true };
}

/**
 * Admin apaga uma conta de vez: o login, as casas em que ela é a única dona (com mesas, cardápio,
 * pedidos e pagamentos, que o banco apaga junto) e as fotos dessas casas.
 * Casa que tem outro dono fica; só sai o acesso desta conta. O registro do cupom fica (sem a casa),
 * pra a mesma pessoa não ganhar o desconto de novo.
 */
export async function excluirConta(email: string) {
  let user: { id: string; email?: string } | undefined;
  for (let page = 1; page <= 20 && !user; page++) {
    const { data, error } = await db().auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new ApiError("Não deu pra ler as contas", 500);
    user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (data.users.length < 1000) break;
  }
  if (!user) throw new ApiError("Nenhuma conta com esse e-mail", 404);

  const minhas: any[] = check(await db().from("restaurant_members").select("restaurant_id").eq("user_id", user.id), "casas da conta") ?? [];
  const ids = minhas.map((m) => m.restaurant_id);
  const todos: any[] = ids.length ? check(await db().from("restaurant_members").select("restaurant_id, user_id").in("restaurant_id", ids), "donos") ?? [] : [];
  const casas: any[] = ids.length ? check(await db().from("restaurants").select("id, name, is_demo").in("id", ids), "casas") ?? [] : [];
  const apagar = casas.filter((c) => !c.is_demo && !todos.some((m) => m.restaurant_id === c.id && m.user_id !== user!.id));

  for (const c of apagar) {
    // fotos da pasta da casa (em lotes de 100)
    for (let i = 0; i < 50; i++) {
      const { data: arquivos } = await db().storage.from("cardapio").list(c.id, { limit: 100 });
      if (!arquivos?.length) break;
      await db().storage.from("cardapio").remove(arquivos.map((a) => `${c.id}/${a.name}`));
      if (arquivos.length < 100) break;
    }
    check(await db().from("restaurants").delete().eq("id", c.id), "apagar casa");
  }
  const { error } = await db().auth.admin.deleteUser(user.id);
  if (error) throw new ApiError("Apaguei as casas, mas não deu pra apagar o login: " + error.message, 500);
  return { casasApagadas: apagar.map((c) => c.name), casasMantidas: casas.filter((c) => !apagar.includes(c)).map((c) => c.name) };
}

/** Cortesia do admin: soma meses na casa sem cobrança. */
export async function liberarCasa(restaurantId: string, meses: number) {
  const res = await db().from("restaurants").select("*").eq("id", restaurantId).maybeSingle();
  if (semTabelaPagamentos(res.error)) throw new ApiError(FALTA_10, 503);
  const casa: any = check(res, "casa");
  if (!casa) throw new ApiError("Casa não encontrada", 404);
  const ate = meses > 0 ? novoPagoAte(baseDoPeriodo(toRestaurant(casa)), meses) : null;
  check(await db().from("restaurants").update({ paid_until: ate, payment_status: ate ? "ativo" : "pendente", ...(ate && casa.cancel_at ? { cancel_at: null } : {}) }).eq("id", restaurantId), "liberar");
  return { paidUntil: ate };
}

/* ───── Cancelamento (migração 22) ───── */

const toCancelamento = (c: any): Cancelamento => ({
  id: c.id, restaurantId: c.restaurant_id, casa: c.casa, protocolo: c.protocolo, tipo: c.tipo, motivo: c.motivo ?? "", ate: c.ate,
  devolverCents: c.devolver_cents, metodo: c.metodo ?? null, criadoEm: c.criado_em, devolvidoEm: c.devolvido_em ?? null, desfeitoEm: c.desfeito_em ?? null,
});

export async function cancelamentosDaCasa(restaurantId: string): Promise<Cancelamento[]> {
  const res = await db().from("cancelamentos").select("*").eq("restaurant_id", restaurantId).order("criado_em", { ascending: false }).limit(50);
  if (semTabelaPagamentos(res.error)) return [];
  return check(res, "cancelamentos").map(toCancelamento);
}

/** Cancela uma vez só: se a casa já foi cancelada ou pagou nesse meio tempo, recusa. */
export async function cancelarCasa(casa: Restaurant, c: NovoCancelamento): Promise<Cancelamento> {
  const muda = db().from("restaurants").update({ cancel_at: c.ate, ...(c.devolverCents ? { paid_until: c.ate } : {}) }).eq("id", casa.id).is("cancel_at", null);
  const res = await (casa.paidUntil ? muda.eq("paid_until", casa.paidUntil) : muda.is("paid_until", null)).select("id");
  if (semColuna(res.error)) {
    console.error("[cancelamento] falta rodar a migração 22 no Supabase");
    throw new ApiError(`O cancelamento pelo painel está fora do ar. Escreva pra ${EMPRESA.email} que a gente cancela com a data de hoje.`, 503);
  }
  if (!check(res, "cancelar").length) throw new ApiError("A assinatura mudou agora há pouco. Confira e tente de novo.", 409);
  const novo = await db().from("cancelamentos").insert({
    restaurant_id: casa.id, casa: c.casa, protocolo: c.protocolo, tipo: c.tipo, motivo: c.motivo, ate: c.ate, devolver_cents: c.devolverCents, metodo: c.metodo,
  }).select("*").single();
  if (novo.error) // sem registro não há comprovante nem devolução: volta como estava
    await db().from("restaurants").update({ cancel_at: null, ...(c.devolverCents ? { paid_until: casa.paidUntil } : {}) }).eq("id", casa.id).eq("cancel_at", c.ate);
  return toCancelamento(check(novo, "registrar cancelamento"));
}

export async function desfazerCancelamento(restaurantId: string, id: string) {
  const res = await db().from("restaurants").update({ cancel_at: null }).eq("id", restaurantId).gt("cancel_at", new Date().toISOString()).select("id");
  if (!check(res, "voltar atrás").length) throw new ApiError("Essa assinatura não está cancelada.", 409);
  check(await db().from("cancelamentos").update({ desfeito_em: new Date().toISOString() }).eq("id", id), "registrar volta");
}

/** O admin marcou que já devolveu o dinheiro. */
export async function marcarDevolvido(id: string) {
  const res = await db().from("cancelamentos").update({ devolvido_em: new Date().toISOString() }).eq("id", id).gt("devolver_cents", 0).is("devolvido_em", null).is("desfeito_em", null).select("id");
  if (!check(res, "marcar devolvido").length) throw new ApiError("Essa devolução já foi marcada.", 409);
  return { ok: true };
}

export async function emailsDosDonos(restaurantId: string): Promise<string[]> {
  const donos = check(await db().from("restaurant_members").select("user_id").eq("restaurant_id", restaurantId).eq("role", "dono"), "donos") as any[];
  const usuarios = await Promise.all(donos.map((d) => db().auth.admin.getUserById(d.user_id)));
  return usuarios.flatMap((u) => u.data.user?.email ?? []);
}

/* ───── Lembretes de vencimento (migração 11) ───── */

/** Casas que vencem nos próximos 6 dias ou venceram no último mês, com o e-mail dos donos. */
export async function casasPraLembrete() {
  const agora = Date.now();
  const res = await db().from("restaurants").select("*")
    .eq("is_demo", false).not("paid_until", "is", null)
    .gte("paid_until", new Date(agora - 30 * 86_400_000).toISOString())
    .lte("paid_until", new Date(agora + 6 * 86_400_000).toISOString());
  if (semTabelaPagamentos(res.error)) return [];
  // e as que estão no fim dos dias grátis (ou acabaram há menos de um mês) sem ter pago
  const semPagamento = (check(await db().from("restaurants").select("*").eq("is_demo", false).is("paid_until", null), "casas em teste") as any[]).filter((r) => {
    const fim = Date.parse(testeDaCasa(r.created_at, r.coupon_until, r.coupon_discount_cents) ?? "");
    return fim > agora - 30 * 86_400_000 && fim < agora + 4 * 86_400_000;
  });
  const linhas = [...(check(res, "casas pro lembrete") as any[]), ...semPagamento];
  const out: { restaurant: Restaurant; lastReminder: string | null; emails: string[] }[] = [];
  for (const r of linhas) {
    out.push({ restaurant: toRestaurant(r), lastReminder: r.last_reminder ?? null, emails: await emailsDosDonos(r.id) });
  }
  return out;
}

export async function marcarLembrete(restaurantId: string, chave: string) {
  const res = await db().from("restaurants").update({ last_reminder: chave }).eq("id", restaurantId);
  if (semColuna(res.error)) throw new ApiError("Falta rodar a migração 11 (lembretes) no Supabase.", 503);
  check(res, "marcar lembrete");
}

/* ───── Leads do site e funil (migração 16) ───── */

const semLeads = (e: { code?: string } | null) => !!e && ["42P01", "PGRST205", "PGRST202", "42883"].includes(e.code ?? "");
const FALTA_16 = "Falta rodar a migração 16 (leads) no Supabase.";
function checkLeads<T>(res: { data: T | null; error: { message: string; code?: string } | null }, what: string): T {
  if (semLeads(res.error)) throw new ApiError(FALTA_16, 503);
  return check(res, what);
}

/** Guarda o lead. Quem já deixou o contato só atualiza os dados. Devolve true se é novo. */
export async function salvarLead(l: LeadInput): Promise<boolean> {
  const res = await db().from("leads").insert(l);
  if (res.error?.code === "23505") {
    check(await db().from("leads").update({ nome: l.nome, restaurante: l.restaurante, cidade: l.cidade }).eq("telefone", l.telefone), "atualizar lead");
    return false;
  }
  if (semLeads(res.error)) {
    console.error("[leads]", FALTA_16); // quem está no site não precisa ler isso
    throw new ApiError("Não deu pra enviar agora. Chame a gente no WhatsApp.", 503);
  }
  check(res, "novo lead");
  return true;
}
export async function listarLeads(): Promise<Lead[]> {
  const linhas = checkLeads(await db().from("leads").select("*").order("created_at", { ascending: false }).limit(1000), "leads") as any[];
  return linhas.map((l) => ({
    id: l.id, nome: l.nome, telefone: l.telefone, restaurante: l.restaurante, cidade: l.cidade, fonte: l.fonte, campanha: l.campanha,
    status: l.status, nota: l.nota, createdAt: l.created_at,
  }));
}
export async function mudarLead(id: string, muda: { status?: StatusLead; nota?: string }): Promise<void> {
  const rows = checkLeads(await db().from("leads").update(muda).eq("id", id).select("id"), "mudar lead") as any[];
  if (!rows.length) throw new ApiError("Lead não encontrado", 404);
}
export async function apagarLead(id: string): Promise<void> {
  checkLeads(await db().from("leads").delete().eq("id", id), "apagar lead");
}
/** Apaga os que passaram do prazo da política de privacidade e não viraram cliente. */
export async function limparLeads(antesDe: string): Promise<void> {
  const res = await db().from("leads").delete().lt("created_at", antesDe).neq("status", "cliente");
  if (res.error && !semLeads(res.error)) console.error("[leads] limpar:", res.error);
}
export async function contarEvento(evento: Evento, fonte: string): Promise<void> {
  const res = await db().rpc("contar_funil", { p_dia: diaBR(), p_evento: evento, p_fonte: fonte });
  if (res.error && !semLeads(res.error)) console.error("[funil]", res.error); // medir nunca derruba o site
}
export async function contagens(desdeDia: string): Promise<ContagemDia[]> {
  // o Supabase devolve no máximo 1000 linhas por vez
  const out: ContagemDia[] = [];
  for (let de = 0; de < 20_000; de += 1000) {
    const linhas = checkLeads(await db().from("funil_dia").select("dia, evento, fonte, n").gte("dia", desdeDia).order("dia").order("evento").order("fonte").range(de, de + 999), "funil") as ContagemDia[];
    out.push(...linhas);
    if (linhas.length < 1000) break;
  }
  return out;
}

/* ───── Respostas guardadas do admin (migração 17) ───── */

const FALTA_17 = "Falta rodar a migração 17 (admin) no Supabase.";
export async function usosDosCupons(codigos: string[]): Promise<Record<string, number>> {
  const n = await Promise.all(codigos.map(async (c) => {
    const res = await db().from("coupon_uses").select("id", { count: "exact", head: true }).eq("coupon_code", c);
    check(res, "usos do cupom");
    return [c, res.count ?? 0] as const;
  }));
  return Object.fromEntries(n);
}
export async function lerGuardado(chave: string): Promise<unknown> {
  const res = await db().from("guardados").select("valor").eq("chave", chave).maybeSingle();
  if (semLeads(res.error)) throw new ApiError(FALTA_17, 503);
  return check(res, "ler guardado")?.valor ?? null;
}
export async function guardar(chave: string, valor: unknown): Promise<void> {
  check(await db().from("guardados").upsert({ chave, valor, em: new Date().toISOString() }), "guardar");
}
/** Apaga os guardados de um tipo que ninguém mexe desde `antesDe`. */
export async function limparGuardados(prefixo: string, antesDe: string): Promise<void> {
  const res = await db().from("guardados").delete().like("chave", `${prefixo}%`).lt("em", antesDe);
  if (res.error) console.error("[guardados] limpar:", res.error);
}
