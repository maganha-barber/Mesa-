import "server-only";
import { randomBytes } from "node:crypto";
import { ApiError } from "./erros";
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

export function validRestaurantInput(name: unknown, tables: unknown) {
  const n = String(name ?? "").trim();
  if (n.length < 2 || n.length > 80) throw new ApiError("Nome do restaurante: de 2 a 80 letras");
  const t = Math.floor(Number(tables));
  if (!(t >= 1 && t <= 200)) throw new ApiError("Número de mesas: de 1 a 200");
  return { name: n, tables: t };
}
