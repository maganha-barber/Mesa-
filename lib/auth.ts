import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { ApiError } from "./erros";
import { getRestaurantAccess, isMember } from "./store";
import { hasSupabase } from "./supabaseAdmin";

/** Cliente do Supabase com a sessão do usuário (cookies). Só serve pra saber QUEM é; os dados passam pela service role. */
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* chamado de um Server Component */ }
      },
    },
  });
}

/** Id do usuário logado. Sem Supabase (modo local) todo mundo é o usuário "local". */
export async function currentUserId(): Promise<string | null> {
  if (!hasSupabase()) return "local";
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser(); // getUser confere o token no Supabase (getSession não confere)
  return data.user?.id ?? null;
}

export async function requireUser(): Promise<string> {
  const id = await currentUserId();
  if (!id) throw new ApiError("Entre na sua conta pra continuar", 401);
  return id;
}

/** Só quem é da casa mexe no painel. O restaurante de exemplo fica aberto pra demonstração. */
export async function requirePanelAccess(slug: string) {
  const access = await getRestaurantAccess(slug);
  if (access.isDemo) return access;
  const userId = await requireUser();
  if (!(await isMember(access.id, userId))) {
    // os donos do Mesaí entram em qualquer painel pra testar e dar suporte
    const { adminLogado } = await import("./admin");
    if (!(await adminLogado())) throw new ApiError("Esse painel não é da sua conta", 403);
  }
  return access;
}

/** É uma casa do próprio admin do Mesaí? Só as dele: na casa de um cliente, o admin vê e paga como o cliente. */
export async function casaDoAdmin(slug: string, id: string) {
  // no modo local todo mundo é admin, então a casa de teste vem pelo nome
  if (!hasSupabase()) return (process.env.CASAS_DO_ADMIN ?? "").split(",").includes(slug);
  const userId = await currentUserId();
  if (!userId || !(await isMember(id, userId))) return false;
  const { adminLogado } = await import("./admin");
  return !!(await adminLogado());
}

/** Igual, mas para a casa travada por falta de pagamento: só a assinatura continua aberta. */
export async function requirePanelAtivo(slug: string) {
  const access = await requirePanelAccess(slug);
  if (access.travada) throw new ApiError("Painel travado. Pague a assinatura pra continuar.", 402);
  return access;
}
