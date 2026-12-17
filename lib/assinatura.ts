/* Mensalidade do Mesaí: quanto custa a próxima cobrança e em que pé está a casa. Roda no navegador e no servidor. */
import { PLANOS, precoPlano } from "./planos";
import type { Restaurant } from "./types";

/** Dias antes de vencer em que o painel começa a avisar. */
export const DIAS_AVISO = 5;
/** Dias depois de vencer até o painel travar. */
export const DIAS_TOLERANCIA = 7;
const DIA = 86_400_000;

export type Situacao =
  | { tipo: "pendente" }                 // nunca pagou: usa, mas o painel pede pra ativar
  | { tipo: "ativa"; ate: string }
  | { tipo: "vencendo"; ate: string; dias: number }
  | { tipo: "atrasada"; ate: string; dias: number; travaEm: number }
  | { tipo: "bloqueada"; ate: string };

export function situacao(paidUntil: string | null | undefined, agora = Date.now()): Situacao {
  const ate = paidUntil ? Date.parse(paidUntil) : NaN;
  if (!Number.isFinite(ate)) return { tipo: "pendente" };
  const iso = new Date(ate).toISOString();
  if (agora < ate - DIAS_AVISO * DIA) return { tipo: "ativa", ate: iso };
  if (agora < ate) return { tipo: "vencendo", ate: iso, dias: Math.max(1, Math.ceil((ate - agora) / DIA)) };
  const atraso = Math.floor((agora - ate) / DIA);
  if (atraso < DIAS_TOLERANCIA) return { tipo: "atrasada", ate: iso, dias: atraso, travaEm: DIAS_TOLERANCIA - atraso };
  return { tipo: "bloqueada", ate: iso };
}

/** A próxima cobrança: começa quando a atual acaba (ou hoje). O cupom vale nos meses que começam antes do fim dele. */
export function proximaCobranca(r: Pick<Restaurant, "plan" | "billing" | "coupon" | "paidUntil">, agora = Date.now()) {
  const fim = r.paidUntil ? Date.parse(r.paidUntil) : NaN;
  const inicio = Number.isFinite(fim) && fim > agora ? fim : agora;
  const plano = PLANOS[r.plan];
  if (r.billing === "anual") {
    return { amountCents: precoPlano(r.plan, "anual").cobradoCents, months: 12, comDesconto: false, descricao: `Mesaí · plano ${plano.nome} · 12 meses` };
  }
  const cupom = r.coupon && Date.parse(r.coupon.ate) > inicio ? r.coupon : null;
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
