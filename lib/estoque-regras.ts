import "server-only";
import { ApiError } from "./erros";
import { arred, MAX_LINHAS_RECEITA, UNIDADES, type LinhaReceita, type Unidade } from "./estoque";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAXIMO = 10_000_000;

/** "1,5" ou "1.5" ou 1.5 → 1.5. Vazio vira 0. */
function numero(v: unknown, oque: string, { podeZero = true } = {}) {
  let n: number;
  if (typeof v === "number") n = v;
  else {
    const s = String(v ?? "").trim();
    n = !s ? 0 : Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
  }
  if (!Number.isFinite(n) || n < 0 || n > MAXIMO) throw new ApiError(`${oque}: número inválido`);
  if (!podeZero && n <= 0) throw new ApiError(`${oque}: precisa ser maior que zero`);
  return arred(n);
}

export type IngredienteInput = { name: string; unit: Unidade; qty: number; minQty: number };

export function validIngrediente(raw: Record<string, unknown>): IngredienteInput {
  const name = String(raw?.name ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 60) throw new ApiError("Nome do ingrediente: de 1 a 60 letras");
  const unit = String(raw?.unit ?? "un") as Unidade;
  if (!UNIDADES.includes(unit)) throw new ApiError("Unidade inválida");
  return { name, unit, qty: numero(raw?.qty, "Quantidade"), minQty: numero(raw?.minQty, "Aviso de acabando") };
}

/** Entrada (positivo) ou saída (negativo) manual. */
export function validDelta(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n === 0 || Math.abs(n) > MAXIMO) throw new ApiError("Quantidade inválida");
  return arred(n);
}

export function validReceita(v: unknown): LinhaReceita[] {
  if (!Array.isArray(v)) throw new ApiError("Receita inválida");
  if (v.length > MAX_LINHAS_RECEITA) throw new ApiError(`No máximo ${MAX_LINHAS_RECEITA} ingredientes por prato`);
  const vistos = new Set<string>();
  return v.map((l) => {
    const ingredientId = String(l?.ingredientId ?? "");
    if (!UUID.test(ingredientId)) throw new ApiError("Escolha o ingrediente de cada linha");
    if (vistos.has(ingredientId)) throw new ApiError("Um ingrediente apareceu duas vezes na receita");
    vistos.add(ingredientId);
    return { ingredientId, qty: numero(l?.qty, "Quantidade na receita", { podeZero: false }) };
  });
}
