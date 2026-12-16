import "server-only";
import { CUPOM_SO_MENSAL, type Cupom, type Periodo } from "./planos";

/* Cupons da venda de porta em porta. Ficam só aqui: o navegador pergunta pra /api/cupom. */
const CUPONS: Cupom[] = [{ codigo: "MESAÍ100", descontoCents: 10000, meses: 3 }];

/** "mesai100", "Mesaí 100" e "MESAÍ100" valem igual. */
const chave = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "").toUpperCase();

export type ResultadoCupom = { ok: true; cupom: Cupom } | { ok: false; erro: string };
export function conferirCupom(codigo: string, periodo: Periodo): ResultadoCupom {
  if (!codigo.trim()) return { ok: false, erro: "Digite o cupom" };
  const cupom = CUPONS.find((c) => chave(c.codigo) === chave(codigo));
  if (!cupom) return { ok: false, erro: "Esse cupom não existe. Confira as letras e os números." };
  if (periodo !== "mensal") return { ok: false, erro: CUPOM_SO_MENSAL };
  return { ok: true, cupom };
}
