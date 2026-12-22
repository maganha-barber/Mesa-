import { casaDoAdmin, requirePanelAccess } from "@/lib/auth";
import { acrescentarMesas, confirmarPagamento, linkDePagamento, resumoAssinatura, trocarPeriodo, trocarPlano } from "@/lib/cobranca";
import { handle } from "@/lib/http";
import { limitar } from "@/lib/limite";
import { ApiError, getPanelView, tirarUltimaMesa } from "@/lib/store";

type Ctx = { params: Promise<{ slug: string }> };
const txt = (v: unknown) => String(v ?? "").trim();

export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    const acesso = await requirePanelAccess(slug);
    const [{ restaurant }, gratis] = await Promise.all([getPanelView(slug), casaDoAdmin(slug, acesso.id)]);
    return { ...(await resumoAssinatura(restaurant)), gratis };
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    const acesso = await requirePanelAccess(slug);
    if (acesso.isDemo) throw new ApiError("A casa de exemplo não tem mensalidade", 403);
    const body = await req.json().catch(() => ({}));
    const { restaurant, tables } = await getPanelView(slug);
    if (body.action === "mesas") {
      await limitar(`mesas:${slug}`, 30, 3600, "Muitas mudanças seguidas. Tente de novo daqui a pouco.");
      return acrescentarMesas(restaurant, tables.length, Number(body.quantas), Number(body.esperadoCents) || 0, await casaDoAdmin(slug, acesso.id));
    }
    if (body.action === "tirarMesa") {
      await limitar(`mesas:${slug}`, 30, 3600, "Muitas mudanças seguidas. Tente de novo daqui a pouco.");
      return tirarUltimaMesa(restaurant.id);
    }
    if (body.action === "plano" || body.action === "periodo") {
      await limitar(`plano:${slug}`, 40, 3600, "Muitas mudanças seguidas. Tente de novo daqui a pouco.");
      if (body.action === "plano") {
        if (body.plano !== "mesa" && body.plano !== "salao") throw new ApiError("Escolha o plano");
        return trocarPlano(restaurant, tables.length, body.plano, Number(body.esperadoCents) || 0, await casaDoAdmin(slug, acesso.id));
      }
      if (body.periodo !== "mensal" && body.periodo !== "anual") throw new ApiError("Escolha mensal ou anual");
      await trocarPeriodo(restaurant, body.periodo);
      return { ok: true };
    }
    if (body.action === "pagar") await limitar(`pagar:${slug}`, 15, 3600, "Muitas cobranças abertas seguidas. Tente de novo daqui a pouco.");
    if (body.action === "pagar") return { url: await linkDePagamento(restaurant) };
    if (body.action === "confirmar") {
      const pago = await confirmarPagamento({ orderNsu: txt(body.orderNsu), transactionNsu: txt(body.transactionNsu), invoiceSlug: txt(body.slug), receiptUrl: txt(body.receiptUrl) || null }, restaurant.id);
      return { pago };
    }
    throw new ApiError("Ação desconhecida");
  });
}
