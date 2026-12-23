/* Cancelamento da assinatura: quanto devolver e até quando a casa funciona (Termos, "Arrependimento, cancelamento e reembolso").
 * Só contas, sem banco: roda no navegador e no servidor. */
import { creditoDoAnual, novoPagoAte, NSU_MESAS, NSU_SUBIDA, situacao, type Cobranca } from "./assinatura";
import type { Restaurant } from "./types";

/** Dias corridos pra desistir da primeira assinatura e receber tudo de volta (CDC, art. 49). */
export const DIAS_ARREPENDIMENTO = 7;
/** Prazo dos Termos pra fazer a devolução. */
export const DIAS_UTEIS_DEVOLUCAO = 10;
/** Dias em que os dados da casa encerrada ficam guardados (Termos, "Depois que a assinatura termina"). */
export const DIAS_GUARDADOS = 90;
const DIA = 86_400_000;

export const MOTIVOS = ["Está caro pra casa", "Não me adaptei", "Faltou uma função", "A casa fechou ou vai fechar", "Vou usar outro sistema", "Outro motivo"] as const;

export type TipoCancelamento = "arrependimento" | "mensal" | "anual" | "teste";
export interface Cotacao { tipo: TipoCancelamento; ate: string; devolverCents: number; /** o acesso acaba no ato */ naHora: boolean }

export interface Cancelamento {
  id: string; restaurantId: string | null; casa: string; protocolo: string; tipo: TipoCancelamento; motivo: string;
  ate: string; devolverCents: number; metodo: string | null; criadoEm: string; devolvidoEm: string | null; desfeitoEm: string | null;
}

type Paga = Pick<Cobranca, "orderNsu" | "description" | "status" | "months" | "paidAt" | "amountCents" | "paidAmountCents">;
type Anterior = Pick<Cancelamento, "tipo" | "devolverCents" | "criadoEm" | "desfeitoEm">;

const diaBR = (ms: number) => Date.parse(`${new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })}T00:00:00Z`) / DIA;
const valor = (c: Paga) => c.paidAmountCents ?? c.amountCents;
const menosMeses = (iso: string, n: number) => (n ? novoPagoAte(iso, -n, 0) : new Date(iso).toISOString());

/** O que acontece se a casa cancelar agora. null = não há o que cancelar. */
export function cotarCancelamento(r: Pick<Restaurant, "paidUntil" | "testeAte" | "cancelaEm" | "isDemo">, cobrancas: Paga[], anteriores: Anterior[], agora = Date.now()): Cotacao | null {
  const s = situacao(r, agora);
  if (r.isDemo || r.cancelaEm || s.tipo === "pendente" || s.tipo === "cancelada" || (s.tipo === "bloqueada" && s.nuncaPagou)) return null;
  const agoraIso = new Date(agora).toISOString();
  if (!r.paidUntil) return { tipo: "teste", ate: s.ate, devolverCents: 0, naHora: false };

  // o que já foi devolvido num cancelamento anterior não volta pra conta
  const validos = anteriores.filter((c) => !c.desfeitoEm);
  const desde = validos.filter((c) => c.devolverCents > 0).map((c) => c.criadoEm).sort().at(-1);
  const pagas = cobrancas.filter((c) => c.status === "paga" && c.paidAt && !/teste de pagamento/.test(c.description) && (!desde || Date.parse(c.paidAt) > Date.parse(desde)))
    .sort((a, b) => Date.parse(b.paidAt!) - Date.parse(a.paidAt!));

  // os 7 dias valem na primeira assinatura da casa; o dia do pagamento não conta
  const primeira = pagas.at(-1);
  if (primeira && !desde && diaBR(agora) - diaBR(Date.parse(primeira.paidAt!)) <= DIAS_ARREPENDIMENTO)
    return { tipo: "arrependimento", ate: agoraIso, devolverCents: pagas.reduce((t, c) => t + valor(c), 0), naHora: true };

  const fim = Date.parse(r.paidUntil);
  const mensalidades = pagas.filter((c) => c.months > 0);
  const tipo = mensalidades[0]?.months === 12 ? "anual" : "mensal";
  if (fim <= agora) return { tipo, ate: agoraIso, devolverCents: 0, naHora: true };

  let faltam = 0; // meses inteiros que ainda não começaram
  while (faltam < 60 && Date.parse(menosMeses(r.paidUntil, faltam + 1)) > agora) faltam++;
  let devolver = 0, tirar = 0;
  for (const c of mensalidades) {
    if (c.months !== 12 || faltam === 0) break; // mensal não tem devolução
    const sobra = Math.min(12, faltam);
    // ninguém usou mais meses do que passaram desde o pagamento
    const usados = Math.min(12 - sobra, Math.floor((agora - Date.parse(c.paidAt!)) / (28 * DIA)) + 1);
    const credito = creditoDoAnual(c.orderNsu); // parte do mensal que virou pagamento do anual
    if (sobra === 12) { devolver += valor(c) + credito; tirar += 12; faltam -= 12; continue; }
    // o anual custa 10 mensalidades, então cada mês usado vale um décimo dele
    let parte = Math.max(0, valor(c) + credito - Math.round((usados * (c.amountCents + credito)) / 10));
    // mesas extras e subida de plano compradas no meio do ano, na mesma regra
    for (const x of pagas) {
      if (x.months !== 0 || !(x.orderNsu.startsWith(NSU_MESAS) || x.orderNsu.startsWith(NSU_SUBIDA)) || Date.parse(x.paidAt!) < Date.parse(c.paidAt!)) continue;
      const total = Math.max(sobra, (fim - Date.parse(x.paidAt!)) / (30.4375 * DIA));
      parte += Math.max(0, Math.round(valor(x) * (1 - (1.2 * (total - sobra)) / total)));
    }
    if (parte > 0) { devolver += parte; tirar += sobra; }
    break;
  }
  return { tipo, ate: menosMeses(r.paidUntil, tirar), devolverCents: devolver, naHora: false };
}

/** Último dia pra devolver, pulando fim de semana (feriado não entra na conta, então a data nunca fica depois do prazo). */
export function prazoDevolucao(criadoEm: string) {
  const d = new Date(criadoEm);
  for (let n = 0; n < DIAS_UTEIS_DEVOLUCAO;) {
    d.setUTCDate(d.getUTCDate() + 1);
    const semana = new Date(diaBR(d.getTime()) * DIA).getUTCDay();
    if (semana !== 0 && semana !== 6) n++;
  }
  return d.toISOString();
}

/** Dá pra voltar atrás: o acesso ainda corre e não há dinheiro pra devolver. */
export const podeVoltar = (c: Pick<Cancelamento, "ate" | "devolverCents">, agora = Date.now()) => c.devolverCents === 0 && Date.parse(c.ate) > agora;
