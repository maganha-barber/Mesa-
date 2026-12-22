import { chaveDaMesa } from "@/lib/testeServer";
import { corpo, handle } from "@/lib/http";
import { ipDe, limitar } from "@/lib/limite";
import { callWaiter } from "@/lib/store";

export async function POST(req: Request) {
  return handle(async () => {
    const body = await corpo(req);
    const token = String(body.token ?? "");
    await limitar(`chamar:${await chaveDaMesa(token)}`, 8, 60, "O garçom já foi chamado. Espere um pouquinho.");
    await limitar(`chamar-ip:${ipDe(req)}`, 120, 60);
    return callWaiter(token, body.type);
  });
}
