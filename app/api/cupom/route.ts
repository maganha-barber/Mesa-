import { ApiError } from "@/lib/erros";
import { handle } from "@/lib/http";
import { conferirCupom } from "@/lib/cupons";
import { ipDe, limitar } from "@/lib/limite";

/** Confere um cupom sem mostrar a lista: só diz se o código digitado vale e quanto tira. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    await limitar(`cupom:${ipDe(req)}`, 15, 600, "Muitos cupons testados. Espere 10 minutos.");
    await new Promise((r) => setTimeout(r, 300)); // chutar cupom em massa fica lento
    const r = conferirCupom(String(body.codigo ?? "").slice(0, 30), "mensal");
    if (!r.ok) throw new ApiError(r.erro, 404);
    return { cupom: r.cupom };
  });
}
