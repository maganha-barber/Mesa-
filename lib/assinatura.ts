/* Mensalidade do Mesaí: quanto custa a próxima cobrança e em que pé está a casa. Roda no navegador e no servidor. */
import { MESA_EXTRA_CENTS, MESES_PAGOS_NO_ANO, PLANOS, precoPlano, type Cupom } from "./planos";
import type { Restaurant } from "./types";

/** Dias antes de vencer em que o painel começa a avisar. */
export const DIAS_AVISO = 5;
/** Dias depois de vencer até o painel travar (está nos Termos de uso, seção de atraso). */
export const DIAS_TOLERANCIA = 15;
/** Teste grátis só com cupom. Casa criada até esta data entrou com 14 dias prometidos e continua com eles. */
export const TESTE_SEM_CUPOM_ATE = "2026-12-22T20:23:00.000Z";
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
  | { tipo: "cancelada"; ate: string }                   // cancelou e o acesso ainda corre
  | { tipo: "bloqueada"; ate: string; nuncaPagou: boolean; cancelou?: boolean };

type Datas = Pick<Restaurant, "paidUntil" | "testeAte" | "cancelaEm">;

export function situacao(r: Datas, agora = Date.now()): Situacao {
  // cancelada: sem aviso de vencimento e sem os dias de tolerância, acaba na data combinada
  const fimCancelada = r.cancelaEm ? Date.parse(r.cancelaEm) : NaN;
  if (Number.isFinite(fimCancelada)) {
    const iso = new Date(fimCancelada).toISOString();
    return agora < fimCancelada ? { tipo: "cancelada", ate: iso } : { tipo: "bloqueada", ate: iso, nuncaPagou: !r.paidUntil, cancelou: true };
  }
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
export const semPagar = (s: Situacao) => s.tipo === "pendente" || s.tipo === "teste" || (s.tipo === "bloqueada" && s.nuncaPagou && !s.cancelou);

/** Painel e pedidos parados por falta de pagamento. O exemplo nunca trava. */
export const travada = (r: Datas & Pick<Restaurant, "isDemo">, agora = Date.now()) => !r.isDemo && situacao(r, agora).tipo === "bloqueada";

/** De onde começa a contar o próximo período: quem paga durante o teste não perde os dias grátis. */
export const baseDoPeriodo = (r: Datas) => r.paidUntil ?? r.testeAte ?? null;

/** O plano da próxima mensalidade: o de agora, ou a descida já marcada. */
export const planoQueVem = (r: Pick<Restaurant, "plan" | "proximoPlano">) => r.proximoPlano ?? r.plan;

/** Quantas mesas a casa pode ter. Com a descida marcada já vale o limite menor, senão a casa passaria dele antes de descer. */
export const limiteDeMesas = (r: Pick<Restaurant, "plan" | "proximoPlano" | "mesasExtras">) => PLANOS[planoQueVem(r)].limiteMesas + extrasQueVem(r);

/** Mesas extras que entram na próxima mensalidade. No Salão não existe extra. */
export const extrasQueVem = (r: Pick<Restaurant, "plan" | "proximoPlano" | "mesasExtras">) => (planoQueVem(r) === "mesa" ? r.mesasExtras ?? 0 : 0);

/** Tem período pago correndo? (fora dele, trocar de plano não tem diferença a cobrar) */
export const periodoPago = (r: Datas, agora = Date.now()) => ["ativa", "vencendo"].includes(situacao(r, agora).tipo) || (!!r.cancelaEm && !!r.paidUntil && Math.min(Date.parse(r.cancelaEm), Date.parse(r.paidUntil)) > agora);

/** Começo do código das cobranças de subida de plano: pagas, mudam o plano e não somam meses. */
export const NSU_SUBIDA = "mesai-salao-";

/** Dias pagos que ainda faltam: é só por eles que a subida de plano cobra. Os dias grátis não entram. */
export function diasPagos(r: Datas, agora = Date.now()): number {
  if (!periodoPago(r, agora)) return 0;
  const inicio = Math.max(agora, r.testeAte ? Date.parse(r.testeAte) || 0 : 0);
  return Math.max(0, Math.ceil((Date.parse(r.paidUntil!) - inicio) / DIA));
}

type Paga = Pick<Cobranca, "status" | "months" | "paidAt" | "amountCents">;

/** A última mensalidade que a casa pagou de verdade. Sem nenhuma (cortesia, ou só o teste de R$ 1,00), não há diferença a cobrar. */
export const ultimaPaga = (cobrancas: Paga[]) =>
  cobrancas.filter((c) => c.status === "paga" && c.months > 0 && c.amountCents > 100).sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""))[0];

/** O plano que a cobrança pagou. Um link antigo, aberto antes de trocar, vale pelo plano que está escrito nele. */
export const planoDaCobranca = (descricao: string): Restaurant["plan"] | null =>
  /plano Salão/.test(descricao) ? "salao" : /plano Mesa/.test(descricao) ? "mesa" : null;

/**
 * Diferença por mês cobrada só pelos dias pagos que faltam (Termos, "Mudar de plano"). Os dias grátis não entram na conta.
 * 0 = muda sem cobrar nada, a próxima mensalidade já vem no preço novo.
 */
function proporcional(r: Datas, cobrancas: Paga[], porMesCents: number, agora: number): number {
  const dias = diasPagos(r, agora), ultima = ultimaPaga(cobrancas);
  if (!dias || !ultima || porMesCents <= 0) return 0;
  // nunca passa da diferença cheia do período (um mês de 31 dias não sai mais caro)
  const cents = ultima.months === 12
    ? Math.min((porMesCents * MESES_PAGOS_NO_ANO * dias) / 365, porMesCents * MESES_PAGOS_NO_ANO * Math.ceil(dias / 366))
    : Math.min((porMesCents * 12 * dias) / 365, porMesCents * Math.ceil(dias / 31));
  return Math.max(100, Math.round(cents));
}

/** Subir pro Salão agora. As mesas extras que a casa já paga descontam da diferença. */
export const custoDaSubida = (r: Datas & Pick<Restaurant, "mesasExtras">, cobrancas: Paga[], agora = Date.now()) =>
  proporcional(r, cobrancas, PLANOS.salao.mensalCents - PLANOS.mesa.mensalCents - (r.mesasExtras ?? 0) * MESA_EXTRA_CENTS, agora);

/** Mais `extras` mesas além do limite do plano Mesa, a partir de agora. */
export const custoDasExtras = (r: Datas, cobrancas: Paga[], extras: number, agora = Date.now()) =>
  proporcional(r, cobrancas, extras * MESA_EXTRA_CENTS, agora);

/** Cobrança de mesas extras: o código leva quantas extras foram pagas e quantas mesas criar. */
export const NSU_MESAS = "mesai-mesas-";
export function lerNsuMesas(nsu: string) {
  const m = /^mesai-mesas-(\d+)-(\d+)-/.exec(nsu);
  return m ? { extras: Number(m[1]), quantas: Number(m[2]) } : null;
}

/** A próxima cobrança: começa quando a atual acaba (ou hoje). O cupom vale nos meses que começam antes do fim dele. */
export function proximaCobranca(r: Pick<Restaurant, "plan" | "proximoPlano" | "mesasExtras" | "billing" | "coupon" | "paidUntil" | "testeAte">, agora = Date.now()) {
  const base = baseDoPeriodo(r);
  const fim = base ? Date.parse(base) : NaN;
  const inicio = Number.isFinite(fim) && fim > agora ? fim : agora;
  const plano = PLANOS[planoQueVem(r)], n = extrasQueVem(r);
  const extrasCents = n * MESA_EXTRA_CENTS, comExtras = n ? ` + ${n} ${n === 1 ? "mesa extra" : "mesas extras"}` : "";
  if (r.billing === "anual") {
    return { amountCents: precoPlano(planoQueVem(r), "anual").cobradoCents + extrasCents * MESES_PAGOS_NO_ANO, months: 12, comDesconto: false, descricao: `Mesaí · plano ${plano.nome}${comExtras} · 12 meses` };
  }
  const cupom = r.coupon?.descontoCents && Date.parse(r.coupon.ate) > inicio ? r.coupon : null;
  const amountCents = Math.max(100, plano.mensalCents + extrasCents - (cupom?.descontoCents ?? 0));
  return { amountCents, months: 1, comDesconto: !!cupom, descricao: `Mesaí · plano ${plano.nome}${comExtras} · 1 mês${cupom ? " com desconto" : ""}` };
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

/** Soma dias corridos a partir de quando a casa está paga (ou de hoje, se já venceu). */
export function maisDias(paidUntil: string | null | undefined, dias: number, agora = Date.now()) {
  const fim = paidUntil ? Date.parse(paidUntil) : NaN;
  return new Date((Number.isFinite(fim) && fim > agora ? fim : agora) + dias * DIA).toISOString();
}

/* ───── Passar do mensal pro anual ───── */
/** Cobrança do anual: o código leva quanto do mensal foi descontado, em centavos. */
export const NSU_ANUAL = "mesai-anual-";
export const creditoDoAnual = (nsu: string) => Number(/^mesai-anual-(\d+)-/.exec(nsu)?.[1] ?? 0);

/** O anual já está pago e correndo? */
export const anualCorrendo = (r: Datas, cobrancas: Paga[], agora = Date.now()) => periodoPago(r, agora) && ultimaPaga(cobrancas)?.months === 12;

/**
 * Quanto do mensal já pago ainda não foi usado, em dinheiro e em tempo. Refaz a linha do tempo dos pagamentos: dias grátis e de
 * cortesia não valem dinheiro. `desde`: o que foi pago antes de uma devolução já voltou pra pessoa e não conta.
 */
function sobraDoMensal(r: Datas, cobrancas: Pick<Cobranca, "orderNsu" | "status" | "months" | "paidAt" | "amountCents">[], desde: string | null, agora: number) {
  const nada = { cents: 0, ms: 0 };
  if (!periodoPago(r, agora) || anualCorrendo(r, cobrancas, agora)) return nada;
  const ate = Date.parse(r.paidUntil!);
  let fim = (r.testeAte && Date.parse(r.testeAte)) || 0, cents = 0, ms = 0;
  const pagas = cobrancas.filter((c) => c.status === "paga" && c.paidAt && c.amountCents > 100 && (!desde || Date.parse(c.paidAt) > Date.parse(desde)))
    .sort((a, b) => Date.parse(a.paidAt!) - Date.parse(b.paidAt!));
  for (const c of pagas) {
    const pago = Date.parse(c.paidAt!);
    // mesas extras e subida de plano valem do pagamento até o fim do que já estava pago
    const inicio = c.months ? Math.max(pago, fim) : Math.max(pago, (r.testeAte && Date.parse(r.testeAte)) || 0);
    const final = c.months ? Date.parse(novoPagoAte(new Date(inicio).toISOString(), c.months, 0)) : fim;
    if (c.months) fim = final;
    if (c.months > 1 || final <= inicio) continue;
    const falta = Math.min(final, ate) - Math.max(agora, inicio);
    if (falta <= 0) continue;
    cents += Math.round(c.amountCents * Math.min(1, Math.ceil(falta / DIA) / Math.round((final - inicio) / DIA || 1)));
    if (c.months) ms += falta;
  }
  return { cents, ms };
}

export interface CotacaoAnual { cheioCents: number; creditoCents: number; amountCents: number; ate: string; descricao: string }

/** Pagar o anual agora: ele começa hoje e o que sobrou do mensal vira desconto. */
export function cotarAnual(r: Restaurant, plano: Restaurant["plan"], cobrancas: Cobranca[], desde: string | null = null, agora = Date.now()): CotacaoAnual & { ms: number } {
  const cheio = proximaCobranca({ ...r, plan: plano, proximoPlano: null, mesasExtras: plano === "mesa" && r.plan === "mesa" ? r.mesasExtras : 0, billing: "anual" }, agora);
  const sobra = sobraDoMensal(r, cobrancas, desde, agora);
  const creditoCents = Math.min(sobra.cents, cheio.amountCents - 100);
  return { cheioCents: cheio.amountCents, creditoCents, amountCents: cheio.amountCents - creditoCents, ate: fimDoAnual(r, sobra.ms, agora), descricao: cheio.descricao, ms: sobra.ms };
}

/** Doze meses a partir de hoje, sem perder dias grátis ou de cortesia que ainda faltavam. */
export function fimDoAnual(r: Datas, tirarMs: number, agora = Date.now()) {
  const base = baseDoPeriodo(r);
  return novoPagoAte(base ? new Date(Date.parse(base) - tirarMs).toISOString() : null, 12, agora);
}

/** O que um pagamento confirmado libera. */
export type Libera =
  | { tipo: "meses"; meses: number; plano: Restaurant["plan"] | null }
  | { tipo: "dias"; dias: number; plano: Restaurant["plan"] | null }
  | { tipo: "anual"; tirarMs: number; plano: Restaurant["plan"] } // troca o que sobrou do mensal por 12 meses
  | { tipo: "salao" }
  | { tipo: "mesas"; extras: number; quantas: number };

/** Dias em que uma cobrança aberta segura o preço dela. */
const DIAS_PRECO_SEGURO = 3;

/**
 * O link da InfinitePay não vence, então alguém pode guardar um barato e pagar meses depois. Na hora de liberar, o valor pago
 * é comparado com o preço de agora: se não cobre, o dinheiro vira dias de assinatura na mesma proporção. Ninguém perde nada
 * e ninguém ganha plano, mesa ou desconto que já passou.
 */
export function oQueLibera(r: Restaurant, c: Pick<Cobranca, "orderNsu" | "description" | "amountCents" | "months" | "createdAt">, cobrancas: Cobranca[], agora = Date.now(), desde: string | null = null): Libera {
  const pago = c.amountCents;
  const emDias = (precoCents: number, diasDoPreco: number, plano: Restaurant["plan"] | null): Libera =>
    ({ tipo: "dias", dias: Math.max(1, Math.floor((diasDoPreco * pago) / precoCents)), plano });
  const mensal = () => emDias(proximaCobranca({ ...r, billing: "mensal", coupon: null }, agora).amountCents, 30, null);

  const mesas = lerNsuMesas(c.orderNsu);
  if (mesas) return r.plan === "mesa" && pago >= custoDasExtras(r, cobrancas, mesas.extras, agora) ? { tipo: "mesas", ...mesas } : mensal();
  if (c.orderNsu.startsWith(NSU_SUBIDA)) return r.plan === "mesa" && pago >= custoDaSubida(r, cobrancas, agora) ? { tipo: "salao" } : mensal();

  const plano = planoDaCobranca(c.description);
  if (!plano) return { tipo: "meses", meses: c.months, plano: null }; // teste de R$ 1,00, que só o admin abre
  if (c.orderNsu.startsWith(NSU_ANUAL)) {
    const q = cotarAnual(r, plano, cobrancas, desde, agora), dado = creditoDoAnual(c.orderNsu);
    // o crédito encolhe a cada dia: o link aberto há pouco vale mesmo assim
    const folga = agora - Date.parse(c.createdAt) < DIAS_PRECO_SEGURO * DIA ? Math.ceil((q.cheioCents / MESES_PAGOS_NO_ANO) * ((DIAS_PRECO_SEGURO + 1) / 28)) : 0;
    if (pago + q.creditoCents + (dado ? folga : 0) < q.cheioCents) return emDias(q.cheioCents, 365, plano);
    return { tipo: "anual", plano, tirarMs: q.creditoCents ? Math.round(q.ms * Math.min(1, dado / q.creditoCents)) : 0 };
  }
  const extras = plano === "mesa" && r.plan === "mesa" ? r.mesasExtras ?? 0 : 0;
  const hoje = proximaCobranca({ ...r, plan: plano, proximoPlano: null, mesasExtras: extras, billing: c.months === 12 ? "anual" : "mensal" }, agora).amountCents;
  const extrasPagas = Number(/\+ (\d+) mesas? extra/.exec(c.description)?.[1] ?? 0);
  const recente = agora - Date.parse(c.createdAt) < DIAS_PRECO_SEGURO * DIA;
  if (pago >= hoje || (recente && extrasPagas >= extras)) return { tipo: "meses", meses: c.months, plano };
  return emDias(hoje, c.months === 12 ? 365 : 30, plano);
}

/** Mesa além do que o plano cobre: vê o cardápio, mas não pede. As mesas são numeradas em ordem, a partir da 1. */
export const mesaForaDoPlano = (numero: number, r: Pick<Restaurant, "plan" | "proximoPlano" | "mesasExtras" | "isDemo">) => !r.isDemo && numero > limiteDeMesas(r);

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
