import { requireAdmin } from "@/lib/admin";
import { ApiError } from "@/lib/erros";
import { handle } from "@/lib/http";
import { diaBR, STATUS_LEAD } from "@/lib/leads";
import { apagarLead, contagens, listarLeads, mudarLead } from "@/lib/store";

export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const pedido = Number(new URL(req.url).searchParams.get("dias"));
    const dias = [1, 7, 30, 90, 365].includes(pedido) ? pedido : 30;
    const [leads, funil] = await Promise.all([listarLeads(), contagens(diaBR(new Date(Date.now() - (dias - 1) * 86_400_000)))]);
    return { leads, funil };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const b = await req.json().catch(() => ({}));
    const id = String(b.id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError("Lead não encontrado", 404);
    if (b.action === "apagar") return apagarLead(id);
    if (b.action !== "mudar") throw new ApiError("Ação desconhecida");
    // só o que veio: mudar a situação e anotar ao mesmo tempo não apaga um com o outro
    if (b.status !== undefined && !STATUS_LEAD.includes(b.status)) throw new ApiError("Situação inválida");
    const muda = { ...(b.status !== undefined && { status: b.status }), ...(typeof b.nota === "string" && { nota: b.nota.trim().slice(0, 500) }) };
    if (!Object.keys(muda).length) throw new ApiError("Nada pra mudar");
    return mudarLead(id, muda);
  });
}
