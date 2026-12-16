import { requirePanelAccess } from "@/lib/auth";
import { handle } from "@/lib/http";
import { ApiError, getPanelView, resolveCall, setItemAvailable, setOrderStatus } from "@/lib/store";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    await requirePanelAccess(slug);
    return getPanelView(slug);
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    await requirePanelAccess(slug);
    const body = await req.json().catch(() => ({}));
    switch (body.action) {
      case "orderStatus":
        return setOrderStatus(slug, String(body.orderId), body.status);
      case "resolveCall":
        return resolveCall(slug, String(body.callId));
      case "itemAvailable":
        return setItemAvailable(slug, String(body.itemId), !!body.available);
      default:
        throw new ApiError("Ação desconhecida");
    }
  });
}
