import { confirmarPagamento } from "@/lib/cobranca";

/** Aviso da InfinitePay. Não é assinado: confirmarPagamento pergunta pra InfinitePay antes de liberar qualquer coisa. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  try {
    const pago = await confirmarPagamento({ orderNsu: s(b.order_nsu), transactionNsu: s(b.transaction_nsu), invoiceSlug: s(b.invoice_slug), receiptUrl: s(b.receipt_url) || null });
    // 400 faz a InfinitePay tentar de novo mais tarde
    return Response.json({ ok: pago }, { status: pago ? 200 : 400 });
  } catch (e) {
    console.error("[webhook infinitepay]", e);
    return Response.json({ ok: false }, { status: 400 });
  }
}
