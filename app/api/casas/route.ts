import { requireUser } from "@/lib/auth";
import { ApiError } from "@/lib/erros";
import { handle } from "@/lib/http";
import { validDadosCobranca, validRestaurantInput } from "@/lib/regras";
import { createRestaurant, listMyRestaurants } from "@/lib/store";
import { hasSupabase } from "@/lib/supabaseAdmin";

/** As casas da conta logada. */
export async function GET() {
  return handle(async () => {
    const userId = await requireUser();
    return { local: !hasSupabase(), restaurants: await listMyRestaurants(userId) };
  });
}

/** Cadastra uma casa nova: cria o restaurante, a pessoa vira dona, e já saem as mesas com QR. */
export async function POST(req: Request) {
  return handle(async () => {
    const userId = await requireUser();
    const body = await req.json().catch(() => ({}));
    const { name, tables, plan, billing, cupom } = validRestaurantInput(body.name, body.tables, body.plan, body.billing, body.cupom);
    const dados = validDadosCobranca(body.dados);
    if ((await listMyRestaurants(userId)).length >= 5) throw new ApiError("Uma conta pode ter até 5 restaurantes");
    return createRestaurant(userId, name, tables, plan, billing, cupom, dados);
  });
}
