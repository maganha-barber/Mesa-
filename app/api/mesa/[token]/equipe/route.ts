import { chaveDaMesa } from "@/lib/testeServer";
import { ApiError } from "@/lib/erros";
import { corpo, handle } from "@/lib/http";
import { ipDe, limitar } from "@/lib/limite";
import { anotarPin, closeTable, moveTable, staffByPin, tablesWithStatus } from "@/lib/store";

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
    const body = await corpo(req);
    const chave = await chaveDaMesa(token);
    const t = tentativas.get(chave);
    if (t && t.ate > Date.now()) throw new ApiError("Muitas tentativas. Espere alguns minutos.", 429);

    // conta antes de conferir, de uma vez no banco: mandar centenas de chutes ao mesmo tempo não passa da conta
    await limitar(`pin:${chave}`, 15, 300, "Muitas tentativas. Espere alguns minutos.");
    await limitar(`pin-ip:${ipDe(req)}`, 200, 300, "Muitas tentativas. Espere alguns minutos.");
    const pin = String(body.pin ?? "").trim().slice(0, 12);
    const { table, restaurant, ok, bloqueadoAte, erros } = await staffByPin(token, pin);
    if (!restaurant.hasStaffPin) throw new ApiError("A casa ainda não criou a senha dos garçons. No painel: QR e tablet → Senha do tablet.", 409);
    // trava guardada no banco: vale mesmo se cada tentativa cair num servidor diferente
    if (bloqueadoAte > Date.now()) throw new ApiError("Muitas tentativas. Espere alguns minutos.", 429);
    if (!restaurant.isDemo) await anotarPin(restaurant.id, ok, erros);
    if (!ok) {
      const erros = (t?.erros ?? 0) + 1;
      tentativas.set(chave, { erros: erros >= 5 ? 0 : erros, ate: erros >= 5 ? Date.now() + 5 * 60_000 : 0 });
      await new Promise((r) => setTimeout(r, 600)); // chute mais lento
      throw new ApiError("Senha errada", 401);
    }
    tentativas.delete(chave);

    switch (body.action) {
      case "entrar":
        return { slug: restaurant.slug, mesa: table.number, mesas: await tablesWithStatus(restaurant.id) };
      case "trocar":
        return moveTable(restaurant.id, table.id, String(body.to ?? ""));
      case "liberar": {
        // "Cliente não pagou": o motivo fica guardado nos pedidos da conta e aparece nas Finanças
        const naoPagou = body.naoPagou === undefined ? "" : String(body.naoPagou).trim().slice(0, 200);
        if (body.naoPagou !== undefined && naoPagou.length < 3) throw new ApiError("Conte o que aconteceu (pelo menos 3 letras)");
        await closeTable(restaurant.id, table.id, naoPagou);
        return { ok: true };
      }
      default:
        throw new ApiError("Ação desconhecida");
    }
  });
}
