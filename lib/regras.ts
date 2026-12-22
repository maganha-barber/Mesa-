import "server-only";
import { lerBoasVindas, type TextosBoasVindas } from "./boasVindas";
import { gratisNoRodizio, lerNoRodizio, type Rodizio } from "./rodizio";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { ApiError } from "./erros";
import { PLANOS, type Periodo, type PlanoId } from "./planos";
import { documentoValido, soNumeros, telefoneValido } from "./documento";
import { calcular, type Escolha, type GrupoOpcoes, type OpcoesPrato, type Variacao } from "./opcoes";
import type { CallType, MenuItem, OrderLine, OrderStatus } from "./types";

export type RawLine = { itemId: string; qty: number; note?: string; variantId?: string | null; choices?: Escolha[]; rodizio?: boolean };

export const ORDER_STATUSES: OrderStatus[] = ["recebido", "preparando", "pronto", "entregue", "cancelado"];
export const CALL_TYPES: CallType[] = ["garcom", "conta"];

/** Confere o carrinho contra o cardápio. Preço e nome vêm sempre do banco, nunca do navegador. */
/**
 * Confere o pedido e põe o preço de cada linha (o que o navegador manda de preço é ignorado).
 * `mesa`: se a mesa está no rodízio e as regras dele. Prato do rodízio sai a R$ 0 pra quem está no rodízio;
 * "só no rodízio" é recusado pra quem está na carta; o limite de itens por rodada vale só pros grátis.
 */
export function validateOrderLines(lines: unknown, menu: MenuItem[], mesa: { emRodizio: boolean; rodizio: Rodizio | null } = { emRodizio: false, rodizio: null }): OrderLine[] {
  if (!Array.isArray(lines) || lines.length === 0) throw new ApiError("Carrinho vazio");
  if (lines.length > 50) throw new ApiError("Pedido grande demais");
  const rodizioAtivo = !!mesa.rodizio?.on && mesa.emRodizio;
  const built = lines.map((raw: RawLine) => {
    const item = menu.find((i) => i.id === raw?.itemId);
    if (!item) throw new ApiError("Um item não existe mais no cardápio");
    if (!item.available) throw new ApiError(`${item.name} acabou de esgotar`);
    const qty = Math.floor(Number(raw.qty));
    if (!(qty >= 1 && qty <= 30)) throw new ApiError("Quantidade inválida");
    const choices = Array.isArray(raw.choices) ? raw.choices.slice(0, 60).map((c) => ({ groupId: String(c?.groupId ?? ""), optionId: String(c?.optionId ?? ""), qty: Number(c?.qty) })) : [];
    const r = calcular(item, raw.variantId ? String(raw.variantId) : null, choices);
    if (!r.ok) throw new ApiError(`${item.name}: ${r.erro}`);
    const line: OrderLine = { itemId: item.id, name: item.name, priceCents: r.unitCents, qty, note: String(raw.note ?? "").slice(0, 140) };
    if (r.variant) line.variant = r.variant.name;
    if (r.extras.length) line.extras = r.extras;
    // a linha diz de qual cardápio veio; só vale "rodízio" se a mesa está mesmo no rodízio
    const pelaRodizio = rodizioAtivo && raw.rodizio === true;
    if (item.rodizio === "so" && !pelaRodizio) throw new ApiError(`${item.name} é só pra quem está no rodízio`);
    if (gratisNoRodizio(item, pelaRodizio)) { line.priceCents = 0; line.rodizio = "item"; }
    return line;
  });
  const limite = rodizioAtivo ? mesa.rodizio!.limite : 0;
  const naRodada = built.filter((l) => l.rodizio === "item").reduce((s, l) => s + l.qty, 0);
  if (limite > 0 && naRodada > limite) throw new ApiError(`No rodízio vão até ${limite} itens por rodada. Mande o resto no próximo pedido.`);
  return built;
}

/** Configuração do rodízio vinda do painel. */
export function validRodizio(raw: unknown): Rodizio {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const precoCents = Math.round(Number(r.precoCents));
  if (!Number.isFinite(precoCents) || precoCents < 0 || precoCents > 100_000) throw new ApiError("Preço do rodízio: de R$ 0 a R$ 1.000 por pessoa");
  const on = r.on === true;
  if (on && precoCents <= 0) throw new ApiError("Coloque o preço por pessoa antes de ligar o rodízio");
  const limite = Math.floor(Number(r.limite ?? 0));
  if (!Number.isFinite(limite) || limite < 0 || limite > 50) throw new ApiError("Limite por rodada: de 0 (sem limite) a 50 itens");
  const nome = String(r.nome ?? "").trim().slice(0, 40) || "Rodízio";
  return { on, precoCents, nome, detalhe: String(r.detalhe ?? "").trim().slice(0, 200), limite };
}

/** Senha do restaurante de exemplo: pública, aparece na tela pra quem está testando. */
export const PIN_DEMO = "1234";

/** Senha dos garçons no tablet: de 4 a 8 números. */
export function validPin(raw: unknown) {
  const p = String(raw ?? "").trim();
  if (!/^\d{4,8}$/.test(p)) throw new ApiError("A senha tem de 4 a 8 números");
  return p;
}
export const hashPin = (restaurantId: string, pin: string) => createHash("sha256").update(`mesai:${restaurantId}:${pin}`).digest("hex");
export function pinConfere(restaurantId: string, pin: string, hash: string | null | undefined) {
  if (!hash) return false;
  const a = Buffer.from(hashPin(restaurantId, pin)), b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Taxa de serviço: de 0 a 30%, com no máximo duas casas. */
export function validServiceFee(raw: unknown): number {
  const n = typeof raw === "string" ? Number(raw.replace(",", ".")) : Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 30) throw new ApiError("A taxa de serviço vai de 0 a 30%");
  return Math.round(n * 100) / 100;
}

/** Couvert artístico: de R$ 0 a R$ 200 por pessoa. */
export function validCouvert(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 0 || n > 20000) throw new ApiError("O couvert vai de R$ 0 a R$ 200 por pessoa");
  return n;
}
/** Pessoas na mesa: de 1 a 30. */
export function validPessoas(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 30) throw new ApiError("Pessoas na mesa: de 1 a 30");
  return n;
}

export interface ItemInput { categoryId: string; name: string; description: string; priceCents: number; photo: string; opcoes: OpcoesPrato }

/** Prato vindo do painel: nome, descrição, preço em centavos e foto (só do nosso Storage ou de /fotos). */
export function validItemInput(raw: Record<string, unknown>): ItemInput {
  const name = String(raw.name ?? "").trim();
  if (name.length < 1 || name.length > 80) throw new ApiError("Nome do prato: de 1 a 80 letras");
  const description = String(raw.description ?? "").trim().slice(0, 240);
  const priceCents = Math.round(Number(raw.priceCents));
  if (!Number.isFinite(priceCents) || priceCents < 0 || priceCents > 10_000_000) throw new ApiError("Preço inválido");
  const photo = validFoto(raw.photo);
  const categoryId = String(raw.categoryId ?? "");
  if (!categoryId) throw new ApiError("Escolha a categoria");
  return { categoryId, name, description, priceCents, photo, opcoes: validOpcoes(raw.opcoes) };
}

export interface PratoImportado { categoria: string; name: string; description: string; priceCents: number }
/** Lista que saiu da foto do cardápio, já conferida pelo dono. */
export function validImportacao(raw: unknown): PratoImportado[] {
  if (!Array.isArray(raw) || !raw.length) throw new ApiError("Escolha pelo menos um prato");
  if (raw.length > 200) throw new ApiError("Até 200 pratos por vez");
  return raw.map((x) => {
    const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const { name, description, priceCents } = validItemInput({ name: o.name, description: o.description, priceCents: o.priceCents, categoryId: "nova", photo: "" });
    if (priceCents < 1) throw new ApiError(`Coloque o preço de ${name}`);
    return { categoria: validCategoryName(o.categoria), name, description, priceCents };
  });
}

/** O que falta criar: categoria com o mesmo nome é aproveitada, prato repetido na mesma categoria fica de fora. */
export function planejarImportacao(itens: PratoImportado[], categorias: { id: string; name: string }[], pratos: { categoryId: string; name: string }[]) {
  const chave = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const idDe = new Map(categorias.map((c) => [chave(c.name), c.id]));
  const novas = new Map<string, string>();
  const tem = new Set(pratos.map((p) => `${p.categoryId}|${chave(p.name)}`));
  const criar: (PratoImportado & { categoryId: string | null; chaveCategoria: string })[] = [];
  for (const it of itens) {
    const k = chave(it.categoria) || it.categoria, id = idDe.get(k) ?? null, unico = `${id ?? `nova:${k}`}|${chave(it.name) || it.name}`;
    if (tem.has(unico)) continue;
    tem.add(unico);
    if (!id && !novas.has(k)) novas.set(k, it.categoria);
    criar.push({ ...it, categoryId: id, chaveCategoria: k });
  }
  if (categorias.length + novas.size > 30) throw new ApiError("Máximo de 30 categorias. Junte algumas e tente de novo.");
  if (pratos.length + criar.length > 400) throw new ApiError("Máximo de 400 pratos");
  return { criar, novas: [...novas].map(([k, nome]) => ({ chave: k, nome })), pulados: itens.length - criar.length };
}

const idOk = (v: unknown) => {
  const s = String(v ?? "");
  return /^[a-z0-9-]{1,40}$/i.test(s) ? s : randomBytes(6).toString("hex");
};
const nomeOk = (v: unknown, oque: string) => {
  const n = String(v ?? "").trim();
  if (n.length < 1 || n.length > 60) throw new ApiError(`${oque}: de 1 a 60 letras`);
  return n;
};
const centavosOk = (v: unknown) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000) throw new ApiError("Preço de opção inválido");
  return n;
};
const qtdOk = (v: unknown) => Math.min(20, Math.max(0, Math.floor(Number(v) || 0)));

/** Variações e grupos de escolha vindos do painel. Limites coerentes ou erro em português. */
export function validOpcoes(raw: unknown): OpcoesPrato {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const vs = Array.isArray(r.variants) ? r.variants : [];
  const gs = Array.isArray(r.groups) ? r.groups : [];
  if (vs.length > 30) throw new ApiError("Máximo de 30 variações por prato");
  if (gs.length > 12) throw new ApiError("Máximo de 12 grupos de escolha por prato");
  const variants: Variacao[] = vs.map((v: Record<string, unknown>) => ({
    id: idOk(v.id), name: nomeOk(v.name, "Nome da variação"), priceCents: centavosOk(v.priceCents), available: v.available !== false,
  }));
  if (new Set(variants.map((v) => v.name.toLowerCase())).size !== variants.length) throw new ApiError("Tem duas variações com o mesmo nome");
  const vids = new Set(variants.map((v) => v.id));
  const groups: GrupoOpcoes[] = gs.map((g: Record<string, unknown>) => {
    const name = nomeOk(g.name, "Nome do grupo");
    const os = Array.isArray(g.options) ? g.options : [];
    if (os.length === 0) throw new ApiError(`${name}: coloque pelo menos uma opção`);
    if (os.length > 40) throw new ApiError(`${name}: máximo de 40 opções`);
    const options = os.map((o: Record<string, unknown>) => ({ id: idOk(o.id), name: nomeOk(o.name, `Opção de ${name}`), priceCents: centavosOk(o.priceCents), available: o.available !== false }));
    const repetir = g.repetir === true;
    const confere = (l: { min: number; max: number }, onde: string) => {
      if (l.min > l.max) throw new ApiError(`${name}${onde}: o mínimo passou do máximo`);
      if (!repetir && l.min > options.length) throw new ApiError(`${name}${onde}: pede ${l.min} mas só tem ${options.length} opções`);
      return l;
    };
    const base = confere({ min: qtdOk(g.min), max: Math.max(1, qtdOk(g.max)) }, "");
    const porVariacao: Record<string, { min: number; max: number }> = {};
    const pv = (g.porVariacao && typeof g.porVariacao === "object" ? g.porVariacao : {}) as Record<string, { min?: unknown; max?: unknown }>;
    for (const [vid, l] of Object.entries(pv)) {
      if (!vids.has(vid)) continue;
      const nomeV = variants.find((v) => v.id === vid)!.name;
      porVariacao[vid] = confere({ min: qtdOk(l?.min), max: qtdOk(l?.max) }, ` (${nomeV})`);
    }
    return { id: idOk(g.id), name, min: base.min, max: base.max, repetir, gratis: qtdOk(g.gratis), porVariacao, options };
  });
  return { variantLabel: variants.length ? String(r.variantLabel ?? "").trim().slice(0, 30) || "Opção" : "", variants, groups, rodizio: lerNoRodizio(r.rodizio) };
}

export function validCategoryName(raw: unknown) {
  const n = String(raw ?? "").trim();
  if (n.length < 1 || n.length > 40) throw new ApiError("Nome da categoria: de 1 a 40 letras");
  return n;
}

export function slugify(name: string) {
  const s = name
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return s.length >= 2 ? s : `casa-${randomBytes(2).toString("hex")}`;
}

/** Token do QR da mesa: curto, mas impossível de adivinhar (ninguém pede pela mesa do vizinho). */
export function tableToken() {
  return randomBytes(9).toString("base64url");
}

export type MetodoPagamento = "pix" | "cartao";
export interface DadosCobranca { nome: string; documento: string; telefone: string; metodo: MetodoPagamento }

/** Quem paga a assinatura: nome, CPF ou CNPJ válido, celular com DDD e Pix ou cartão. */
export function validDadosCobranca(raw: unknown): DadosCobranca {
  const d = (raw ?? {}) as Record<string, unknown>;
  const nome = String(d.nome ?? "").trim().replace(/\s+/g, " ");
  if (nome.length < 5 || !nome.includes(" ") || nome.length > 120) throw new ApiError("Escreva o nome completo de quem paga");
  const documento = soNumeros(String(d.documento ?? ""));
  if (!documentoValido(documento)) throw new ApiError("CPF ou CNPJ inválido. Confira os números.");
  const telefone = soNumeros(String(d.telefone ?? ""));
  if (!telefoneValido(telefone)) throw new ApiError("Celular com DDD, ex.: (11) 98765-4321");
  const metodo: MetodoPagamento = d.metodo === "cartao" ? "cartao" : "pix";
  return { nome, documento, telefone, metodo };
}

export function validRestaurantInput(name: unknown, tables: unknown, plan: unknown, billing: unknown) {
  const n = String(name ?? "").trim();
  if (n.length < 2 || n.length > 80) throw new ApiError("Nome do restaurante: de 2 a 80 letras");
  const p: PlanoId = plan === "salao" ? "salao" : "mesa";
  const b: Periodo = billing === "anual" ? "anual" : "mensal";
  const t = Math.floor(Number(tables));
  const max = PLANOS[p].limiteMesas;
  if (!(t >= 1 && t <= max)) throw new ApiError(p === "mesa" ? `O plano Mesa vai até ${max} mesas. Pra mais, escolha o Salão.` : `Número de mesas: de 1 a ${max}`);
  return { name: n, tables: t, plan: p, billing: b };
}

/** Foto só do nosso armazenamento (ou das fotos de exemplo): nada de link de fora. */
export function validFoto(raw: unknown) {
  const photo = String(raw ?? "").trim();
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const ok = photo === "" || photo.startsWith("/fotos/") || (!!base && photo.startsWith(`${base}/storage/v1/object/public/cardapio/`));
  if (!ok) throw new ApiError("Foto inválida");
  return photo;
}

/** O que aparece nas boas-vindas da mesa: foto de fundo, frase, endereço e horário. */
export type InfoCasa = { name?: string; coverPhoto: string; tagline: string; address: string; hours: string; boasVindas: TextosBoasVindas };
export function validInfoCasa(raw: unknown): InfoCasa {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const txt = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  // nome da casa: o endereço (slug) e os QR das mesas não mudam junto
  const name = r.name === undefined ? undefined : txt(r.name, 80);
  if (name !== undefined && name.length < 2) throw new ApiError("Nome do restaurante: de 2 a 80 letras");
  return { name, coverPhoto: validFoto(r.coverPhoto), tagline: txt(r.tagline, 80), address: txt(r.address, 120), hours: txt(r.hours, 80), boasVindas: lerBoasVindas(r.boasVindas) };
}
