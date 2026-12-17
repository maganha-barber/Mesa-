import "server-only";
import { supabaseServer } from "./auth";
import { ApiError } from "./erros";
import { hasSupabase } from "./supabaseAdmin";

/** Donos do Mesaí. O e-mail do sócio entra pela variável ADMIN_EMAILS na Vercel (separados por vírgula). */
const FIXOS = ["lpmragi@gmail.com"];
export function emailsAdmin() {
  const extra = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return new Set([...FIXOS, ...extra]);
}

/** E-mail do admin logado, ou null. Sem Supabase (modo local) o usuário local é admin. */
export async function adminLogado(): Promise<string | null> {
  if (!hasSupabase()) return "local";
  const { data } = await (await supabaseServer()).auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (!email || !data.user?.email_confirmed_at) return null;
  return emailsAdmin().has(email) ? email : null;
}

export async function requireAdmin() {
  const email = await adminLogado();
  if (!email) throw new ApiError("Área só dos donos do Mesaí", 403);
  return email;
}
