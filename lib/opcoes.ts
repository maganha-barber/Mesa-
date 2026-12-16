/**
 * Variações e escolhas de um prato. Vale igual no navegador (preço ao vivo) e no servidor (preço que vale).
 *
 * - Variação: versões do mesmo produto, cada uma com o próprio preço. Ex.: Refrigerante lata → Coca, Guaraná;
 *   Poke → M, G. Se o prato tem variação, o cliente escolhe exatamente uma.
 * - Grupo de escolha: Proteína, Carboidrato, Adicionais… com mínimo e máximo. Cada opção pode somar um valor.
 *   O limite pode mudar por variação (Poke M: 1 proteína; Poke G: 2).
 */
import type { MenuItem } from "./types";
import { lerNoRodizio, type NoRodizio } from "./rodizio";

export interface Variacao { id: string; name: string; priceCents: number; available: boolean }
export interface Opcao { id: string; name: string; priceCents: number; available: boolean }
export interface Limite { min: number; max: number }
export interface GrupoOpcoes {
  id: string;
  name: string;
  min: number;
  max: number;
  repetir: boolean; // pode pegar a mesma opção mais de uma vez (2× salmão)
  gratis: number; // as N primeiras escolhas não cobram o valor da opção (0 = todas cobram)
  porVariacao: Record<string, Limite>; // limite diferente por variação; max 0 = grupo some nessa variação
  options: Opcao[];
}
export interface OpcoesPrato { variantLabel: string; variants: Variacao[]; groups: GrupoOpcoes[]; rodizio?: NoRodizio }

export const SEM_OPCOES: OpcoesPrato = { variantLabel: "", variants: [], groups: [], rodizio: "nao" };

/** O que o cliente escolheu. */
export interface Escolha { groupId: string; optionId: string; qty: number }
/** Como a escolha fica gravada no pedido (texto, pra cozinha e conta não dependerem do cardápio atual). */
export interface ExtraLinha { group: string; name: string; qty: number; priceCents: number }

export const temOpcoes = (i: Pick<MenuItem, "variants" | "groups">) => i.variants.length > 0 || i.groups.length > 0;

export function limiteDoGrupo(g: GrupoOpcoes, variantId: string | null): Limite {
  return (variantId && g.porVariacao[variantId]) || { min: g.min, max: g.max };
}

/** Preço "a partir de" pro cartão do cardápio. */
export function precoInicial(i: MenuItem): number {
  const vs = i.variants.filter((v) => v.available);
  const base = vs.length ? Math.min(...vs.map((v) => v.priceCents)) : i.priceCents;
  const vid = vs.length ? vs.reduce((a, b) => (b.priceCents < a.priceCents ? b : a)).id : null;
  // soma o mínimo obrigatório mais barato de cada grupo
  let extra = 0;
  for (const g of i.groups) {
    const { min } = limiteDoGrupo(g, vid);
    if (min <= 0) continue;
    const precos = g.options.filter((o) => o.available).map((o) => o.priceCents).sort((a, b) => a - b);
    const pagos = Math.max(0, min - g.gratis);
    extra += precos.slice(0, pagos).reduce((s, p) => s + p, 0);
  }
  return base + extra;
}

export const variaPreco = (i: MenuItem) => i.variants.length > 1 && new Set(i.variants.map((v) => v.priceCents)).size > 1;

export type Resultado =
  | { ok: true; unitCents: number; variant: Variacao | null; extras: ExtraLinha[] }
  | { ok: false; erro: string };

/** Confere a escolha contra as regras do prato e calcula o preço de uma unidade. */
export function calcular(item: MenuItem, variantId: string | null, escolhas: Escolha[]): Resultado {
  let variant: Variacao | null = null;
  if (item.variants.length) {
    variant = item.variants.find((v) => v.id === variantId) ?? null;
    if (!variant) return { ok: false, erro: `Escolha ${item.variantLabel ? item.variantLabel.toLowerCase() : "uma opção"}` };
    if (!variant.available) return { ok: false, erro: `${variant.name} acabou` };
  }
  let unit = variant ? variant.priceCents : item.priceCents;
  const extras: ExtraLinha[] = [];
  const conhecidos = new Set(item.groups.map((g) => g.id));
  if (escolhas.some((e) => !conhecidos.has(e.groupId))) return { ok: false, erro: "Uma opção não existe mais" };

  for (const g of item.groups) {
    const lim = limiteDoGrupo(g, variant?.id ?? null);
    const doGrupo = escolhas.filter((e) => e.groupId === g.id && e.qty > 0);
    const total = doGrupo.reduce((s, e) => s + e.qty, 0);
    if (total < lim.min) return { ok: false, erro: lim.min === 1 ? `Escolha ${g.name.toLowerCase()}` : `Escolha ${lim.min} em ${g.name}` };
    if (total > lim.max) return { ok: false, erro: `${g.name}: no máximo ${lim.max}` };
    // as primeiras "grátis" escolhas saem sem acréscimo, começando pelas mais caras (melhor pro cliente)
    const linhas: { o: Opcao; qty: number }[] = [];
    // a mesma opção em duas linhas seria um jeito de furar o "não repete"
    if (new Set(doGrupo.map((e) => e.optionId)).size !== doGrupo.length) return { ok: false, erro: `${g.name}: opção repetida` };
    for (const e of doGrupo) {
      const o = g.options.find((x) => x.id === e.optionId);
      if (!o) return { ok: false, erro: "Uma opção não existe mais" };
      if (!o.available) return { ok: false, erro: `${o.name} acabou` };
      if (!Number.isInteger(e.qty) || e.qty < 1 || (!g.repetir && e.qty > 1)) return { ok: false, erro: `${g.name}: quantidade inválida` };
      linhas.push({ o, qty: e.qty });
    }
    let gratis = g.gratis;
    for (const { o, qty } of [...linhas].sort((a, b) => b.o.priceCents - a.o.priceCents)) {
      const livres = Math.min(gratis, qty);
      gratis -= livres;
      const preco = o.priceCents * (qty - livres);
      unit += preco;
      extras.push({ group: g.name, name: o.name, qty, priceCents: preco });
    }
  }
  // ordem do cardápio, não do preço
  const ordem = new Map(item.groups.flatMap((g, gi) => g.options.map((o, k) => [`${g.name}|${o.name}`, gi * 1000 + k] as const)));
  extras.sort((a, b) => (ordem.get(`${a.group}|${a.name}`) ?? 0) - (ordem.get(`${b.group}|${b.name}`) ?? 0));
  return { ok: true, unitCents: unit, variant, extras };
}

/** "Poke G · Proteína: Salmão, 2× Frango · Adicionais: Cream cheese" */
export function descreverEscolhas(variant: string | undefined, extras: ExtraLinha[] | undefined) {
  const partes: string[] = [];
  if (variant) partes.push(variant);
  const porGrupo = new Map<string, string[]>();
  for (const e of extras ?? []) porGrupo.set(e.group, [...(porGrupo.get(e.group) ?? []), `${e.qty > 1 ? `${e.qty}× ` : ""}${e.name}`]);
  for (const [g, ns] of porGrupo) partes.push(`${g}: ${ns.join(", ")}`);
  return partes.join(" · ");
}

/** Lê o JSON do banco sem confiar no formato. */
export function lerOpcoes(raw: unknown): OpcoesPrato & { rodizio: NoRodizio } {
  if (!raw || typeof raw !== "object") return { ...SEM_OPCOES, rodizio: "nao" };
  const r = raw as Partial<OpcoesPrato>;
  return {
    variantLabel: typeof r.variantLabel === "string" ? r.variantLabel : "",
    variants: Array.isArray(r.variants) ? r.variants : [],
    groups: Array.isArray(r.groups) ? r.groups.map((g) => ({ ...g, gratis: g.gratis ?? 0, repetir: !!g.repetir, porVariacao: g.porVariacao ?? {} })) : [],
    rodizio: lerNoRodizio(r.rodizio),
  };
}
