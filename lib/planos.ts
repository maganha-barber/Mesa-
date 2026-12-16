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
const CUPONS: Cupom[] = [{ codigo: "MESAÍ100", descontoCents: 10000, meses: 3 }];

/** "mesai100", "Mesaí 100" e "MESAÍ100" valem igual. */
const chave = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "").toUpperCase();

export type ResultadoCupom = { ok: true; cupom: Cupom } | { ok: false; erro: string };
export function conferirCupom(codigo: string, periodo: Periodo): ResultadoCupom {
  if (!codigo.trim()) return { ok: false, erro: "Digite o cupom" };
  const cupom = CUPONS.find((c) => chave(c.codigo) === chave(codigo));
  if (!cupom) return { ok: false, erro: "Esse cupom não existe. Confira as letras e os números." };
  if (periodo !== "mensal") return { ok: false, erro: `O ${cupom.codigo} vale no plano mensal` };
  return { ok: true, cupom };
}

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
