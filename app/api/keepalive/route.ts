import { connection } from "next/server";
import { hasSupabase, supabaseAdmin } from "@/lib/supabaseAdmin";


/**
 * Visita diária do cron pra o Supabase grátis não pausar (ele pausa depois de 7 dias sem uso).
 * Faz uma leitura pequena e não devolve dado nenhum.
 */
export async function GET() {
  await connection(); // roda a cada visita, nunca fica em cache
  const headers = { "Cache-Control": "no-store" };
  if (!hasSupabase()) return Response.json({ ok: true, banco: "local" }, { headers });
  const { error } = await supabaseAdmin().from("restaurants").select("id", { head: true, count: "exact" }).limit(1);
  if (error) return Response.json({ ok: false }, { status: 503, headers });
  return Response.json({ ok: true, em: new Date().toISOString() }, { headers });
}
