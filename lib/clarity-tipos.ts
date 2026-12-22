export interface Fatia { nome: string; n: number }
/** em quantas visitas a pessoa travou, e quanto isso é do total */
export interface Trava { pct: number | null; visitas: number | null }
export interface NumerosClarity {
  em: string;
  visitas: number | null; robos: number | null; pessoas: number | null; paginasPorVisita: number | null; rolagemPct: number | null; tempoAtivoSeg: number | null;
  travas: Record<"raiva" | "mortos" | "voltou" | "rolou" | "erro", Trava>;
  aparelhos: Fatia[]; sistemas: Fatia[]; navegadores: Fatia[]; origens: Fatia[]; campanhas: Fatia[]; paginas: Fatia[]; paises: Fatia[];
}
export interface ResumoClarity { id: string; temToken: boolean; numeros: NumerosClarity | null; aviso: string | null }
