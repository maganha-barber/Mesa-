/**
 * Textos da tela de boas-vindas da mesa, que o dono edita na aba Visual.
 * Campo vazio usa o texto padrão (e o título vazio usa o nome da casa).
 */
export interface TextosBoasVindas {
  saudacao: string;
  titulo: string;
  texto: string;
  botao: string;
  pergunta: string;
  /** quanto a foto de fundo escurece, de 20 a 90 (%): mais escuro = texto mais fácil de ler */
  escuro: number;
  /** mostrar o QR da mesa no tablet */
  qr: boolean;
}

export const BOAS_VINDAS_PADRAO: TextosBoasVindas = {
  saudacao: "Seja bem-vindo ao",
  titulo: "",
  texto: "Peça daqui mesmo, no seu tempo. O pedido vai direto pra cozinha e o garçom só vem trazer.",
  botao: "Ver o cardápio",
  pergunta: "Como vocês vão pedir?",
  escuro: 70,
  qr: true,
};

const LIMITES = { saudacao: 40, titulo: 60, texto: 220, botao: 28, pergunta: 50 } as const;

/** Lê o que veio do banco ou do formulário: corta tamanhos, limpa espaços, nunca quebra. */
export function lerBoasVindas(raw: unknown): TextosBoasVindas {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const txt = (k: keyof typeof LIMITES) => String(r[k] ?? BOAS_VINDAS_PADRAO[k]).replace(/\s+/g, " ").trim().slice(0, LIMITES[k]);
  const escuro = Math.round(Number(r.escuro ?? BOAS_VINDAS_PADRAO.escuro));
  return {
    saudacao: txt("saudacao"), titulo: txt("titulo"), texto: txt("texto"), botao: txt("botao") || BOAS_VINDAS_PADRAO.botao,
    pergunta: txt("pergunta") || BOAS_VINDAS_PADRAO.pergunta,
    escuro: Number.isFinite(escuro) ? Math.min(90, Math.max(20, escuro)) : BOAS_VINDAS_PADRAO.escuro,
    qr: r.qr === undefined ? true : r.qr === true,
  };
}
