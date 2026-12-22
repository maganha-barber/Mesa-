/** Planos do Mesaí. O anual sai com 2 meses de graça (paga 10, leva 12). Preços em centavos. */
export type PlanoId = "mesa" | "salao";
export type Periodo = "mensal" | "anual";

export const PLANOS: Record<PlanoId, { nome: string; mensalCents: number; limiteMesas: number; resumo: string; itens: string[] }> = {
  mesa: {
    nome: "Mesa",
    mensalCents: 12900,
    limiteMesas: 15,
    resumo: "Até 15 mesas",
    itens: ["Cardápio no tablet e no QR", "Painel da cozinha", "Comanda impressa na cozinha", "Chamar garçom, pedir e dividir a conta", "Plaquinhas prontas pra imprimir"],
  },
  salao: {
    nome: "Salão",
    mensalCents: 19900,
    limiteMesas: 200,
    resumo: "Mesas sem limite",
    itens: ["Tudo do plano Mesa", "Tablets fixos em modo quiosque", "Mais de uma tela na cozinha", "Pra casa cheia de sexta a domingo"],
  },
};

export const MESES_PAGOS_NO_ANO = 10;

/** Mesa além das 15 do plano Mesa, por mês. Com as 5 extras a casa paga R$ 189: por R$ 10 a mais, o Salão não tem limite. */
export const MESA_EXTRA_CENTS = 1200;
export const MAX_MESAS_EXTRAS = 5;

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
 * Ou dá dias grátis pra testar (qualquer plano), ou dá desconto por alguns meses (só no mensal).
 * São criados no admin; o servidor confere de novo na hora de criar a casa. */
export interface Cupom { codigo: string; dias: number; descontoCents: number; meses: number }
export interface CupomAdmin extends Cupom { validoAte: string | null; limite: number | null; ativo: boolean; criadoEm: string; usos: number }

/** Preço do mês com o cupom de desconto. */
export const precoComCupom = (id: PlanoId, cupom: Cupom) => Math.max(100, PLANOS[id].mensalCents - cupom.descontoCents);
// A lista de cupons fica no banco e a conferência no servidor (lib/cupons.ts): o código não vai pro navegador.
export const CHAVE_CUPOM = "mesai:cupom";

/** O cupom aplicado fica guardado neste aparelho entre criar a conta e cadastrar a casa. */
export function lerCupomSalvo(): Cupom | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE_CUPOM) ?? "null");
    return c && typeof c.codigo === "string" && [c.dias, c.descontoCents, c.meses].every(Number.isFinite) ? c : null;
  } catch {
    return null;
  }
}
export function salvarCupom(c: Cupom | null) {
  if (c) localStorage.setItem(CHAVE_CUPOM, JSON.stringify(c)); else localStorage.removeItem(CHAVE_CUPOM);
}
