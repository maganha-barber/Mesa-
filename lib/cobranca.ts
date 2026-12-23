import "server-only";
import { anualCorrendo, cotarAnual, custoDasExtras, custoDaSubida, limiteDeMesas, NSU_ANUAL, NSU_MESAS, NSU_SUBIDA, oQueLibera, periodoPago, proximaCobranca, situacao, ultimaPaga, type CotacaoAnual } from "./assinatura";
import { ApiError } from "./erros";
import { conferirPagamento, criarLink, infinitepayLigada } from "./infinitepay";
import { MAX_MESAS_EXTRAS, PLANOS, reais, type Periodo, type PlanoId } from "./planos";
import { cancelamentosDaCasa, casaPorId, cobrancaPorNsu, criarMesas, dadosDoPagador, entregarMesas, getRestaurantAccess, liberarCasa, listarCobrancas, marcarCobrancaPaga, mudarPlano, salvarCobranca, somarExtras, tirarCupom, transacaoUsada } from "./store";
import type { Restaurant } from "./types";

export const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.xn--mesa-ypa.com").replace(/\/$/, "");

/** O que o painel mostra da assinatura. */
export async function resumoAssinatura(r: Restaurant) {
  const [cobrancas, desde] = await Promise.all([listarCobrancas(r.id), ultimaDevolucao(r.id)]);
  const cotar = (plano: PlanoId): CotacaoAnual => { const { cheioCents, creditoCents, amountCents, ate, descricao } = cotarAnual(r, plano, cobrancas, desde); return { cheioCents, creditoCents, amountCents, ate, descricao }; };
  // só as pagas: o link de uma cobrança aberta (como o teste de R$ 1,00 do admin) não aparece pra casa
  const pagas = cobrancas.filter((c) => c.status === "paga").map((c) => ({ ...c, url: "" }));
  return { ligado: infinitepayLigada(), situacao: situacao(r), proxima: proximaCobranca(r), cobrancas: pagas, anual: r.isDemo || anualCorrendo(r, cobrancas) ? null : { mesa: cotar("mesa"), salao: cotar("salao") } };
}

/** Quando a casa recebeu dinheiro de volta pela última vez: o que foi pago antes disso não vira desconto. */
async function ultimaDevolucao(id: string) {
  return (await cancelamentosDaCasa(id)).filter((c) => !c.desfeitoEm && c.devolverCents > 0).map((c) => c.criadoEm).sort().at(-1) ?? null;
}

/** Passar pro anual pagando agora, com o que sobrou do mensal descontado. O plano e o período mudam quando o pagamento confirma. */
export async function pagarAnual(r: Restaurant, mesas: number, plano: PlanoId, esperadoCents: number, gratis = false): Promise<{ url?: string }> {
  const max = plano === "mesa" ? PLANOS.mesa.limiteMesas + (r.plan === "mesa" ? r.mesasExtras ?? 0 : 0) : PLANOS.salao.limiteMesas;
  if (mesas > max) throw new ApiError(`O plano ${PLANOS[plano].nome} vai até ${max} mesas e a casa tem ${mesas}.`, 409);
  if (gratis) { await mudarPlano(r.id, { plan: plano, billing: "anual", proximoPlano: null }); return {}; }
  const [cobrancas, desde] = await Promise.all([listarCobrancas(r.id), ultimaDevolucao(r.id)]);
  if (anualCorrendo(r, cobrancas)) throw new ApiError("O anual já está pago.", 409);
  const q = cotarAnual(r, plano, cobrancas, desde);
  if (q.amountCents !== esperadoCents) throw new ApiError(`O valor agora é ${reais(q.amountCents)}. Confira e confirme de novo.`, 409);
  const codigo = `${NSU_ANUAL}${q.creditoCents}-`, descricao = q.descricao + (q.creditoCents ? ` (${reais(q.creditoCents)} do mensal já descontados)` : "");
  const aberta = cobrancas.find((c) => c.status === "aberta" && c.orderNsu.startsWith(codigo) && c.amountCents === q.amountCents && c.description === descricao && Date.now() - Date.parse(c.createdAt) < 86_400_000);
  return { url: aberta?.url ?? await abrirCobranca(r, `${codigo}${r.id.slice(0, 8)}-${Date.now().toString(36)}`, { amountCents: q.amountCents, months: 12, descricao }) };
}

/** Link pra pagar a próxima mensalidade. Reaproveita o link aberto dos últimos 3 dias se o valor for o mesmo. */
export async function linkDePagamento(r: Restaurant, teste = false) {
  if (r.isDemo) throw new ApiError("A casa de exemplo não tem mensalidade", 403);
  // teste do admin: R$ 1,00 que libera 1 mês, pra conferir o caminho inteiro sem pagar a mensalidade
  const prox = teste ? { amountCents: 100, months: 1, descricao: "Mesaí · teste de pagamento" } : proximaCobranca(r);
  const aberta = (await listarCobrancas(r.id)).find((c) =>
    c.status === "aberta" && c.amountCents === prox.amountCents && c.months === prox.months && Date.now() - Date.parse(c.createdAt) < 3 * 86_400_000);
  if (aberta) return aberta.url;
  return abrirCobranca(r, `mesai-${r.id.slice(0, 8)}-${Date.now().toString(36)}`, prox);
}

async function abrirCobranca(r: Restaurant, orderNsu: string, prox: { amountCents: number; months: number; descricao: string }) {
  const pagador = await dadosDoPagador(r.id);
  const url = await criarLink({
    orderNsu, descricao: prox.descricao, amountCents: prox.amountCents,
    redirectUrl: `${SITE}/painel/${encodeURIComponent(r.slug)}?pagamento=${orderNsu}`,
    webhookUrl: `${SITE}/api/pagamento/webhook`,
    cliente: { name: pagador.nome || undefined, phone_number: pagador.telefone ? `+55${pagador.telefone}` : undefined },
  });
  await salvarCobranca(r.id, { orderNsu, description: prox.descricao, amountCents: prox.amountCents, months: prox.months, url });
  return url;
}

/**
 * Troca de plano, como está nos Termos: subir vale na hora, pagando a diferença dos dias que faltam (o plano muda quando o
 * pagamento confirma); descer vale na próxima mensalidade. Sem período pago correndo, muda na hora e sem cobrança.
 * `gratis`: casa do admin do Mesaí, troca pros dois lados na hora e sem cobrar.
 * `esperadoCents` é o valor que a tela mostrou: se mudou nesse meio tempo, a pessoa confere de novo.
 */
export async function trocarPlano(r: Restaurant, mesas: number, plano: PlanoId, esperadoCents: number, gratis = false): Promise<{ url?: string }> {
  if (plano === "salao") {
    if (r.plan === "salao") { await mudarPlano(r.id, { proximoPlano: null }); return {}; }
    const cobrancas = await listarCobrancas(r.id);
    const amountCents = gratis ? 0 : custoDaSubida(r, cobrancas);
    if (amountCents !== esperadoCents) throw new ApiError(`O valor agora é ${reais(amountCents)}. Confira e confirme de novo.`, 409);
    if (amountCents === 0) { await mudarPlano(r.id, { plan: "salao", proximoPlano: null }); return {}; }
    const aberta = cobrancas.find((c) => c.status === "aberta" && c.orderNsu.startsWith(NSU_SUBIDA) && c.amountCents === amountCents && Date.now() - Date.parse(c.createdAt) < 86_400_000);
    return { url: aberta?.url ?? await abrirCobranca(r, `${NSU_SUBIDA}${r.id.slice(0, 8)}-${Date.now().toString(36)}`, { amountCents, months: 0, descricao: "Mesaí · mudança pro plano Salão" }) };
  }
  if (r.plan === "mesa") return {};
  const max = PLANOS.mesa.limiteMesas;
  if (mesas > max) throw new ApiError(`O plano Mesa vai até ${max} mesas e a casa tem ${mesas}.`, 409);
  const marcar = !gratis && periodoPago(r) && !!ultimaPaga(await listarCobrancas(r.id));
  await mudarPlano(r.id, marcar ? { proximoPlano: "mesa" } : { plan: "mesa", proximoPlano: null });
  return {};
}

/** As casas do próprio admin ficam sempre pagas: libera mais um ano quando falta pouco pra vencer. */
export async function manterPagas(slugs: string[]) {
  for (const slug of slugs) {
    const casa = await getRestaurantAccess(slug);
    if (!casa.isDemo && !(Date.parse(casa.paidUntil ?? "") > Date.now() + 300 * 86_400_000)) await liberarCasa(casa.id, 12);
  }
}

/** Mensal ou anual: vale na próxima cobrança. O anual encerra o cupom (Termos, "Cupons"). */
export async function trocarPeriodo(r: Restaurant, periodo: Periodo) {
  if (periodo === r.billing) return;
  if (periodo === "anual" && r.coupon) await tirarCupom(r.id);
  await mudarPlano(r.id, { billing: periodo });
}

/**
 * Mais mesas. Dentro do limite do plano não custam nada; no plano Mesa dá pra comprar até 5 além das 15, e elas
 * abrem quando o pagamento confirma. Sem mensalidade paga correndo (dias grátis), abrem agora e entram na próxima cobrança.
 */
export async function acrescentarMesas(r: Restaurant, atuais: number, quantas: number, esperadoCents = 0, gratis = false): Promise<{ url?: string }> {
  if (!Number.isInteger(quantas) || quantas < 1) throw new ApiError("Escolha quantas mesas quer a mais");
  const extras = Math.max(0, atuais + quantas - limiteDeMesas(r));
  if (!extras) { await criarMesas(r.id, quantas, limiteDeMesas(r)); return {}; }
  if (r.plan === "salao") throw new ApiError(r.proximoPlano ? "A casa vai passar pro plano Mesa. Pra ter mais mesas, continue no Salão." : `O Salão vai até ${PLANOS.salao.limiteMesas} mesas.`, 409);
  if ((r.mesasExtras ?? 0) + extras > MAX_MESAS_EXTRAS) throw new ApiError(`O plano Mesa vai até ${PLANOS.mesa.limiteMesas + MAX_MESAS_EXTRAS} mesas com as extras. Pra ter mais, mude pro Salão.`, 409);
  await somarExtras(r.id, 0); // confere o banco antes de abrir uma cobrança que não daria pra entregar
  const cobrancas = await listarCobrancas(r.id), amountCents = gratis ? 0 : custoDasExtras(r, cobrancas, extras);
  if (!gratis && amountCents !== esperadoCents) throw new ApiError(`O valor agora é ${reais(amountCents)}. Confira e confirme de novo.`, 409);
  if (!amountCents) { await entregarMesas(r.id, extras, quantas); return {}; }
  const codigo = `${NSU_MESAS}${extras}-${quantas}-`;
  const aberta = cobrancas.find((c) => c.status === "aberta" && c.orderNsu.startsWith(codigo) && c.amountCents === amountCents && Date.now() - Date.parse(c.createdAt) < 86_400_000);
  return { url: aberta?.url ?? await abrirCobranca(r, `${codigo}${r.id.slice(0, 8)}-${Date.now().toString(36)}`, { amountCents, months: 0, descricao: `Mesaí · ${extras} ${extras === 1 ? "mesa extra" : "mesas extras"}` }) };
}

/**
 * Confirma um pagamento. Vem do webhook ou da volta do checkout; nos dois casos pergunta pra InfinitePay antes de liberar,
 * porque o aviso não é assinado. Devolve true quando a cobrança está paga (agora ou antes).
 */
export async function confirmarPagamento(p: { orderNsu: string; transactionNsu: string; invoiceSlug: string; receiptUrl?: string | null }, restaurantId?: string) {
  const orderNsu = p.orderNsu.slice(0, 80), transactionNsu = p.transactionNsu.slice(0, 120), invoiceSlug = p.invoiceSlug.slice(0, 120);
  if (!orderNsu || !transactionNsu || !invoiceSlug) return false;
  const c = await cobrancaPorNsu(orderNsu);
  if (!c || (restaurantId && c.restaurantId !== restaurantId)) return false;
  if (c.status === "paga") return true;
  if (await transacaoUsada(transactionNsu, orderNsu)) return false;
  const check = await conferirPagamento({ orderNsu, transactionNsu, invoiceSlug });
  if (!check.pago || check.amountCents < c.amountCents) return false;
  const receipt = p.receiptUrl && /^https:\/\//.test(p.receiptUrl) ? p.receiptUrl.slice(0, 500) : null;
  const casa = await casaPorId(c.restaurantId);
  const libera = oQueLibera(casa, c, await listarCobrancas(c.restaurantId), Date.now(), await ultimaDevolucao(c.restaurantId));
  return marcarCobrancaPaga(orderNsu, { invoiceSlug, transactionNsu, metodo: check.metodo, paidAmountCents: check.paidAmountCents || check.amountCents, receiptUrl: receipt }, libera).then(async (ok) => {
    // o cupom de desconto só vale no mensal (Termos, "Cupons")
    if (ok && libera.tipo === "anual" && casa.coupon?.descontoCents) await tirarCupom(casa.id).catch((e) => console.error("[anual] cupom", e));
    return ok || (await cobrancaPorNsu(orderNsu))?.status === "paga";
  });
}
