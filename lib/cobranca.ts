import "server-only";
import { proximaCobranca, situacao } from "./assinatura";
import { ApiError } from "./erros";
import { conferirPagamento, criarLink, infinitepayLigada } from "./infinitepay";
import { cobrancaPorNsu, dadosDoPagador, listarCobrancas, marcarCobrancaPaga, salvarCobranca } from "./store";
import type { Restaurant } from "./types";

export const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.xn--mesa-ypa.com").replace(/\/$/, "");

/** O que o painel mostra da assinatura. */
export async function resumoAssinatura(r: Restaurant) {
  const cobrancas = await listarCobrancas(r.id);
  return { ligado: infinitepayLigada(), situacao: situacao(r.paidUntil), proxima: proximaCobranca(r), cobrancas };
}

/** Link pra pagar a próxima mensalidade. Reaproveita o link aberto dos últimos 3 dias se o valor for o mesmo. */
export async function linkDePagamento(r: Restaurant, teste = false) {
  if (r.isDemo) throw new ApiError("A casa de exemplo não tem mensalidade", 403);
  // teste do admin: R$ 1,00 que libera 1 mês, pra conferir o caminho inteiro sem pagar a mensalidade
  const prox = teste ? { amountCents: 100, months: 1, descricao: "Mesaí · teste de pagamento" } : proximaCobranca(r);
  const aberta = (await listarCobrancas(r.id)).find((c) =>
    c.status === "aberta" && c.amountCents === prox.amountCents && c.months === prox.months && Date.now() - Date.parse(c.createdAt) < 3 * 86_400_000);
  if (aberta) return aberta.url;
  const orderNsu = `mesai-${r.id.slice(0, 8)}-${Date.now().toString(36)}`;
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
 * Confirma um pagamento. Vem do webhook ou da volta do checkout; nos dois casos pergunta pra InfinitePay antes de liberar,
 * porque o aviso não é assinado. Devolve true quando a cobrança está paga (agora ou antes).
 */
export async function confirmarPagamento(p: { orderNsu: string; transactionNsu: string; invoiceSlug: string; receiptUrl?: string | null }, restaurantId?: string) {
  const orderNsu = p.orderNsu.slice(0, 80), transactionNsu = p.transactionNsu.slice(0, 120), invoiceSlug = p.invoiceSlug.slice(0, 120);
  if (!orderNsu || !transactionNsu || !invoiceSlug) return false;
  const c = await cobrancaPorNsu(orderNsu);
  if (!c || (restaurantId && c.restaurantId !== restaurantId)) return false;
  if (c.status === "paga") return true;
  const check = await conferirPagamento({ orderNsu, transactionNsu, invoiceSlug });
  if (!check.pago || check.amountCents < c.amountCents) return false;
  const receipt = p.receiptUrl && /^https:\/\//.test(p.receiptUrl) ? p.receiptUrl.slice(0, 500) : null;
  await marcarCobrancaPaga(orderNsu, { invoiceSlug, transactionNsu, metodo: check.metodo, paidAmountCents: check.paidAmountCents || check.amountCents, receiptUrl: receipt });
  return true;
}
