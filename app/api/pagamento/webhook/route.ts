import { confirmarPagamento } from "@/lib/cobranca";
import { ApiError } from "@/lib/erros";
import { ipDe, limitar } from "@/lib/limite";

/** Aviso da InfinitePay. Não é assinado: confirmarPagamento pergunta pra InfinitePay antes de liberar qualquer coisa. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  try {
    // cada aviso faz uma consulta na InfinitePay: robô mandando aviso falso em massa é barrado aqui
    await limitar(`webhook:${ipDe(req)}`, 60, 60);
    const pago = await confirmarPagamento({ orderNsu: s(b.order_nsu), transactionNsu: s(b.transaction_nsu), invoiceSlug: s(b.invoice_slug), receiptUrl: s(b.receipt_url) || null });
    // 400 faz a InfinitePay tentar de novo mais tarde
    return Response.json({ ok: pago }, { status: pago ? 200 : 400 });
  } catch (e) {
    if (e instanceof ApiError && e.status === 429) return Response.json({ ok: false }, { status: 429 });
    console.error("[webhook infinitepay]", e);
    return Response.json({ ok: false }, { status: 400 });
  }
}
