/**
 * Tela de espera do Mesaí: uma frigideira virando uma panqueca manga.
 * Só CSS (classes .frigideira em globals.css), então aparece na hora, antes de qualquer script.
 */
export function Carregando({ texto = "Abrindo…", className = "" }: { texto?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center gap-4 text-center ${className}`}>
      <span className="frigideira" aria-hidden>
        <span className="frigideira-panqueca" />
        <span className="frigideira-panela"><span className="frigideira-cabo" /></span>
        <span className="frigideira-sombra" />
      </span>
      <span className="font-display text-lg font-bold">{texto}</span>
    </div>
  );
}

/** Tempo mínimo da frigideira na tela: dá pra ver a panqueca virar inteira em vez de piscar. */
export const TEMPO_MINIMO_MS = 1500;
