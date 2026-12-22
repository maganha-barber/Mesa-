import { requireUser } from "@/lib/auth";
import { manterPagas } from "@/lib/cobranca";
import { ipDe, limitar } from "@/lib/limite";
import { ApiError } from "@/lib/erros";
import { cupomDoCadastro } from "@/lib/cupons";
import { corpo, handle } from "@/lib/http";
import { validDadosCobranca, validRestaurantInput } from "@/lib/regras";
import { createRestaurant, listMyRestaurants } from "@/lib/store";
import { hasSupabase, supabaseAdmin } from "@/lib/supabaseAdmin";
import { VERSAO_TERMOS } from "@/lib/legal";

/** Guarda na própria conta a versão dos termos aceita na assinatura (sem precisar de coluna nova no banco). */
async function registrarAceite(userId: string) {
  if (!hasSupabase()) return;
  const admin = supabaseAdmin().auth.admin;
  const { data } = await admin.getUserById(userId);
  const antes = data.user?.app_metadata ?? {};
  await admin.updateUserById(userId, { app_metadata: { ...antes, termos_versao: VERSAO_TERMOS, termos_aceitos_em: new Date().toISOString() } })
    .catch(() => { /* o aceite não pode travar a criação da casa */ });
}

/** As casas da conta logada. */
export async function GET() {
  return handle(async () => {
    const userId = await requireUser();
    const { adminLogado } = await import("@/lib/admin");
    const admin = !!(await adminLogado()), restaurants = await listMyRestaurants(userId);
    if (admin) {
      const minhas = restaurants.map((r) => r.slug).filter((s) => hasSupabase() || (process.env.CASAS_DO_ADMIN ?? "").split(",").includes(s));
      // se falhar, a lista das casas abre do mesmo jeito
      await manterPagas(minhas).catch((e) => console.error("[admin] manter pagas", e));
    }
    return { local: !hasSupabase(), admin, restaurants };
  });
}

/** Cadastra uma casa nova: cria o restaurante, a pessoa vira dona, e já saem as mesas com QR. */
export async function POST(req: Request) {
  return handle(async () => {
    const userId = await requireUser();
    await limitar(`casa:${userId}`, 40, 3600, "Muitas casas criadas seguidas. Tente de novo daqui a uma hora.");
    await limitar(`casa-ip:${ipDe(req)}`, 60, 3600, "Muitas casas criadas seguidas. Tente de novo daqui a uma hora.");
    const body = await corpo(req);
    const { name, tables, plan, billing } = validRestaurantInput(body.name, body.tables, body.plan, body.billing);
    const dados = validDadosCobranca(body.dados);
    if (body.termos !== VERSAO_TERMOS) throw new ApiError("Marque que leu e aceita os Termos de uso e a Política de privacidade");
    if ((await listMyRestaurants(userId)).length >= 5) throw new ApiError("Uma conta pode ter até 5 restaurantes");
    // só cadastro certo conta aqui: errar o CPF algumas vezes não pode travar a pessoa por uma hora
    await limitar(`casa-nova:${userId}`, 5, 3600, "Muitas casas criadas seguidas. Tente de novo daqui a uma hora.");
    await limitar(`casa-nova-ip:${ipDe(req)}`, 10, 3600, "Muitas casas criadas seguidas. Tente de novo daqui a uma hora.");
    const cupom = await cupomDoCadastro(body.cupom, billing); // conferido de novo: o navegador só mostra
    const casa = await createRestaurant(userId, name, tables, plan, billing, cupom, dados, ipDe(req));
    await registrarAceite(userId);
    return casa;
  });
}
