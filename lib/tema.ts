/**
 * Cores da casa no cardápio da mesa.
 * O dono escolhe duas: a principal (fundos escuros e o texto) e a de destaque (botões e o que está ativo).
 * Daqui sai a paleta inteira, sempre com leitura garantida: a principal é escurecida até o texto ficar legível,
 * e o texto em cima do destaque vira principal, branco ou preto, o que tiver mais contraste.
 */
export interface Tema { principal: string; destaque: string }

export const TEMA_MESAI: Tema = { principal: "#3a1230", destaque: "#ffb000" };

/** Sugestões prontas, pensadas pra tipos de casa comuns. */
export const TEMAS_PRONTOS: { nome: string; tema: Tema }[] = [
  { nome: "Mesaí", tema: TEMA_MESAI },
  { nome: "Sushi", tema: { principal: "#161616", destaque: "#e63b2e" } },
  { nome: "Cantina", tema: { principal: "#1f3b2c", destaque: "#f0b43c" } },
  { nome: "Pizzaria", tema: { principal: "#6e1414", destaque: "#f4c542" } },
  { nome: "Churrasco", tema: { principal: "#2a1a12", destaque: "#e0763a" } },
  { nome: "Café", tema: { principal: "#3b2418", destaque: "#d9a066" } },
  { nome: "Praia", tema: { principal: "#0d3a52", destaque: "#ffb347" } },
  { nome: "Burger", tema: { principal: "#1b1b1b", destaque: "#ffd23f" } },
  { nome: "Açaí", tema: { principal: "#3d1450", destaque: "#9ad14b" } },
  { nome: "Natural", tema: { principal: "#1e3a24", destaque: "#a8d672" } },
];

const HEX = /^#[0-9a-f]{6}$/i;
export const corValida = (c: unknown): c is string => typeof c === "string" && HEX.test(c);

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const hex = (c: RGB) => "#" + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
/** Mistura `a` com `b`: t = 0 é só `a`, t = 1 é só `b`. */
const mistura = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as RGB); };
const luz = (h: string) => {
  const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Contraste WCAG entre duas cores (1 a 21). 4,5 é o mínimo pra texto. */
export const contraste = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

/** Escurece até chegar no contraste pedido contra o fundo. */
function escurecerAte(cor: string, fundo: string, alvo: number) {
  let c = cor;
  for (let i = 0; i < 40 && contraste(c, fundo) < alvo; i++) c = mistura(c, "#000000", 0.08);
  return c;
}

export interface Paleta {
  principal: string; principal2: string; principal3: string;
  destaque: string; destaqueEscuro: string; destaqueHover: string; sobreDestaque: string;
  fundo: string; fundo2: string; fundo3: string; tinta2: string;
  ajustouPrincipal: boolean;
  ajustouDestaque: boolean;
}

export function paleta(t: Tema): Paleta {
  // o texto do cardápio é a cor principal: precisa de leitura folgada no fundo claro
  const principal = escurecerAte(t.principal, "#ffffff", 8);
  const fundoFinal = mistura(principal, "#ffffff", 0.955);
  // o destaque também aparece sobre a cor principal (categoria ativa, número da mesa): clareia se sumir no escuro
  let destaque = t.destaque;
  for (let i = 0; i < 30 && contraste(destaque, principal) < 3; i++) destaque = mistura(destaque, "#ffffff", 0.08);
  // texto em cima do destaque: a principal se der leitura; senão branco (botão é texto grande e em negrito, 3,5 basta) ou preto
  const escolherTexto = (d: string) =>
    contraste(principal, d) >= 4.5 ? principal : contraste("#ffffff", d) >= 3.5 ? "#ffffff" : contraste("#141414", d) >= 4.5 ? "#141414" : null;
  let sobreDestaque = escolherTexto(destaque);
  // nem assim: escurece o destaque até o branco ler bem
  for (let i = 0; i < 30 && !sobreDestaque; i++) { destaque = mistura(destaque, "#000000", 0.06); sobreDestaque = escolherTexto(destaque); }
  sobreDestaque ??= "#ffffff";
  let tinta2 = mistura(principal, "#8a8a8a", 0.45);
  tinta2 = escurecerAte(tinta2, fundoFinal, 5);
  return {
    principal,
    principal2: mistura(principal, "#ffffff", 0.1),
    principal3: mistura(principal, "#ffffff", 0.24),
    destaque,
    destaqueEscuro: mistura(destaque, "#000000", 0.22),
    destaqueHover: mistura(destaque, "#ffffff", 0.16),
    sobreDestaque,
    fundo: fundoFinal,
    fundo2: mistura(principal, "#ffffff", 0.9),
    fundo3: mistura(principal, "#ffffff", 0.84),
    tinta2,
    ajustouPrincipal: principal.toLowerCase() !== t.principal.toLowerCase(),
    ajustouDestaque: destaque.toLowerCase() !== t.destaque.toLowerCase(),
  };
}

/** As variáveis de cor do Tailwind trocadas pelas da casa. Aplicar no <html> (as folhas abrem fora da página). */
export function variaveis(t: Tema): Record<string, string> {
  const p = paleta(t);
  return {
    "--color-jabuticaba": p.principal, "--color-jabuticaba-2": p.principal2, "--color-jabuticaba-3": p.principal3,
    "--color-tinta": p.principal, "--color-tinta-2": p.tinta2,
    "--color-manga": p.destaque, "--color-manga-escura": p.destaqueEscuro, "--color-manga-hover": p.destaqueHover, "--color-sobre-manga": p.sobreDestaque,
    "--color-loucca": p.fundo, "--color-loucca-2": p.fundo2, "--color-loucca-3": p.fundo3,
  };
}

/** Lê o que veio do banco ou do formulário; qualquer coisa estranha vira "sem tema" (cores do Mesaí). */
export function lerTema(v: unknown): Tema | null {
  if (!v || typeof v !== "object") return null;
  const { principal, destaque } = v as Record<string, unknown>;
  if (!corValida(principal) || !corValida(destaque)) return null;
  return { principal: principal.toLowerCase(), destaque: destaque.toLowerCase() };
}

export const mesmoTema = (a: Tema | null, b: Tema | null) =>
  (a?.principal ?? TEMA_MESAI.principal) === (b?.principal ?? TEMA_MESAI.principal) && (a?.destaque ?? TEMA_MESAI.destaque) === (b?.destaque ?? TEMA_MESAI.destaque);
