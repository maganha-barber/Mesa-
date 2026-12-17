import "server-only";
import { proximaCobranca, situacao } from "./assinatura";
import { SITE } from "./cobranca";
import { brl, type Restaurant } from "./types";
import { esc, moldeEmail } from "./emailLayout";

/* Lembretes da mensalidade por e-mail. Um cron diário chama /api/cron/lembretes; cada aviso sai uma vez por vencimento. */

export type Etapa = "antes" | "vespera" | "atrasada" | "travada";

/** Qual aviso a casa deveria receber hoje (ou nenhum). */
export function etapaDoLembrete(paidUntil: string | null, agora = Date.now()): Etapa | null {
  const s = situacao(paidUntil, agora);
  if (s.tipo === "vencendo") return s.dias <= 1 ? "vespera" : "antes";
  if (s.tipo === "atrasada") return s.dias >= 2 ? "atrasada" : null;
  if (s.tipo === "bloqueada") return "travada";
  return null;
}

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

export function textoDoLembrete(etapa: Etapa, r: Pick<Restaurant, "name" | "slug" | "plan" | "billing" | "coupon" | "paidUntil">) {
  const ate = data(r.paidUntil!);
  const valor = brl(proximaCobranca(r).amountCents);
  const t = {
    antes: { assunto: `A mensalidade do Mesaí vence em ${ate}`, titulo: "Sua mensalidade vence em breve", texto: `A assinatura do Mesaí da ${r.name} vence em ${ate}. Já dá pra pagar ${valor} pelo painel, com Pix ou cartão.` },
    vespera: { assunto: "A mensalidade do Mesaí vence amanhã", titulo: "Vence amanhã", texto: `A assinatura do Mesaí da ${r.name} vence em ${ate}. Pague ${valor} pelo painel pra não ter aviso de atraso.` },
    atrasada: { assunto: "A mensalidade do Mesaí está atrasada", titulo: "Mensalidade atrasada", texto: `A assinatura do Mesaí da ${r.name} venceu em ${ate}. Pague ${valor} pelo painel: alguns dias depois do vencimento o painel da cozinha trava até o pagamento.` },
    travada: { assunto: "O painel do Mesaí foi travado", titulo: "Painel travado", texto: `A assinatura do Mesaí da ${r.name} venceu em ${ate} e o painel foi travado. Os cardápios das mesas continuam funcionando. Pague ${valor} pelo painel pra destravar na hora.` },
  }[etapa];
  const link = `${SITE}/painel/${encodeURIComponent(r.slug)}`;
  const html = moldeEmail({
    titulo: t.titulo,
    previa: t.texto,
    texto: [esc(t.texto)],
    botao: { texto: "Pagar no painel", url: link },
    aviso: "No painel, toque em <b>Pagar</b> na faixa do topo ou em <b>Finanças → Assinatura</b>. Se você já pagou, pode ignorar este e-mail.",
    motivo: `Você recebeu este e-mail porque é dono da ${esc(r.name)} no Mesaí.`,
  });
  const texto = `${t.titulo}\n\n${t.texto}\n\nPagar no painel: ${link}\n\nSe você já pagou, pode ignorar este e-mail.`;
  return { assunto: t.assunto, html, texto };
}

export const emailLigado = () => !!process.env.RESEND_API_KEY?.trim() && !!process.env.EMAIL_FROM?.trim();

export async function enviarEmail(para: string[], m: { assunto: string; html: string; texto: string }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: para, subject: m.assunto, html: m.html, text: m.texto }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
