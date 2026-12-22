import { requireAdmin } from "@/lib/admin";
import { resumoClarity } from "@/lib/clarity";
import { handle } from "@/lib/http";

export async function GET() {
  return handle(async () => { await requireAdmin(); return resumoClarity(); });
}
/** Botão "Atualizar": gasta 5 dos 10 pedidos diários do Clarity. */
export async function POST() {
  return handle(async () => { await requireAdmin(); return resumoClarity(true); });
}
