/* Mensalidade do Mesaí: quanto custa a próxima cobrança e em que pé está a casa. Roda no navegador e no servidor. */
import { PLANOS, precoPlano, type Cupom } from "./planos";
import type { Restaurant } from "./types";

/** Dias antes de vencer em que o painel começa a avisar. */
export const DIAS_AVISO = 5;
/** Dias depois de vencer até o painel travar (está nos Termos de uso, seção de atraso). */
export const DIAS_TOLERANCIA = 15;
/** Teste grátis só com cupom. Casa criada até esta data entrou com 14 dias prometidos e continua com eles. */
export const TESTE_SEM_CUPOM_ATE = "2026-12-22T20:50:00.000Z";
const DIAS_TESTE_ANTIGO = 14;
/** O teste das casas antigas conta a partir daqui, pra ninguém travar sem aviso. */
const TESTE_DESDE = "2027-01-01T03:00:00.000Z";
const DIA = 86_400_000;

/** Empurra pra próxima 6h da manhã de Brasília: ninguém trava no meio do jantar. */
function seisDaManha(ms: number) {
  const d = new Date(ms);
  d.setUTCHours(9, 0, 0, 0);
  return d.getTime() < ms ? d.getTime() + DIA : d.getTime();
}

/** Até quando a casa usa de graça sem cupom de dias. Casa nova: até a própria criação, ou seja, nada. */
function fimDoTeste(criadaEm: string | null | undefined): string | null {
  const t = criadaEm ? Date.parse(criadaEm) : NaN;
  if (!Number.isFinite(t)) return null;
  const antiga = t < Date.parse(TESTE_SEM_CUPOM_ATE);
  return new Date(antiga ? seisDaManha(Math.max(t, Date.parse(TESTE_DESDE)) + DIAS_TESTE_ANTIGO * DIA) : t).toISOString();
}

/** O cupom como fica guardado na casa. De dias: sem desconto, e `ate` é o fim dos dias dele, contados da criação.
 * De desconto: `ate` fica um pouco antes do mês seguinte ao último com desconto (a cobrança olha se o mês começa antes dele). */
export function cupomNaCasa(cupom: Cupom | null, criadaEm = new Date().toISOString()): Restaurant["coupon"] {
  if (!cupom) return null;
  if (!cupom.descontoCents) return { codigo: cupom.codigo, descontoCents: 0, ate: new Date(seisDaManha(Date.parse(criadaEm) + cupom.dias * DIA)).toISOString() };
  const fim = fimDoTeste(criadaEm)!;
  return { codigo: cupom.codigo, descontoCents: cupom.descontoCents, ate: new Date(Date.parse(novoPagoAte(fim, cupom.meses, 0)) - 5 * DIA).toISOString() };
}

/** Fim dos dias grátis da casa. Cupom sem desconto é o de dias: vale a data dele (tirou o cupom, acabam os dias grátis). */
export function testeDaCasa(criadaEm: string | null | undefined, cupomAte: string | null | undefined, descontoCents: number | null | undefined): string | null {
  return cupomAte && !descontoCents ? new Date(cupomAte).toISOString() : fimDoTeste(criadaEm);
}

export type Situacao =
  | { tipo: "pendente" }                                  // nunca pagou e não dá pra saber quando foi criada: não trava
  | { tipo: "teste"; ate: string; dias: number }          // nos dias grátis
  | { tipo: "ativa"; ate: string }
  | { tipo: "vencendo"; ate: string; dias: number }
  | { tipo: "atrasada"; ate: string; dias: number; travaEm: number }
  | { tipo: "bloqueada"; ate: string; nuncaPagou: boolean };

type Datas = Pick<Restaurant, "paidUntil" | "testeAte">;

export function situacao(r: Datas, agora = Date.now()): Situacao {
  const ate = r.paidUntil ? Date.parse(r.paidUntil) : NaN;
  if (!Number.isFinite(ate)) {
    const fim = r.testeAte ? Date.parse(r.testeAte) : NaN;
    if (!Number.isFinite(fim)) return { tipo: "pendente" };
    const iso = new Date(fim).toISOString();
    return agora < fim ? { tipo: "teste", ate: iso, dias: Math.max(1, Math.floor((fim - agora) / DIA)) } : { tipo: "bloqueada", ate: iso, nuncaPagou: true };
  }
  const iso = new Date(ate).toISOString();
  if (agora < ate - DIAS_AVISO * DIA) return { tipo: "ativa", ate: iso };
  if (agora < ate) return { tipo: "vencendo", ate: iso, dias: Math.max(1, Math.ceil((ate - agora) / DIA)) };
  const trava = seisDaManha(ate + DIAS_TOLERANCIA * DIA);
  if (agora < trava) return { tipo: "atrasada", ate: iso, dias: Math.floor((agora - ate) / DIA), travaEm: Math.max(1, Math.ceil((trava - agora) / DIA)) };
  return { tipo: "bloqueada", ate: iso, nuncaPagou: false };
}

/** A casa ainda não fez nenhum pagamento? */
export const semPagar = (s: Situacao) => s.tipo === "pendente" || s.tipo === "teste" || (s.tipo === "bloqueada" && s.nuncaPagou);

/** Painel e pedidos parados por falta de pagamento. O exemplo nunca trava. */
export const travada = (r: Datas & Pick<Restaurant, "isDemo">, agora = Date.now()) => !r.isDemo && situacao(r, agora).tipo === "bloqueada";

/** De onde começa a contar o próximo período: quem paga durante o teste não perde os dias grátis. */
export const baseDoPeriodo = (r: Datas) => r.paidUntil ?? r.testeAte ?? null;

/** A próxima cobrança: começa quando a atual acaba (ou hoje). O cupom vale nos meses que começam antes do fim dele. */
export function proximaCobranca(r: Pick<Restaurant, "plan" | "billing" | "coupon" | "paidUntil" | "testeAte">, agora = Date.now()) {
  const base = baseDoPeriodo(r);
  const fim = base ? Date.parse(base) : NaN;
  const inicio = Number.isFinite(fim) && fim > agora ? fim : agora;
  const plano = PLANOS[r.plan];
  if (r.billing === "anual") {
    return { amountCents: precoPlano(r.plan, "anual").cobradoCents, months: 12, comDesconto: false, descricao: `Mesaí · plano ${plano.nome} · 12 meses` };
  }
  const cupom = r.coupon?.descontoCents && Date.parse(r.coupon.ate) > inicio ? r.coupon : null;
  const amountCents = Math.max(100, plano.mensalCents - (cupom?.descontoCents ?? 0));
  return { amountCents, months: 1, comDesconto: !!cupom, descricao: `Mesaí · plano ${plano.nome} · 1 mês${cupom ? " com desconto" : ""}` };
}

/** Soma meses a partir de quando a casa está paga (ou de hoje, se já venceu). */
export function novoPagoAte(paidUntil: string | null | undefined, meses: number, agora = Date.now()) {
  const fim = paidUntil ? Date.parse(paidUntil) : NaN;
  const d = new Date(Number.isFinite(fim) && fim > agora ? fim : agora);
  const dia = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + meses);
  // 31/01 + 1 mês = 28/02, não 03/03
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo));
  return d.toISOString();
}

export interface Cobranca {
  orderNsu: string;
  description: string;
  amountCents: number;
  months: number;
  url: string;
  status: "aberta" | "paga";
  captureMethod: string | null;
  paidAmountCents: number | null;
  receiptUrl: string | null;
  createdAt: string;
  paidAt: string | null;
}
