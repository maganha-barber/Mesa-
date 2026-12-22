import { ApiError } from "@/lib/erros";
import { handle } from "@/lib/http";
import { ipDe, limitar } from "@/lib/limite";
import { EVENTOS, limparFonte } from "@/lib/leads";
import { contarEvento } from "@/lib/store";

/** Soma 1 num passo do funil (visita, teste, criar, escolha dos cookies). Não guarda IP nem aparelho. O "lead" só o servidor conta. */
export async function POST(req: Request) {
  return handle(async () => {
    const b = await req.json().catch(() => ({}));
    if (!EVENTOS.includes(b.evento) || b.evento === "lead") throw new ApiError("Evento desconhecido");
    await limitar(`visita:${ipDe(req)}`, 30, 600);
    await contarEvento(b.evento, limparFonte(b.fonte));
  });
}
