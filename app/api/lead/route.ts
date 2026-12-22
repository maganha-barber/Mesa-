import { handle } from "@/lib/http";
import { validLead } from "@/lib/leads-regras";
import { ipDe, limitar } from "@/lib/limite";
import { contarEvento, salvarLead } from "@/lib/store";

/** O formulário "Quero ver no meu restaurante" da página inicial. */
export async function POST(req: Request) {
  return handle(async () => {
    const b = await req.json().catch(() => ({}));
    if (b.site) return; // campo isca: gente não vê, robô preenche
    const lead = validLead(b);
    await limitar(`lead:${ipDe(req)}`, 5, 3600, "Muitos envios seguidos. Chame a gente no WhatsApp.");
    const novo = await salvarLead(lead);
    if (novo) await contarEvento("lead", lead.fonte);
  });
}
