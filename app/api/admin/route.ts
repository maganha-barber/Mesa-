import { emailsAdmin, requireAdmin } from "@/lib/admin";
import { calcularAdmin } from "@/lib/adminStats";
import { corpo, handle } from "@/lib/http";
import { linkDePagamento } from "@/lib/cobranca";
import { ApiError, dadosDoAdmin, excluirConta, getPanelView, liberarCasa, marcarDevolvido, tirarCupom } from "@/lib/store";

const PERIODOS = [1, 7, 30, 90, 365];

export async function GET(req: Request) {
  return handle(async () => {
    const email = await requireAdmin();
    const pedido = Number(new URL(req.url).searchParams.get("dias"));
    const dias = PERIODOS.includes(pedido) ? pedido : 30;
    const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
    return { email, dias, ...calcularAdmin(await dadosDoAdmin(desde), desde, emailsAdmin()) };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const body = await corpo(req);
    if (body.action === "linkTeste") {
      const slug = String(body.slug ?? "");
      if (!/^[a-z0-9-]{2,40}$/.test(slug)) throw new ApiError("Casa não encontrada", 404);
      const { restaurant } = await getPanelView(slug);
      return { url: await linkDePagamento(restaurant, true) };
    }
    if (body.action === "excluirConta") {
      const email = String(body.email ?? "").trim().toLowerCase();
      if (!email.includes("@")) throw new ApiError("E-mail inválido");
      if (emailsAdmin().has(email)) throw new ApiError("Conta de admin não se exclui por aqui", 403);
      if (String(body.confirmacao ?? "").trim().toLowerCase() !== email) throw new ApiError("Digite o e-mail certinho pra confirmar");
      return excluirConta(email);
    }
    if (body.action === "devolvido") return marcarDevolvido(String(body.id ?? "").match(/^[0-9a-f-]{36}$/i)?.[0] ?? "00000000-0000-0000-0000-000000000000");
    const id = String(body.restaurantId ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError("Casa não encontrada", 404);
    if (body.action === "tirarCupom") return tirarCupom(id);
    if (body.action !== "liberar") throw new ApiError("Ação desconhecida");
    const meses = Number(body.meses);
    if (![0, 1, 12].includes(meses)) throw new ApiError("Escolha 1 mês, 12 meses ou tirar");
    return liberarCasa(id, meses);
  });
}
