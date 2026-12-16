import { ApiError } from "@/lib/erros";
import { handle } from "@/lib/http";
import { closeTable, moveTable, staffByPin, tablesWithStatus } from "@/lib/store";

/** Tentativas erradas por mesa: 5 erros seguram a senha por 5 minutos (cliente chutando no tablet). */
const g = globalThis as unknown as { __mesaiPin?: Map<string, { erros: number; ate: number }> };
const tentativas = (g.__mesaiPin ??= new Map());

/**
 * Menu do garçom no tablet, atrás da senha que a casa escolhe no painel.
 * action: "entrar" (lista as mesas), "trocar" (leva a conta pra outra mesa), "liberar" (fecha a conta da mesa).
 */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    const { token } = await params;
    const body = await req.json().catch(() => ({}));
    const t = tentativas.get(token);
    if (t && t.ate > Date.now()) throw new ApiError("Muitas tentativas. Espere alguns minutos.", 429);

    const pin = String(body.pin ?? "").trim();
    const { table, restaurant, ok } = await staffByPin(token, pin);
    if (!restaurant.hasStaffPin) throw new ApiError("A casa ainda não criou a senha dos garçons. No painel: Mesas e QR → Senha do tablet.", 409);
    if (!ok) {
      const erros = (t?.erros ?? 0) + 1;
      tentativas.set(token, { erros: erros >= 5 ? 0 : erros, ate: erros >= 5 ? Date.now() + 5 * 60_000 : 0 });
      await new Promise((r) => setTimeout(r, 600)); // chute mais lento
      throw new ApiError("Senha errada", 401);
    }
    tentativas.delete(token);

    switch (body.action) {
      case "entrar":
        return { slug: restaurant.slug, mesa: table.number, mesas: await tablesWithStatus(restaurant.id) };
      case "trocar":
        return moveTable(restaurant.id, table.id, String(body.to ?? ""));
      case "liberar":
        await closeTable(restaurant.id, table.id);
        return { ok: true };
      default:
        throw new ApiError("Ação desconhecida");
    }
  });
}
