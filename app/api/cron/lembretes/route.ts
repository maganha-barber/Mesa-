import { connection } from "next/server";
import { emailLigado, enviarEmail, etapaDoLembrete, textoDoLembrete } from "@/lib/lembretes";
import { limparTestes } from "@/lib/testeServer";
import { MESES_LEAD } from "@/lib/leads";
import { casasPraLembrete, limparLeads, marcarLembrete } from "@/lib/store";

/**
 * Cron diário (vercel.json): manda o lembrete de vencimento de cada casa, uma vez por etapa.
 * Com CRON_SECRET na Vercel, só a própria Vercel consegue chamar (ela manda o segredo no cabeçalho).
 */
export async function GET(req: Request) {
  await connection();
  const segredo = process.env.CRON_SECRET?.trim();
  if (segredo && req.headers.get("authorization") !== `Bearer ${segredo}`) return Response.json({ ok: false }, { status: 401 });
  // prazo da política de privacidade: lead antigo que não virou cliente é apagado
  const limite = new Date();
  limite.setMonth(limite.getMonth() - MESES_LEAD);
  await Promise.all([limparLeads(limite.toISOString()), limparTestes()]);

  if (!emailLigado()) return Response.json({ ok: false, erro: "Falta RESEND_API_KEY e EMAIL_FROM na Vercel" }, { status: 503 });

  const enviados: string[] = [];
  const erros: string[] = [];
  for (const { restaurant: r, lastReminder, emails } of await casasPraLembrete()) {
    const etapa = etapaDoLembrete(r);
    if (!etapa || !emails.length) continue;
    const chave = `${r.paidUntil ?? r.testeAte}|${etapa}`;
    if (lastReminder === chave) continue; // esse aviso já saiu
    try {
      await enviarEmail(emails, textoDoLembrete(etapa, r));
      await marcarLembrete(r.id, chave);
      enviados.push(`${r.slug}:${etapa}`);
    } catch (e) {
      console.error("[lembrete]", r.slug, e);
      erros.push(r.slug);
    }
  }
  return Response.json({ ok: true, enviados, erros }, { headers: { "Cache-Control": "no-store" } });
}
