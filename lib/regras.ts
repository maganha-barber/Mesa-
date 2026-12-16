import "server-only";
import { randomBytes } from "node:crypto";
import { ApiError } from "./erros";
import { PLANOS, type Periodo, type PlanoId } from "./planos";
import type { CallType, MenuItem, OrderLine, OrderStatus } from "./types";

export type RawLine = { itemId: string; qty: number; note?: string };

export const ORDER_STATUSES: OrderStatus[] = ["recebido", "preparando", "pronto", "entregue", "cancelado"];
export const CALL_TYPES: CallType[] = ["garcom", "conta"];

/** Confere o carrinho contra o cardápio. Preço e nome vêm sempre do banco, nunca do navegador. */
export function validateOrderLines(lines: unknown, menu: MenuItem[]): OrderLine[] {
  if (!Array.isArray(lines) || lines.length === 0) throw new ApiError("Carrinho vazio");
  if (lines.length > 50) throw new ApiError("Pedido grande demais");
  return lines.map((raw: RawLine) => {
    const item = menu.find((i) => i.id === raw?.itemId);
    if (!item) throw new ApiError("Um item não existe mais no cardápio");
    if (!item.available) throw new ApiError(`${item.name} acabou de esgotar`);
    const qty = Math.floor(Number(raw.qty));
    if (!(qty >= 1 && qty <= 30)) throw new ApiError("Quantidade inválida");
    return { itemId: item.id, name: item.name, priceCents: item.priceCents, qty, note: String(raw.note ?? "").slice(0, 140) };
  });
}

/** Taxa de serviço: de 0 a 30%, com no máximo duas casas. */
export function validServiceFee(raw: unknown): number {
  const n = typeof raw === "string" ? Number(raw.replace(",", ".")) : Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 30) throw new ApiError("A taxa de serviço vai de 0 a 30%");
  return Math.round(n * 100) / 100;
}

export interface ItemInput { categoryId: string; name: string; description: string; priceCents: number; photo: string }

/** Prato vindo do painel: nome, descrição, preço em centavos e foto (só do nosso Storage ou de /fotos). */
export function validItemInput(raw: Record<string, unknown>): ItemInput {
  const name = String(raw.name ?? "").trim();
  if (name.length < 1 || name.length > 80) throw new ApiError("Nome do prato: de 1 a 80 letras");
  const description = String(raw.description ?? "").trim().slice(0, 240);
  const priceCents = Math.round(Number(raw.priceCents));
  if (!Number.isFinite(priceCents) || priceCents < 0 || priceCents > 10_000_000) throw new ApiError("Preço inválido");
  const photo = String(raw.photo ?? "").trim();
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const fotoOk = photo === "" || photo.startsWith("/fotos/") || (!!base && photo.startsWith(`${base}/storage/v1/object/public/cardapio/`));
  if (!fotoOk) throw new ApiError("Foto inválida");
  const categoryId = String(raw.categoryId ?? "");
  if (!categoryId) throw new ApiError("Escolha a categoria");
  return { categoryId, name, description, priceCents, photo };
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
