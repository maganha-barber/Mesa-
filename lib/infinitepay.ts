import "server-only";
import { ApiError } from "./erros";

/* InfinitePay: o link de pagamento sai só com a InfiniteTag (sem chave). O aviso de "pago" (webhook) não é assinado,
 * então nada é liberado sem perguntar de novo pra InfinitePay (payment_check). */
const API = "https://api.checkout.infinitepay.io";

export const infinitepayLigada = () => !!process.env.INFINITEPAY_HANDLE?.trim();
const handleDaConta = () => {
  const h = process.env.INFINITEPAY_HANDLE?.trim().replace(/^\$/, "");
  if (!h) throw new ApiError("O pagamento ainda não está ligado", 503);
  return h;
};

async function post(path: string, body: unknown) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  }).catch((e) => {
    console.error("[infinitepay]", path, e);
    throw new ApiError("A InfinitePay não respondeu, tente de novo", 502);
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("[infinitepay]", path, res.status, json);
    throw new ApiError("A InfinitePay recusou a cobrança, tente de novo", 502);
  }
  return json as Record<string, unknown>;
}

export async function criarLink(p: { orderNsu: string; descricao: string; amountCents: number; redirectUrl: string; webhookUrl: string; cliente?: { name?: string; phone_number?: string } }) {
  const json = await post("/links", {
    handle: handleDaConta(),
    items: [{ quantity: 1, price: p.amountCents, description: p.descricao }],
    order_nsu: p.orderNsu,
    redirect_url: p.redirectUrl,
    webhook_url: p.webhookUrl,
    ...(p.cliente && (p.cliente.name || p.cliente.phone_number) ? { customer: p.cliente } : {}),
  });
  const url = typeof json.url === "string" ? json.url : "";
  if (!url.startsWith("https://")) throw new ApiError("A InfinitePay não devolveu o link de pagamento", 502);
  return url;
}

/** Pergunta pra InfinitePay se essa transação foi paga de verdade. */
export async function conferirPagamento(p: { orderNsu: string; transactionNsu: string; invoiceSlug: string }) {
  const json = await post("/payment_check", { handle: handleDaConta(), order_nsu: p.orderNsu, transaction_nsu: p.transactionNsu, slug: p.invoiceSlug });
  return {
    pago: json.success === true && json.paid === true,
    amountCents: Number(json.amount) || 0,
    paidAmountCents: Number(json.paid_amount) || 0,
    metodo: typeof json.capture_method === "string" ? json.capture_method : null,
  };
}
