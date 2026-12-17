import { requirePanelAccess } from "@/lib/auth";
import { confirmarPagamento, linkDePagamento, resumoAssinatura } from "@/lib/cobranca";
import { handle } from "@/lib/http";
import { limitar } from "@/lib/limite";
import { ApiError, getPanelView } from "@/lib/store";

type Ctx = { params: Promise<{ slug: string }> };
const txt = (v: unknown) => String(v ?? "").trim();

export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    await requirePanelAccess(slug);
    const { restaurant } = await getPanelView(slug);
    return resumoAssinatura(restaurant);
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    const acesso = await requirePanelAccess(slug);
    if (acesso.isDemo) throw new ApiError("A casa de exemplo não tem mensalidade", 403);
    const body = await req.json().catch(() => ({}));
    const { restaurant } = await getPanelView(slug);
    if (body.action === "pagar") await limitar(`pagar:${slug}`, 15, 3600, "Muitas cobranças abertas seguidas. Tente de novo daqui a pouco.");
    if (body.action === "pagar") return { url: await linkDePagamento(restaurant) };
    if (body.action === "confirmar") {
      const pago = await confirmarPagamento({ orderNsu: txt(body.orderNsu), transactionNsu: txt(body.transactionNsu), invoiceSlug: txt(body.slug), receiptUrl: txt(body.receiptUrl) || null }, restaurant.id);
      return { pago };
    }
    throw new ApiError("Ação desconhecida");
  });
}
