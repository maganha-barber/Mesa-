/* Leads do site: quem deixou o contato pedindo pra conhecer o Mesaí, e a contagem do funil. Roda no navegador e no servidor. */

export const STATUS_LEAD = ["novo", "conversando", "cliente", "perdido"] as const;
export type StatusLead = (typeof STATUS_LEAD)[number];
export const NOME_STATUS_LEAD: Record<StatusLead, string> = { novo: "Novo", conversando: "Conversando", cliente: "Virou cliente", perdido: "Não quis" };

export interface LeadInput {
  nome: string;
  telefone: string; // só números, com DDD
  restaurante: string;
  cidade: string;
  fonte: string; // utm_source ou o site de onde veio; vazio = acesso direto
  campanha: string; // utm_campaign
}
export interface Lead extends LeadInput { id: string; status: StatusLead; nota: string; createdAt: string }

/** Passos do funil. Só a contagem por dia e origem: nada que identifique quem visitou. */
export const EVENTOS = ["visita", "teste", "criar", "lead", "cookies_sim", "cookies_nao"] as const;
export type Evento = (typeof EVENTOS)[number];
export interface ContagemDia { dia: string; evento: Evento; fonte: string; n: number }

/** Meses que um lead que não virou cliente fica guardado (está na política de privacidade). */
export const MESES_LEAD = 12;

/** "Instagram " → "instagram". Tira o que não é letra, número, ponto, traço ou _. */
export const limparFonte = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40) : "");

/** De onde a pessoa chegou: o utm_source do link ou o site anterior. Vazio = digitou o endereço ou não dá pra saber. */
export function fonteDe(utm: string | null, referrer: string, nossoHost: string) {
  const u = limparFonte(utm);
  if (u) return u;
  try {
    const h = new URL(referrer).hostname.replace(/^(www|m|l|lm)\./, "");
    if (h === nossoHost.replace(/^www\./, "")) return "";
    return limparFonte(h.replace(/\.(com\.br|com|net|org)$/, ""));
  } catch {
    return "";
  }
}

/** O dia em Brasília (AAAA-MM-DD). */
export const diaBR = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
