import { chaveDaMesa } from "@/lib/testeServer";
import { corpo, handle } from "@/lib/http";
import { ipDe, limitar } from "@/lib/limite";
import { placeOrder } from "@/lib/store";

export async function POST(req: Request) {
  return handle(async () => {
    const body = await corpo(req);
    const token = String(body.token ?? "");
    // uma mesa não faz 20 pedidos num minuto; a rede do restaurante inteiro (todos os tablets) tem folga
    await limitar(`pedido:${await chaveDaMesa(token)}`, 20, 60, "Muitos pedidos seguidos nesta mesa. Espere um minuto.");
    await limitar(`pedido-ip:${ipDe(req)}`, 200, 60);
    return placeOrder(token, body.lines);
  });
}
