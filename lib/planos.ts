/** Planos do Mesaí. O anual sai com 2 meses de graça (paga 10, leva 12). Preços em centavos. */
export type PlanoId = "mesa" | "salao";
export type Periodo = "mensal" | "anual";

export const PLANOS: Record<PlanoId, { nome: string; mensalCents: number; limiteMesas: number; resumo: string; itens: string[] }> = {
  mesa: {
    nome: "Mesa",
    mensalCents: 24900,
    limiteMesas: 15,
    resumo: "Até 15 mesas",
    itens: ["Cardápio no tablet e no QR", "Painel da cozinha", "Chamar garçom e pedir a conta", "Plaquinhas prontas pra imprimir"],
  },
  salao: {
    nome: "Salão",
    mensalCents: 34900,
    limiteMesas: 200,
    resumo: "Mesas sem limite",
    itens: ["Tudo do plano Mesa", "Tablets fixos em modo quiosque", "Mais de uma tela na cozinha", "Pra casa cheia de sexta a domingo"],
  },
};

export const MESES_PAGOS_NO_ANO = 10;

export function precoPlano(id: PlanoId, periodo: Periodo) {
  const p = PLANOS[id];
  const anualCents = p.mensalCents * MESES_PAGOS_NO_ANO;
  return periodo === "mensal"
    ? { cobradoCents: p.mensalCents, porMesCents: p.mensalCents, economiaCents: 0 }
    : { cobradoCents: anualCents, porMesCents: Math.round(anualCents / 12), economiaCents: p.mensalCents * 12 - anualCents };
}

export const DESCONTO_ANUAL_PCT = Math.round((1 - MESES_PAGOS_NO_ANO / 12) * 100);

export const reais = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: cents % 100 ? 2 : 0 });

/** Escolha guardada entre a tela de criar conta e a de cadastrar a casa. */
export const CHAVE_PLANO = "mesai:plano";
export function lerPlanoSalvo(): { plano: PlanoId; periodo: Periodo } {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_PLANO) ?? "{}");
    return { plano: v.plano === "salao" ? "salao" : "mesa", periodo: v.periodo === "anual" ? "anual" : "mensal" };
  } catch {
    return { plano: "mesa", periodo: "mensal" };
  }
}

/* ───── Cupons ─────
 * Usados na venda de porta em porta: desconto fixo nos primeiros meses do plano mensal,
 * depois volta o preço normal. O servidor confere de novo na hora de criar a casa. */
export interface Cupom { codigo: string; descontoCents: number; meses: number }
// A lista de cupons e a conferência ficam só no servidor (lib/cupons.ts): o código não vai pro navegador.
/** Todo cupom vale só no plano mensal. */
export const CUPOM_SO_MENSAL = "O cupom vale no plano mensal";

/** Preço do mês com o cupom e por quanto tempo. */
export const precoComCupom = (id: PlanoId, cupom: Cupom) => ({
  comCupomCents: Math.max(0, PLANOS[id].mensalCents - cupom.descontoCents),
  normalCents: PLANOS[id].mensalCents,
  meses: cupom.meses,
});

export const CHAVE_CUPOM = "mesai:cupom";

/** O cupom como fica guardado na casa: vale até `ate` (hoje + N meses). */
export function cupomAte(cupom: Cupom | null, desde = new Date()) {
  if (!cupom) return null;
  const ate = new Date(desde);
  ate.setMonth(ate.getMonth() + cupom.meses);
  return { codigo: cupom.codigo, descontoCents: cupom.descontoCents, ate: ate.toISOString() };
}

/** O cupom aplicado fica guardado neste aparelho entre criar a conta e cadastrar a casa. */
export function lerCupomSalvo(): Cupom | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE_CUPOM) ?? "null");
    return c && typeof c.codigo === "string" && Number.isFinite(c.descontoCents) && Number.isFinite(c.meses) ? c : null;
  } catch {
    return null;
  }
}
export function salvarCupom(c: Cupom | null) {
  if (c) localStorage.setItem(CHAVE_CUPOM, JSON.stringify(c)); else localStorage.removeItem(CHAVE_CUPOM);
}
