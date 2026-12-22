import { handle } from "@/lib/http";
import { conferirCupom } from "@/lib/cupons";
import { ipDe, limitar } from "@/lib/limite";

/** Confere um cupom sem mostrar a lista: só diz se o código digitado vale e o que ele dá. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    await limitar(`cupom:${ipDe(req)}`, 15, 600, "Muitos cupons testados. Espere 10 minutos.");
    await new Promise((r) => setTimeout(r, 300)); // chutar cupom em massa fica lento
    return { cupom: await conferirCupom(body.codigo) };
  });
}
