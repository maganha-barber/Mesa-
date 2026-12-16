"use client";
import { createBrowserClient } from "@supabase/ssr";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Sem as chaves públicas o app roda em modo local (sem login de verdade). */
export const supabaseLigado = !!(URL && ANON);

let client: ReturnType<typeof createBrowserClient> | null = null;
export function supabaseBrowser() {
  if (!supabaseLigado) throw new Error("Supabase não configurado");
  return (client ??= createBrowserClient(URL!, ANON!));
}
