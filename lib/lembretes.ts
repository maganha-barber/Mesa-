import "server-only";
import { proximaCobranca, situacao } from "./assinatura";
import { DIAS_GUARDADOS, prazoDevolucao, type Cancelamento } from "./cancelamento";
import { SITE } from "./cobranca";
import { brl, type Restaurant } from "./types";
import { esc, moldeEmail } from "./emailLayout";

/* Lembretes da mensalidade por e-mail. Um cron diário chama /api/cron/lembretes; cada aviso sai uma vez por vencimento. */

export type Etapa = "antes" | "vespera" | "atrasada" | "travada" | "testeAcabando" | "testeFim";

/** Qual aviso a casa deveria receber hoje (ou nenhum). */
export function etapaDoLembrete(r: Pick<Restaurant, "paidUntil" | "testeAte" | "cancelaEm">, agora = Date.now()): Etapa | null {
  const s = situacao(r, agora);
  if (s.tipo === "vencendo") return s.dias <= 1 ? "vespera" : "antes";
  if (s.tipo === "atrasada") return s.dias >= 2 ? "atrasada" : null;
  if (s.tipo === "teste") return s.dias <= 3 ? "testeAcabando" : null;
  if (s.tipo === "bloqueada" && s.cancelou) return null; // cancelou: não cobra
  if (s.tipo === "bloqueada") return s.nuncaPagou ? "testeFim" : "travada";
  return null;
}

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

export function textoDoLembrete(etapa: Etapa, r: Pick<Restaurant, "name" | "slug" | "plan" | "billing" | "coupon" | "paidUntil" | "testeAte">) {
  const ate = data((r.paidUntil ?? r.testeAte)!);
  const valor = brl(proximaCobranca(r).amountCents);
  const t = {
    antes: { assunto: `A mensalidade do Mesaí vence em ${ate}`, titulo: "Sua mensalidade vence em breve", texto: `A assinatura do Mesaí da ${r.name} vence em ${ate}. Já dá pra pagar ${valor} pelo painel, com Pix ou cartão.` },
    vespera: { assunto: "A mensalidade do Mesaí vence amanhã", titulo: "Vence amanhã", texto: `A assinatura do Mesaí da ${r.name} vence em ${ate}. Pague ${valor} pelo painel pra não ter aviso de atraso.` },
    atrasada: { assunto: "A mensalidade do Mesaí está atrasada", titulo: "Mensalidade atrasada", texto: `A assinatura do Mesaí da ${r.name} venceu em ${ate}. Pague ${valor} pelo painel: 15 dias depois do vencimento o painel e os pedidos das mesas ficam pausados até o pagamento.` },
    travada: { assunto: "O painel do Mesaí foi travado", titulo: "Painel travado", texto: `A assinatura do Mesaí da ${r.name} venceu em ${ate} e o painel foi travado. As mesas ainda veem o cardápio, mas não fazem pedidos. Pague ${valor} pelo painel pra destravar na hora.` },
    testeAcabando: { assunto: `Seu teste do Mesaí vai até ${ate}`, titulo: "O teste grátis está acabando", texto: `Os dias grátis da ${r.name} vão até ${ate}. Pra continuar, pague ${valor} pelo painel, com Pix ou cartão. Se pagar antes, não perde os dias que faltam.` },
    testeFim: { assunto: "Falta a assinatura do Mesaí", titulo: "Falta só a assinatura", texto: `O painel da ${r.name} está esperando a assinatura. O cardápio, as mesas e o histórico estão guardados. Pague ${valor} pelo painel, com Pix ou cartão, e ele abre na hora.` },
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

/** Segunda via do comprovante de cancelamento, pros donos da casa. */
export function textoDoCancelamento(r: Pick<Restaurant, "name" | "slug">, c: Cancelamento) {
  const linhas = [
    `A assinatura do Mesaí da ${r.name} foi cancelada em ${data(c.criadoEm)}. Protocolo: ${c.protocolo}.`,
    Date.parse(c.ate) > Date.parse(c.criadoEm) ? `O painel e os pedidos funcionam até ${data(c.ate)}. Depois disso, nada mais é cobrado.` : "O painel e os pedidos já estão pausados, e nada mais é cobrado.",
    ...(c.devolverCents ? [`Vamos devolver ${brl(c.devolverCents)} até ${data(prazoDevolucao(c.criadoEm))}. No cartão, o prazo pra aparecer na fatura depende do banco.`] : []),
    `O cardápio, as mesas e o histórico ficam guardados por ${DIAS_GUARDADOS} dias depois do fim. Se quiser voltar, é só assinar de novo pelo painel.`,
  ];
  const link = `${SITE}/painel/${encodeURIComponent(r.slug)}`;
  return {
    assunto: `Assinatura cancelada · ${c.protocolo}`,
    html: moldeEmail({ titulo: "Assinatura cancelada", previa: linhas[0], texto: linhas.map(esc), botao: { texto: "Abrir o painel", url: link }, aviso: "Não foi você? Responda pra gente o quanto antes pelo e-mail que está no rodapé do site.", motivo: `Você recebeu este e-mail porque é dono da ${esc(r.name)} no Mesaí.` }),
    texto: `Assinatura cancelada\n\n${linhas.join("\n\n")}\n\nPainel: ${link}`,
  };
}

/** Aviso pros donos do Mesaí: tem dinheiro pra devolver. */
export function textoDevolverAdmin(c: Cancelamento, prazo: string) {
  const texto = `${c.casa} cancelou (${c.protocolo}). Devolva ${brl(c.devolverCents)} até ${data(prazo)} pelo app da InfinitePay e marque como devolvido no Admin.`;
  const link = `${SITE}/admin#assinaturas`;
  return { assunto: `Devolver ${brl(c.devolverCents)} · ${c.casa}`, html: moldeEmail({ titulo: "Devolução a fazer", previa: texto, texto: [esc(texto)], botao: { texto: "Abrir o Admin", url: link }, motivo: "Você recebeu este e-mail porque é admin do Mesaí." }), texto: `${texto}\n\n${link}` };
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
