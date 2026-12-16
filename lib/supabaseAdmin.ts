import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// MESAI_MEMORIA=1 força o banco em memória (testar sem depender do Supabase).
export const hasSupabase = () => process.env.MESAI_MEMORIA !== "1" && !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

let client: SupabaseClient | null = null;

/** Service role: só no servidor. Criada na primeira chamada, então o build não exige a chave. */
export function supabaseAdmin(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
