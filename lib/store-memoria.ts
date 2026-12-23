import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import type { InfoCasa } from "./regras";
import { ApiError } from "./erros";
import { lerOpcoes, SEM_OPCOES } from "./opcoes";
import { OPCOES_DEMO } from "./opcoes-demo";
import { limiteDeMesas, maisDias, mesaForaDoPlano, novoPagoAte, type Libera, type Cobranca, baseDoPeriodo, fimDoAnual, cupomNaCasa, testeDaCasa, travada } from "./assinatura";
import { CUPOM_JA_USADO, chaveNome } from "./cupomUso";
import type { AdminDados } from "./adminStats";
import type { Cancelamento } from "./cancelamento";
import { PLANOS, type Cupom, type Periodo, type PlanoId } from "./planos";
import { type DadosCobranca, hashPin, PIN_DEMO, pinConfere, planejarImportacao, slugify, tableToken, validateOrderLines, type ItemInput, type PratoImportado, type RawLine } from "./regras";
import type {
  Call, CallType, Category, MenuItem, MyRestaurant, Order, OrderStatus,
  PanelView, Restaurant, Table, TableView,
} from "./types";
import type { Tema } from "./tema";
import { linhaDoRodizio, NO_RODIZIO_DEMO, RODIZIO_DEMO, mesaNoRodizio, pessoasNoRodizio, type Rodizio } from "./rodizio";
import { casaPraMesa, inicioSessao, PEDIDOS_POR_MINUTO } from "./types";
import { arred, comEstoque, consumoDoPedido, MAX_INGREDIENTES, praMesa, type Ingrediente, type LinhaReceita } from "./estoque";
import { ESTOQUE_DEMO, RECEITAS_DEMO } from "./estoque-demo";
import type { IngredienteInput } from "./estoque-regras";
import { diaBR, type ContagemDia, type Evento, type Lead, type LeadInput, type StatusLead } from "./leads";

/**
 * Banco em memória pra desenvolver sem Supabase.
 * Mesma interface da versão Supabase (store-supabase.ts). Usada quando não há chave do Supabase.
 * Reinicia quando o servidor reinicia.
 */
export interface Db {
  restaurants: Restaurant[];
  tables: Table[];
  categories: Category[];
  items: MenuItem[];
  orders: Order[];
  calls: Call[];
  members: { restaurantId: string; userId: string; role: "dono" | "equipe" }[];
  pins: Record<string, string>; // restaurantId → hash
  ingredientes: Ingrediente[];
}

/** Ingredientes e receitas da casa de exemplo. */
function estoqueDemo(restaurantId: string, items: MenuItem[], uid: () => string = () => crypto.randomUUID()): Ingrediente[] {
  const ings: Ingrediente[] = ESTOQUE_DEMO.map((i) => ({ id: uid(), restaurantId, ...i }));
  const porNome = new Map(ings.map((i) => [i.name, i.id]));
  for (const it of items) {
    if (it.restaurantId !== restaurantId) continue;
    it.receita = (RECEITAS_DEMO[it.name] ?? []).map(([nome, qty]) => ({ ingredientId: porNome.get(nome)!, qty }));
  }
  return ings;
}

const uid = () => crypto.randomUUID();

/** Na casa de exemplo os ids são sempre os mesmos, em qualquer servidor: o prato que a tela mostrou é o que o pedido acha depois. */
let fixo = 0;
const uidFixo = () => createHash("sha256").update(`mesai-demo:${fixo++}`).digest("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*$/, "$1-$2-$3-$4-$5");

function seed(): Db {
  fixo = 0;
  const uid = uidFixo;
  const r: Restaurant = { id: uid(), slug: "demo", name: "Cantina da Praça", tagline: "Massa fresca e chope gelado",
    coverPhoto: "/fotos/lasanha-bolonhesa.jpg", address: "Praça da Matriz, 41", hours: "Ter a dom · 11h30 às 23h", isDemo: true, serviceFeePct: 10, plan: "salao", billing: "mensal", hasStaffPin: false, couvertCents: 1500, couvertOn: false, tema: null, rodizio: RODIZIO_DEMO };
  const tables: Table[] = Array.from({ length: 8 }, (_, i) => ({
    id: uid(), restaurantId: r.id, number: i + 1, token: `demo-${i + 1}`, openedAt: null, people: null,
  }));
  const cat = (name: string, position: number): Category => ({ id: uid(), restaurantId: r.id, name, position });
  const entradas = cat("Entradas", 1), pratos = cat("Pratos", 2), bebidas = cat("Bebidas", 3), sobremesas = cat("Sobremesas", 4);
  const it = (c: Category, name: string, description: string, price: number, photo: string): MenuItem => ({
    id: uid(), restaurantId: r.id, categoryId: c.id, name, description, priceCents: price, photo: photo ? `/fotos/${photo}` : "", available: true,
    ...lerOpcoes(OPCOES_DEMO[name] ?? SEM_OPCOES),
    rodizio: NO_RODIZIO_DEMO.includes(name) ? "inclui" : "nao",
  });
  const banco: Db = {
    restaurants: [r],
    tables,
    categories: [entradas, pratos, bebidas, sobremesas],
    items: [
      it(entradas, "Bruschetta", "Pão italiano tostado, tomate, manjericão e azeite", 2890, "bruschetta.jpg"),
      it(entradas, "Batata rústica", "Com alecrim e maionese da casa", 3290, "batata.webp"),
      it(entradas, "Bolinho de bacalhau", "6 unidades", 3990, "bolinho.jpg"),
      it(pratos, "Massa do seu jeito", "Escolha a massa, o molho e os adicionais", 4490, "fettuccine.jpg"),
      it(pratos, "Fettuccine Alfredo", "Molho de creme de leite e parmesão", 5890, "fettuccine-alfredo.jpg"),
      it(pratos, "Lasanha à bolonhesa", "Massa fresca, ragu de carne e queijo gratinado", 6290, "lasanha-bolonhesa.jpg"),
      it(pratos, "Risoto de cogumelos", "Arbóreo, mix de cogumelos e grana padano", 6490, "risoto.jpg"),
      it(pratos, "Frango à parmegiana", "Com espaguete na manteiga e manjericão", 6990, "parmegiana.jpg"),
      it(pratos, "Strogonoff", "Com arroz branco e batata palha", 5490, "strogonoff.jpg"),
      it(pratos, "Hambúrguer da casa", "Queijo, bacon e batata frita", 4490, "hamburguer.jpg"),
      it(pratos, "Churrasco misto", "Com arroz, farofa e legumes", 6990, "churrasco.jpg"),
      it(bebidas, "Água sem gás", "500 ml", 600, "agua.png"),
      it(bebidas, "Água com gás", "500 ml", 650, "agua-gas.webp"),
      it(bebidas, "Refrigerante lata", "350 ml", 690, "refri.webp"),
      it(bebidas, "Suco natural", "500 ml, feito na hora", 1090, "suco.png"),
      it(bebidas, "Chope Pilsen", "300 ml", 1290, "chope.jpg"),
      it(sobremesas, "Tiramisù", "Receita da nonna", 2490, "tiramisu.jpg"),
      it(sobremesas, "Petit gâteau", "Com sorvete de creme", 2790, "petit-gateau.jpg"),
    ],
    orders: [],
    calls: [],
    members: [],
    pins: {},
    ingredientes: [],
  };
  banco.ingredientes = estoqueDemo(r.id, banco.items, uid);
  return banco;
}

const g = globalThis as unknown as { __mesaiDb?: Db };
const geral = (g.__mesaiDb ??= seed());
const contexto = new AsyncLocalStorage<Db>();
/** O banco do pedido de agora: o geral, ou o do teste de um visitante (lib/testeServer.ts). */
const db = new Proxy(geral, {
  get: (_, k) => Reflect.get(contexto.getStore() ?? geral, k),
  set: (_, k, v) => Reflect.set(contexto.getStore() ?? geral, k, v),
});
export const bancoDeTeste = seed;
export const comBanco = <T>(banco: Db, fn: () => Promise<T>) => contexto.run(banco, fn);
export const ID_DEMO = seed().restaurants[0].id;
db.pins ??= {}; // banco criado antes desse campo existir
if (!db.ingredientes) { // banco criado antes do estoque
  const demo = db.restaurants.find((r) => r.isDemo);
  db.ingredientes = demo ? estoqueDemo(demo.id, db.items) : [];
}

/** Pratos da casa com `semEstoque` marcado pelo estoque de agora. */
const pratosDaCasa = (restaurantId: string) =>
  comEstoque(db.items.filter((i) => i.restaurantId === restaurantId), db.ingredientes.filter((i) => i.restaurantId === restaurantId));

/** Como a mesa vê os pratos. Na casa de exemplo o prato não some por estoque (a vitrine fica sempre cheia). */
const pratosPraMesa = (r: Restaurant) => pratosDaCasa(r.id).map((i) => (r.isDemo ? praMesa({ ...i, semEstoque: false }) : praMesa(i)));

function tableByToken(token: string) {
  const table = db.tables.find((t) => t.token === token);
  if (!table) throw new ApiError("Mesa não encontrada", 404);
  const restaurant = db.restaurants.find((r) => r.id === table.restaurantId)!;
  return { table, restaurant };
}

/** Casa travada por falta de pagamento: ninguém vê o painel, então pedido e chamado não podem entrar. */
function exigirAberta(r: Restaurant, mesa: Table) {
  if (travada(r) || mesaForaDoPlano(mesa.number, r)) throw new ApiError("Os pedidos por aqui estão pausados. Peça direto ao garçom.", 409);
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
  const since = inicioSessao(table, Date.now(), restaurant.isDemo);
  return {
    restaurant: casaPraMesa(restaurant),
    table,
    categories: db.categories.filter((c) => c.restaurantId === restaurant.id).sort(byPosition),
    items: pratosPraMesa(restaurant),
    orders: db.orders
      .filter((o) => o.tableId === table.id && Date.parse(o.createdAt) >= since)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    openCalls: openCallsOf(restaurant.id, table.id),
  };
}

export async function placeOrder(token: string, lines: RawLine[]): Promise<Order> {
  const { table, restaurant } = tableByToken(token);
  exigirAberta(restaurant, table);
  const built = validateOrderLines(lines, pratosPraMesa(restaurant), { emRodizio: mesaNoRodizio(daSessao(table, restaurant.isDemo)), rodizio: restaurant.rodizio });
  semEnxurrada(table.id);

  const order: Order = {
    id: uid(),
    restaurantId: restaurant.id,
    tableId: table.id,
    tableNumber: table.number,
    lines: built,
    totalCents: built.reduce((s, l) => s + l.priceCents * l.qty, 0),
    status: "recebido",
    cancelReason: "",
    createdAt: new Date().toISOString(),
  };
  db.orders.push(order);
  return order;
}

export async function callWaiter(token: string, type: CallType): Promise<Call> {
  const { table, restaurant } = tableByToken(token);
  exigirAberta(restaurant, table);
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
    items: pratosDaCasa(r.id),
    orders: db.orders
      .filter((o) => o.restaurantId === r.id && Date.parse(o.createdAt) > since)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    openCalls: openCallsOf(r.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    ingredientes: db.ingredientes.filter((i) => i.restaurantId === r.id).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  };
}

export async function ordersSince(slug: string, desde: string) {
  const r = restaurantBySlug(slug);
  return { restaurant: r, orders: db.orders.filter((o) => o.restaurantId === r.id && o.createdAt >= desde) };
}

export async function setOrderStatus(slug: string, orderId: string, status: OrderStatus, reason = "") {
  const r = restaurantBySlug(slug);
  const o = db.orders.find((x) => x.id === orderId && x.restaurantId === r.id);
  if (!o) throw new ApiError("Pedido não encontrado", 404);
  if (!["recebido", "preparando", "pronto", "entregue", "cancelado"].includes(status)) throw new ApiError("Status inválido");
  o.status = status;
  o.cancelReason = status === "cancelado" ? String(reason ?? "").trim().slice(0, 120) : "";
  if ((status === "pronto" || status === "entregue") && !o.estoqueBaixado) baixarEstoque(o);
}

/** A receita dos pratos do pedido sai do estoque, uma vez só (ao marcar Pronto, ou Entregue direto). */
function baixarEstoque(o: Order) {
  o.estoqueBaixado = true;
  const receitas = new Map(db.items.filter((i) => i.restaurantId === o.restaurantId).map((i) => [i.id, i.receita ?? []]));
  for (const [ingId, gasto] of consumoDoPedido(o.lines, receitas)) {
    const ing = db.ingredientes.find((x) => x.id === ingId && x.restaurantId === o.restaurantId);
    if (ing) ing.qty = Math.max(0, arred(ing.qty - gasto));
  }
}

function ingredienteDaCasa(restaurantId: string, id: string) {
  const i = db.ingredientes.find((x) => x.id === id && x.restaurantId === restaurantId);
  if (!i) throw new ApiError("Ingrediente não encontrado", 404);
  return i;
}

export async function salvarIngrediente(restaurantId: string, id: string | null, input: IngredienteInput) {
  const nome = input.name.toLocaleLowerCase("pt-BR");
  const daCasa = db.ingredientes.filter((x) => x.restaurantId === restaurantId);
  if (daCasa.some((x) => x.id !== id && x.name.toLocaleLowerCase("pt-BR") === nome)) throw new ApiError(`Já tem um ingrediente chamado ${input.name}`);
  if (id) { Object.assign(ingredienteDaCasa(restaurantId, id), input); return; }
  if (daCasa.length >= MAX_INGREDIENTES) throw new ApiError(`Máximo de ${MAX_INGREDIENTES} ingredientes`);
  db.ingredientes.push({ id: uid(), restaurantId, ...input });
}

export async function apagarIngrediente(restaurantId: string, id: string) {
  ingredienteDaCasa(restaurantId, id);
  db.ingredientes = db.ingredientes.filter((x) => x.id !== id);
  // sai das receitas também
  for (const it of db.items) if (it.restaurantId === restaurantId && it.receita) it.receita = it.receita.filter((l) => l.ingredientId !== id);
}

/** Entrada (repor) ou saída (perda) manual. Nunca fica negativo. */
export async function mexerEstoque(restaurantId: string, id: string, delta: number) {
  const i = ingredienteDaCasa(restaurantId, id);
  i.qty = Math.max(0, arred(i.qty + delta));
  return { qty: i.qty };
}

export async function salvarReceita(restaurantId: string, itemId: string, receita: LinhaReceita[]) {
  const it = db.items.find((x) => x.id === itemId && x.restaurantId === restaurantId);
  if (!it) throw new ApiError("Prato não encontrado", 404);
  for (const l of receita) ingredienteDaCasa(restaurantId, l.ingredientId);
  it.receita = receita;
}

export async function setServiceFee(slug: string, value: number) {
  restaurantBySlug(slug).serviceFeePct = value;
}

export async function setCouvert(restaurantId: string, cents: number, on: boolean) {
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (r) { r.couvertCents = cents; r.couvertOn = on; }
}
function semEnxurrada(tableId: string) {
  const recentes = db.orders.filter((o) => o.tableId === tableId && Date.parse(o.createdAt) > Date.now() - 60_000).length;
  if (recentes >= PEDIDOS_POR_MINUTO) throw new ApiError("Muitos pedidos seguidos. Espere um minutinho e mande de novo.", 429);
}
export async function entrarNoRodizio(token: string, pessoas: number): Promise<Order> {
  const { table, restaurant } = tableByToken(token);
  exigirAberta(restaurant, table);
  const rod = restaurant.rodizio;
  if (!rod?.on) throw new ApiError("Essa casa não está com rodízio agora", 409);
  const total = pessoasNoRodizio(daSessao(table, restaurant.isDemo)) + pessoas;
  if (total > 30) throw new ApiError("No máximo 30 pessoas no rodízio por mesa");
  semEnxurrada(table.id);
  const linha = linhaDoRodizio(rod, pessoas);
  const order: Order = { id: uid(), restaurantId: restaurant.id, tableId: table.id, tableNumber: table.number, lines: [linha],
    totalCents: linha.priceCents * linha.qty, status: "entregue", cancelReason: "", createdAt: new Date().toISOString() };
  db.orders.push(order);
  table.people = Math.max(total, table.people ?? 0);
  return order;
}
export async function setRodizio(restaurantId: string, rodizio: Rodizio) {
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (r) r.rodizio = rodizio;
}
export async function setTema(restaurantId: string, tema: Tema | null) {
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (r) r.tema = tema;
}
export async function setTablePeople(restaurantId: string, tableId: string, people: number) {
  mesaDaCasa(restaurantId, tableId).people = people;
}
export async function setTablePeopleByToken(token: string, people: number) {
  const t = db.tables.find((x) => x.token === token);
  if (!t) throw new ApiError("Mesa não encontrada", 404);
  t.people = people;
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
  return { id: r.id, isDemo: r.isDemo, travada: travada(r), paidUntil: r.paidUntil ?? null };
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

/** Quem paga cada casa (no modo local fica só na memória). */
const cobrancas = new Map<string, DadosCobranca & { status: string }>();

const usosCupom: { codigo: string; doc: string; tel: string; userId: string; nome: string; ip: string; suspeita: string | null; restaurantId: string }[] = [];

const gc = globalThis as unknown as { __mesaiCriadas?: Map<string, string> };
const criadas = (gc.__mesaiCriadas ??= new Map());

export async function createRestaurant(userId: string, name: string, tableCount: number, plan: PlanoId = "mesa", billing: Periodo = "mensal", cupom: Cupom | null = null, dados: DadosCobranca | null = null, ip = ""): Promise<{ slug: string }> {
  if (cupom) {
    const doc = dados?.documento ?? `conta:${userId}`, tel = dados?.telefone ?? "";
    if (usosCupom.some((u) => u.codigo === cupom.codigo && (u.doc === doc || u.userId === userId || (tel && u.tel === tel)))) throw new ApiError(CUPOM_JA_USADO, 409);
    const nome = chaveNome(name);
    const parecido = usosCupom.filter((u) => u.codigo === cupom.codigo);
    const motivos = [parecido.some((u) => nome && u.nome === nome) && "mesmo nome de casa", parecido.some((u) => ip && u.ip === ip) && "mesma internet (IP)"].filter(Boolean);
    usosCupom.push({ codigo: cupom.codigo, doc, tel, userId, nome, ip, suspeita: motivos.length ? `Já usaram o cupom com ${motivos.join(" e ")}` : null, restaurantId: "" });
  }
  let slug = slugify(name);
  for (let n = 2; db.restaurants.some((r) => r.slug === slug); n++) slug = `${slugify(name)}-${n}`;
  const r: Restaurant = { id: uid(), slug, name, tagline: "", coverPhoto: "", address: "", hours: "", isDemo: false, serviceFeePct: 10, plan, billing, hasStaffPin: false, coupon: cupomNaCasa(cupom), couvertCents: 0, couvertOn: false, tema: null, rodizio: null };
  const agora = new Date().toISOString();
  criadas.set(r.id, agora);
  r.testeAte = testeDaCasa(agora, r.coupon?.ate, r.coupon?.descontoCents);
  db.restaurants.push(r);
  if (cupom) usosCupom[usosCupom.length - 1].restaurantId = r.id;
  db.members.push({ restaurantId: r.id, userId, role: "dono" });
  if (dados) cobrancas.set(r.id, { ...dados, status: "pendente" });
  for (let i = 1; i <= tableCount; i++) db.tables.push({ id: uid(), restaurantId: r.id, number: i, token: tableToken(), openedAt: null, people: null });
  ["Entradas", "Pratos", "Bebidas", "Sobremesas"].forEach((name, i) => db.categories.push({ id: uid(), restaurantId: r.id, name, position: i + 1 }));
  return { slug };
}

/* ───── Edição do cardápio ───── */

function categoriaDaCasa(restaurantId: string, categoryId: string) {
  const c = db.categories.find((x) => x.id === categoryId && x.restaurantId === restaurantId);
  if (!c) throw new ApiError("Categoria não encontrada", 404);
  return c;
}

export async function createCategory(slug: string, name: string) {
  const r = restaurantBySlug(slug);
  const cats = db.categories.filter((c) => c.restaurantId === r.id);
  if (cats.length >= 30) throw new ApiError("Máximo de 30 categorias");
  db.categories.push({ id: uid(), restaurantId: r.id, name, position: Math.max(0, ...cats.map((c) => c.position)) + 1 });
}

export async function renameCategory(slug: string, id: string, name: string) {
  categoriaDaCasa(restaurantBySlug(slug).id, id).name = name;
}

export async function deleteCategory(slug: string, id: string) {
  const r = restaurantBySlug(slug);
  categoriaDaCasa(r.id, id);
  if (db.items.some((i) => i.categoryId === id)) throw new ApiError("Tire ou mova os pratos dessa categoria antes de apagar");
  db.categories = db.categories.filter((c) => c.id !== id);
}

export async function moveCategory(slug: string, id: string, dir: -1 | 1) {
  const r = restaurantBySlug(slug);
  const cats = db.categories.filter((c) => c.restaurantId === r.id).sort((a, b) => a.position - b.position);
  const i = cats.findIndex((c) => c.id === id);
  if (i < 0) throw new ApiError("Categoria não encontrada", 404);
  const j = i + dir;
  if (j < 0 || j >= cats.length) return;
  [cats[i], cats[j]] = [cats[j], cats[i]];
  cats.forEach((c, k) => { c.position = k + 1; });
}

export async function createItem(slug: string, input: ItemInput) {
  const r = restaurantBySlug(slug);
  categoriaDaCasa(r.id, input.categoryId);
  if (db.items.filter((i) => i.restaurantId === r.id).length >= 400) throw new ApiError("Máximo de 400 pratos");
  const { opcoes, ...resto } = input;
  db.items.push({ id: uid(), restaurantId: r.id, ...resto, ...lerOpcoes(opcoes), available: true });
}

export async function importarCardapio(slug: string, itens: PratoImportado[]) {
  const r = restaurantBySlug(slug);
  const cats = db.categories.filter((c) => c.restaurantId === r.id);
  const { criar, novas, pulados } = planejarImportacao(itens, cats, db.items.filter((i) => i.restaurantId === r.id));
  let position = Math.max(0, ...cats.map((c) => c.position));
  const ids = new Map(novas.map((n) => {
    const id = uid();
    db.categories.push({ id, restaurantId: r.id, name: n.nome, position: ++position });
    return [n.chave, id];
  }));
  for (const it of criar) db.items.push({ id: uid(), restaurantId: r.id, categoryId: it.categoryId ?? ids.get(it.chaveCategoria)!, name: it.name, description: it.description, priceCents: it.priceCents, photo: "", ...lerOpcoes(SEM_OPCOES), available: true });
  return { criados: criar.length, pulados };
}

export async function updateItem(slug: string, id: string, input: ItemInput) {
  const r = restaurantBySlug(slug);
  categoriaDaCasa(r.id, input.categoryId);
  const it = db.items.find((x) => x.id === id && x.restaurantId === r.id);
  if (!it) throw new ApiError("Prato não encontrado", 404);
  const { opcoes, ...resto } = input;
  Object.assign(it, resto, lerOpcoes(opcoes));
}

export async function deleteItem(slug: string, id: string) {
  const r = restaurantBySlug(slug);
  const before = db.items.length;
  db.items = db.items.filter((x) => !(x.id === id && x.restaurantId === r.id));
  if (db.items.length === before) throw new ApiError("Prato não encontrado", 404);
}

export async function uploadPhoto(...args: [slug: string, bytes: Uint8Array, type: string]): Promise<{ url: string }> {
  void args;
  throw new ApiError("Foto só funciona com o Supabase ligado");
}

/* ───── Conta da mesa: fechar, trocar de mesa, senha dos garçons ───── */

function mesaDaCasa(restaurantId: string, tableId: string) {
  const t = db.tables.find((x) => x.id === tableId && x.restaurantId === restaurantId);
  if (!t) throw new ApiError("Mesa não encontrada", 404);
  return t;
}
const daSessao = (t: Table, demo = false) => db.orders.filter((o) => o.tableId === t.id && Date.parse(o.createdAt) >= inicioSessao(t, Date.now(), demo));

export async function closeTable(restaurantId: string, tableId: string, naoPagou = "") {
  const t = mesaDaCasa(restaurantId, tableId);
  if (naoPagou) {
    const os = daSessao(t).filter((o) => o.status !== "cancelado");
    if (!os.length) throw new ApiError("Essa mesa não tem pedido pra marcar como não pago");
    for (const o of os) o.unpaidReason = naoPagou;
  }
  t.openedAt = new Date().toISOString();
  t.people = null;
  for (const c of db.calls) if (c.tableId === t.id && !c.resolvedAt) c.resolvedAt = t.openedAt;
}

export async function moveTable(restaurantId: string, fromId: string, toId: string) {
  const de = mesaDaCasa(restaurantId, fromId), para = mesaDaCasa(restaurantId, toId);
  if (de.id === para.id) throw new ApiError("Escolha outra mesa");
  if (daSessao(para).some((o) => o.status !== "cancelado")) throw new ApiError(`A mesa ${para.number} já tem conta aberta`);
  const pedidos = daSessao(de);
  if (!pedidos.length) throw new ApiError(`A mesa ${de.number} não tem pedido pra levar`);
  const inicio = new Date(Math.min(...pedidos.map((o) => Date.parse(o.createdAt)))).toISOString();
  for (const o of pedidos) { o.tableId = para.id; o.tableNumber = para.number; }
  for (const c of db.calls) if (c.tableId === de.id && !c.resolvedAt) { c.tableId = para.id; c.tableNumber = para.number; }
  para.openedAt = inicio;
  de.openedAt = new Date().toISOString();
  if (de.people) { para.people = de.people; de.people = null; }
  return { token: para.token, number: para.number };
}

export async function setStaffPin(restaurantId: string, pin: string) {
  db.pins[restaurantId] = hashPin(restaurantId, pin);
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (r) r.hasStaffPin = true;
}

/** Tablet: confere a senha e devolve a mesa e a casa. */
export async function staffByPin(token: string, pin: string) {
  const { table, restaurant } = tableByToken(token);
  const trava = travasPin.get(restaurant.id) ?? { erros: 0, ate: 0 };
  if (restaurant.isDemo) return { table, restaurant: { ...restaurant, hasStaffPin: true }, ok: pin === PIN_DEMO, bloqueadoAte: 0, erros: 0 };
  return { table, restaurant, ok: pinConfere(restaurant.id, pin, db.pins[restaurant.id]), bloqueadoAte: trava.ate, erros: trava.erros };
}

const travasPin = new Map<string, { erros: number; ate: number }>();
export async function anotarPin(restaurantId: string, acertou: boolean, errosAntes: number) {
  const erros = acertou ? 0 : errosAntes + 1;
  travasPin.set(restaurantId, erros >= 5 ? { erros: 0, ate: Date.now() + 5 * 60_000 } : { erros, ate: 0 });
}

export async function tablesWithStatus(restaurantId: string) {
  const tables = db.tables.filter((t) => t.restaurantId === restaurantId).sort((a, b) => a.number - b.number);
  return tables.map((t) => ({ id: t.id, number: t.number, token: t.token, ocupada: daSessao(t).some((o) => o.status !== "cancelado") }));
}

export async function setInfoCasa(restaurantId: string, info: InfoCasa) {
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (r) { const { name, ...resto } = info; Object.assign(r, resto); if (name) r.name = name; }
}

/* ───── Mensalidade (só pra desenvolver: some quando o servidor reinicia) ───── */
const pagamentos: (Cobranca & { restaurantId: string })[] = [];

export async function dadosDoPagador(restaurantId: string) {
  const c = cobrancas.get(restaurantId);
  return { nome: c?.nome ?? "", telefone: c?.telefone ?? "" };
}

export async function listarCobrancas(restaurantId: string): Promise<Cobranca[]> {
  return pagamentos.filter((p) => p.restaurantId === restaurantId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 24);
}

export async function salvarCobranca(restaurantId: string, c: Pick<Cobranca, "orderNsu" | "description" | "amountCents" | "months" | "url">) {
  pagamentos.push({ ...c, restaurantId, status: "aberta", captureMethod: null, paidAmountCents: null, receiptUrl: null, createdAt: new Date().toISOString(), paidAt: null });
}

export async function cobrancaPorNsu(orderNsu: string) {
  return pagamentos.find((p) => p.orderNsu === orderNsu) ?? null;
}

export async function casaPorId(id: string) {
  const r = db.restaurants.find((x) => x.id === id);
  if (!r) throw new ApiError("Casa não encontrada", 404);
  return r;
}

const transacoes = new Map<string, string>();
/** A mesma transação não pode quitar duas cobranças. */
export async function transacaoUsada(transactionNsu: string, orderNsu: string) {
  const dona = transacoes.get(transactionNsu);
  return !!dona && dona !== orderNsu;
}

export async function marcarCobrancaPaga(orderNsu: string, info: { invoiceSlug: string; transactionNsu: string; metodo: string | null; paidAmountCents: number; receiptUrl: string | null }, libera: Libera) {
  const p = pagamentos.find((x) => x.orderNsu === orderNsu && x.status === "aberta");
  if (!p) return false;
  Object.assign(p, { status: "paga", paidAt: new Date().toISOString(), captureMethod: info.metodo, paidAmountCents: info.paidAmountCents, receiptUrl: info.receiptUrl });
  transacoes.set(info.transactionNsu, orderNsu);
  const r = db.restaurants.find((x) => x.id === p.restaurantId);
  if (!r) return true;
  if (libera.tipo === "mesas") await entregarMesas(r.id, libera.extras, libera.quantas);
  else if (libera.tipo === "salao") Object.assign(r, { plan: "salao", proximoPlano: null, mesasExtras: 0 });
  else if (libera.tipo === "anual") Object.assign(r, { paidUntil: fimDoAnual(r, libera.tirarMs), billing: "anual", plan: libera.plano, proximoPlano: null, cancelaEm: null }, libera.plano === "salao" ? { mesasExtras: 0 } : {});
  else {
    const base = baseDoPeriodo(r), plano = libera.plano ?? (libera.tipo === "meses" ? r.proximoPlano : null);
    r.paidUntil = libera.tipo === "meses" ? novoPagoAte(base, libera.meses) : maisDias(base, libera.dias);
    r.cancelaEm = null; // pagou de novo: a assinatura volta
    if (plano) Object.assign(r, { plan: plano, proximoPlano: null }, plano === "salao" ? { mesasExtras: 0 } : {});
  }
  return true;
}

export async function mudarPlano(restaurantId: string, muda: { plan?: PlanoId; billing?: Periodo; proximoPlano?: PlanoId | null }) {
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (!r) throw new ApiError("Casa não encontrada", 404);
  Object.assign(r, muda, muda.plan === "salao" ? { mesasExtras: 0 } : {});
}

/** Soma mesas extras na casa. Com 0, só confere se o banco já tem a coluna. */
export async function somarExtras(restaurantId: string, extras: number) {
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (!r) throw new ApiError("Casa não encontrada", 404);
  r.mesasExtras = (r.mesasExtras ?? 0) + extras;
}

/** Libera as extras pagas e cria as mesas, sem passar do novo limite. */
export async function entregarMesas(restaurantId: string, extras: number, quantas: number) {
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (!r) return;
  if (r.plan === "mesa") await somarExtras(restaurantId, extras);
  const limite = limiteDeMesas(r), criar = Math.min(quantas, limite - db.tables.filter((t) => t.restaurantId === restaurantId).length);
  if (criar > 0) await criarMesas(restaurantId, criar, limite);
}

/** Tira a última mesa da casa. As vendas dela ficam no histórico. */
export async function tirarUltimaMesa(restaurantId: string) {
  const r = db.restaurants.find((x) => x.id === restaurantId), minhas = db.tables.filter((t) => t.restaurantId === restaurantId).sort((a, b) => b.number - a.number);
  const t = minhas[0];
  if (!r || minhas.length <= 1) throw new ApiError("A casa precisa de pelo menos uma mesa", 409);
  if (daSessao(t).some((o) => o.status !== "cancelado")) throw new ApiError(`A mesa ${t.number} está com a conta aberta. Feche a conta antes.`, 409);
  for (const o of db.orders) if (o.tableId === t.id) o.tableId = "";
  db.calls = db.calls.filter((c) => c.tableId !== t.id);
  db.tables = db.tables.filter((x) => x.id !== t.id);
  r.mesasExtras = Math.min(r.mesasExtras ?? 0, Math.max(0, minhas.length - 1 - PLANOS.mesa.limiteMesas));
  return { numero: t.number };
}

/** Continua a numeração das mesas que a casa já tem. */
export async function criarMesas(restaurantId: string, quantas: number, limite: number) {
  const numeros = db.tables.filter((t) => t.restaurantId === restaurantId).map((t) => t.number);
  if (numeros.length + quantas > limite) throw new ApiError("As mesas mudaram agora há pouco. Confira e tente de novo.", 409);
  const ultima = Math.max(0, ...numeros);
  for (let i = 1; i <= quantas; i++) db.tables.push({ id: uid(), restaurantId, number: ultima + i, token: tableToken(), openedAt: null, people: null });
}

/* ───── Admin do Mesaí ───── */
export async function dadosDoAdmin(desde: string): Promise<AdminDados> {
  return {
    restaurants: db.restaurants.map((r) => ({ id: r.id, slug: r.slug, name: r.name, isDemo: r.isDemo, plan: r.plan, billing: r.billing, mesasExtras: r.mesasExtras ?? 0, createdAt: criadas.get(r.id) ?? null, paidUntil: r.paidUntil ?? null, cancelaEm: r.cancelaEm ?? null, billingName: cobrancas.get(r.id)?.nome ?? "", billingPhone: cobrancas.get(r.id)?.telefone ?? "", cupomAte: r.coupon?.ate ?? null, cupomDescontoCents: r.coupon?.descontoCents ?? 0, suspeita: usosCupom.find((u) => u.restaurantId === r.id)?.suspeita ?? null })),
    tables: db.tables.map((t) => ({ id: t.id, restaurantId: t.restaurantId, number: t.number, token: t.token })),
    orders: db.orders.filter((o) => o.createdAt >= desde).map((o) => ({ restaurantId: o.restaurantId, tableId: o.tableId, status: o.status, totalCents: o.totalCents, createdAt: o.createdAt })),
    members: db.members.map((m) => ({ restaurantId: m.restaurantId, userId: m.userId, role: m.role })),
    emails: { local: "local@mesai" },
    cancelamentos,
    payments: pagamentos.map((p) => ({ restaurantId: p.restaurantId, amountCents: p.amountCents, paidAmountCents: p.paidAmountCents, status: p.status, paidAt: p.paidAt, createdAt: p.createdAt, captureMethod: p.captureMethod })),
  };
}

export async function excluirConta(email: string) {
  if (email !== "local@mesai") throw new ApiError("Nenhuma conta com esse e-mail", 404);
  const ids = db.members.filter((m) => m.userId === "local").map((m) => m.restaurantId);
  const apagar = db.restaurants.filter((r) => ids.includes(r.id) && !r.isDemo);
  const nomes = apagar.map((r) => r.name);
  const fora = new Set(apagar.map((r) => r.id));
  db.restaurants = db.restaurants.filter((r) => !fora.has(r.id));
  db.members = db.members.filter((m) => m.userId !== "local");
  db.tables = db.tables.filter((t) => !fora.has(t.restaurantId));
  db.orders = db.orders.filter((o) => !fora.has(o.restaurantId));
  return { casasApagadas: nomes, casasMantidas: [] as string[] };
}

export async function tirarCupom(restaurantId: string) {
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (!r) throw new ApiError("Casa não encontrada", 404);
  r.coupon = null;
  r.testeAte = testeDaCasa(criadas.get(r.id), null, 0);
  return { ok: true };
}

export async function liberarCasa(restaurantId: string, meses: number) {
  const r = db.restaurants.find((x) => x.id === restaurantId);
  if (!r) throw new ApiError("Casa não encontrada", 404);
  r.paidUntil = meses > 0 ? novoPagoAte(baseDoPeriodo(r), meses) : null;
  if (meses > 0) r.cancelaEm = null;
  return { paidUntil: r.paidUntil };
}

/* ───── Cancelamento (migração 22) ───── */
const cancelamentos: Cancelamento[] = [];
export type NovoCancelamento = Pick<Cancelamento, "casa" | "protocolo" | "tipo" | "motivo" | "ate" | "devolverCents" | "metodo">;
export async function cancelamentosDaCasa(restaurantId: string): Promise<Cancelamento[]> {
  return cancelamentos.filter((c) => c.restaurantId === restaurantId).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}
/** Cancela uma vez só: se a casa já foi cancelada ou pagou nesse meio tempo, recusa. */
export async function cancelarCasa(casa: Restaurant, c: NovoCancelamento): Promise<Cancelamento> {
  const r = db.restaurants.find((x) => x.id === casa.id);
  if (!r) throw new ApiError("Casa não encontrada", 404);
  if (r.cancelaEm || (r.paidUntil ?? null) !== (casa.paidUntil ?? null)) throw new ApiError("A assinatura mudou agora há pouco. Confira e tente de novo.", 409);
  r.cancelaEm = c.ate;
  if (c.devolverCents) r.paidUntil = c.ate;
  const novo: Cancelamento = { ...c, id: uid(), restaurantId: r.id, criadoEm: new Date().toISOString(), devolvidoEm: null, desfeitoEm: null };
  cancelamentos.push(novo);
  return novo;
}
export async function desfazerCancelamento(restaurantId: string, id: string) {
  const r = db.restaurants.find((x) => x.id === restaurantId), c = cancelamentos.find((x) => x.id === id);
  if (!r?.cancelaEm || !c) throw new ApiError("Essa assinatura não está cancelada.", 409);
  r.cancelaEm = null;
  c.desfeitoEm = new Date().toISOString();
}
/** O admin marcou que já devolveu o dinheiro. */
export async function marcarDevolvido(id: string) {
  const c = cancelamentos.find((x) => x.id === id && x.devolverCents > 0 && !x.devolvidoEm && !x.desfeitoEm);
  if (!c) throw new ApiError("Essa devolução já foi marcada.", 409);
  c.devolvidoEm = new Date().toISOString();
  return { ok: true };
}
export async function emailsDosDonos(restaurantId: string): Promise<string[]> {
  return db.members.some((m) => m.restaurantId === restaurantId) ? ["local@mesai"] : [];
}

/* ───── Lembretes de vencimento ───── */
const lembretes = new Map<string, string>();
export async function casasPraLembrete() {
  return db.restaurants.filter((r) => !r.isDemo && (r.paidUntil || r.testeAte)).map((r) => ({ restaurant: r, lastReminder: lembretes.get(r.id) ?? null, emails: ["local@mesai"] }));
}
export async function marcarLembrete(restaurantId: string, chave: string) {
  lembretes.set(restaurantId, chave);
}

/* ───── Leads do site e funil (migração 16) ───── */

const gl = globalThis as unknown as { __mesaiLeads?: { leads: Lead[]; funil: ContagemDia[] } };
const site = (gl.__mesaiLeads ??= { leads: [], funil: [] });

/** Guarda o lead. Quem já deixou o contato só atualiza os dados. Devolve true se é novo. */
export async function salvarLead(l: LeadInput): Promise<boolean> {
  const ja = site.leads.find((x) => x.telefone === l.telefone);
  if (ja) { Object.assign(ja, { nome: l.nome, restaurante: l.restaurante, cidade: l.cidade }); return false; }
  site.leads.push({ id: uid(), ...l, status: "novo", nota: "", createdAt: new Date().toISOString() });
  return true;
}
export async function listarLeads(): Promise<Lead[]> {
  return [...site.leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function mudarLead(id: string, muda: { status?: StatusLead; nota?: string }): Promise<void> {
  const l = site.leads.find((x) => x.id === id);
  if (!l) throw new ApiError("Lead não encontrado", 404);
  Object.assign(l, muda);
}
export async function apagarLead(id: string): Promise<void> {
  site.leads = site.leads.filter((x) => x.id !== id);
}
/** Apaga os que passaram do prazo da política de privacidade e não viraram cliente. */
export async function limparLeads(antesDe: string): Promise<void> {
  site.leads = site.leads.filter((x) => x.status === "cliente" || x.createdAt >= antesDe);
}
export async function contarEvento(evento: Evento, fonte: string): Promise<void> {
  const dia = diaBR();
  const c = site.funil.find((x) => x.dia === dia && x.evento === evento && x.fonte === fonte);
  if (c) c.n++; else site.funil.push({ dia, evento, fonte, n: 1 });
}
export async function contagens(desdeDia: string): Promise<ContagemDia[]> {
  return site.funil.filter((x) => x.dia >= desdeDia);
}

/* ───── Respostas guardadas do admin (migração 17) ───── */
const gg = globalThis as unknown as { __mesaiGuardados?: Map<string, unknown> };
const guardados = (gg.__mesaiGuardados ??= new Map());
export async function usosDosCupons(codigos: string[]): Promise<Record<string, number>> {
  return Object.fromEntries(codigos.map((c) => [c, usosCupom.filter((u) => u.codigo === c).length]));
}
export async function lerGuardado(chave: string): Promise<unknown> { return guardados.get(chave) ?? null; }
export async function guardar(chave: string, valor: unknown): Promise<void> { guardados.set(chave, valor); }
export async function limparGuardados(prefixo: string, antesDe: string): Promise<void> {
  for (const [k, v] of guardados) if (k.startsWith(prefixo) && (v as { em: number }).em < Date.parse(antesDe)) guardados.delete(k);
}
