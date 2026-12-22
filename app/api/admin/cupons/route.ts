import { requireAdmin } from "@/lib/admin";
import { apagarCupom, criarCupom, editarCupom, listarCupons, mudarCupom } from "@/lib/cupons";
import { ApiError } from "@/lib/erros";
import { corpo, handle } from "@/lib/http";

export async function GET() {
  return handle(async () => {
    await requireAdmin();
    return { cupons: await listarCupons() };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const b = await corpo(req);
    if (b.action === "criar") await criarCupom(b);
    else if (b.action === "editar") await editarCupom(String(b.original ?? ""), b);
    else if (b.action === "mudar") await mudarCupom(String(b.codigo ?? ""), b.ativo === true);
    else if (b.action === "apagar") await apagarCupom(String(b.codigo ?? ""));
    else throw new ApiError("Ação desconhecida");
    return { cupons: await listarCupons() };
  });
}
