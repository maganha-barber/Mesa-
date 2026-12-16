import { requirePanelAccess } from "@/lib/auth";
import { handle } from "@/lib/http";
import { calcularFinancas, janela, PERIODOS, type Periodo } from "@/lib/financas";
import { ordersSince } from "@/lib/store";

type Ctx = { params: Promise<{ slug: string }> };

/** /api/painel/<slug>/financas?periodo=hoje|7|30|90 */
export async function GET(req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    await requirePanelAccess(slug);
    const q = new URL(req.url).searchParams.get("periodo");
    const periodo: Periodo = PERIODOS.includes(q as Periodo) ? (q as Periodo) : "7";
    const agora = Date.now();
    // busca o período e o trecho de antes, pra comparar
    const { restaurant, orders } = await ordersSince(slug, new Date(janela(periodo, agora).antesInicio).toISOString());
    return calcularFinancas(orders, periodo, restaurant.serviceFeePct, agora);
  });
}
