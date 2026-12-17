import "server-only";
import { createHash } from "node:crypto";
import { ApiError } from "./erros";
import { hasSupabase, supabaseAdmin } from "./supabaseAdmin";

/* Limite de tentativas contra robôs (migração 13). Sem a migração, deixa passar e avisa no log. */

const memoria = new Map<string, { inicio: number; n: number }>();
let avisou = false;

/** IP de quem chamou (a Vercel põe no x-forwarded-for). */
export function ipDe(req: Request) {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "sem-ip";
}

const curta = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);

/**
 * Lança 429 se `chave` passou de `max` vezes em `segundos`.
 * Ex.: limitar(`pedido:${token}`, 30, 60) = 30 pedidos por minuto naquela mesa.
 */
export async function limitar(chave: string, max: number, segundos: number, msg = "Muitas tentativas seguidas. Espere um pouco e tente de novo.") {
  const k = curta(chave); // IP e token não ficam legíveis no banco
  if (!hasSupabase()) {
    const agora = Date.now(), v = memoria.get(k);
    const atual = !v || agora - v.inicio > segundos * 1000 ? { inicio: agora, n: 1 } : { inicio: v.inicio, n: v.n + 1 };
    memoria.set(k, atual);
    if (atual.n > max) throw new ApiError(msg, 429);
    return;
  }
  const { data, error } = await supabaseAdmin().rpc("bater_limite", { p_chave: k, p_max: max, p_segundos: segundos });
  if (error) {
    if (!avisou) { console.error("[limite] falta rodar a migração 13?", error.message); avisou = true; }
    return; // sem a tabela não trava ninguém
  }
  if (data === false) throw new ApiError(msg, 429);
}
