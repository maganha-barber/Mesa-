import "server-only";
import { randomInt } from "node:crypto";
import { emailsAdmin } from "./admin";
import { cotarCancelamento, MOTIVOS, podeVoltar, prazoDevolucao } from "./cancelamento";
import { ApiError } from "./erros";
import { emailLigado, enviarEmail, textoDevolverAdmin, textoDoCancelamento } from "./lembretes";
import { cancelamentosDaCasa, cancelarCasa, desfazerCancelamento, emailsDosDonos, listarCobrancas } from "./store";
import type { Restaurant } from "./types";

/** O que a tela mostra: o cancelamento em curso, ou o que aconteceria cancelando agora. */
export async function resumoCancelamento(r: Restaurant) {
  if (r.isDemo) return { cancelamento: null, cotacao: null };
  const [lista, cobrancas] = await Promise.all([cancelamentosDaCasa(r.id), listarCobrancas(r.id)]);
  return { cancelamento: r.cancelaEm ? lista.find((c) => !c.desfeitoEm) ?? null : null, cotacao: cotarCancelamento(r, cobrancas, lista) };
}

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function novoProtocolo() {
  const dia = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).replace(/-/g, "");
  return `MES-${dia}-${Array.from({ length: 6 }, () => ALFABETO[randomInt(ALFABETO.length)]).join("")}`;
}

/** Cancela na hora, sem etapa de retenção. `esperado` é o que a tela mostrou: se mudou nesse meio tempo, a pessoa confere de novo. */
export async function cancelarAssinatura(r: Restaurant, esperado: { tipo: string; devolverCents: number }, motivo: string) {
  const [lista, cobrancas] = await Promise.all([cancelamentosDaCasa(r.id), listarCobrancas(r.id)]);
  if (r.cancelaEm) throw new ApiError("Essa assinatura já está cancelada.", 409);
  const c = cotarCancelamento(r, cobrancas, lista);
  if (!c) throw new ApiError("Essa casa não tem assinatura pra cancelar.", 409);
  if (c.tipo !== esperado.tipo || c.devolverCents !== esperado.devolverCents) throw new ApiError("O valor mudou agora há pouco. Confira e confirme de novo.", 409);
  const metodo = cobrancas.filter((x) => x.status === "paga").sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""))[0]?.captureMethod ?? null;
  const feito = await cancelarCasa(r, {
    casa: r.name, protocolo: novoProtocolo(), tipo: c.tipo, ate: c.ate, devolverCents: c.devolverCents, metodo,
    motivo: (MOTIVOS as readonly string[]).includes(motivo) ? motivo : "",
  });
  // o comprovante já está na tela; o e-mail é a segunda via e não pode derrubar o cancelamento
  let email = false;
  if (emailLigado()) {
    try {
      const donos = await emailsDosDonos(r.id);
      if (donos.length) { await enviarEmail(donos, textoDoCancelamento(r, feito)); email = true; }
      if (feito.devolverCents) await enviarEmail([...emailsAdmin()], textoDevolverAdmin(feito, prazoDevolucao(feito.criadoEm)));
    } catch (e) { console.error("[cancelamento] e-mail", r.slug, e); }
  }
  return { cancelamento: feito, email };
}

export async function voltarAtras(r: Restaurant) {
  const c = r.cancelaEm ? (await cancelamentosDaCasa(r.id)).find((x) => !x.desfeitoEm) : null;
  if (!c) throw new ApiError("Essa assinatura não está cancelada.", 409);
  if (!podeVoltar(c)) throw new ApiError("Esse cancelamento já terminou. Pra voltar, assine de novo.", 409);
  await desfazerCancelamento(r.id, c.id);
  return { ok: true };
}
