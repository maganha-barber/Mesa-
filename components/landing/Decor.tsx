// Elementos da identidade, vindos da BB Agency e passados pro Mesaí:
// granulado, manchas de cor que andam, retícula de acentos e cruzes nos cantos.

export function Grao({ suave = false }: { suave?: boolean }) {
  return <div aria-hidden className={`grain ${suave ? "grain-soft" : ""}`} />;
}

export function Manchas({ variante = "abertura" }: { variante?: "abertura" | "esquerda" | "direita" | "baixo" }) {
  const v = {
    abertura: [
      ["mancha-manga deriva-a", { width: "60vw", height: "60vw", right: "-16vw", top: "-28vw" }],
      ["mancha-goiabada deriva-b", { width: "56vw", height: "56vw", right: "-12vw", bottom: "-34vw" }],
      ["mancha-goiabada deriva-a", { width: "26vw", height: "26vw", left: "10vw", top: "-14vw", opacity: 0.5 }],
    ],
    esquerda: [
      ["mancha-goiabada deriva-b", { width: "48vw", height: "48vw", left: "-20vw", top: "8%" }],
      ["mancha-manga deriva-a", { width: "34vw", height: "34vw", left: "-12vw", bottom: "-18vw" }],
    ],
    direita: [
      ["mancha-manga deriva-b", { width: "40vw", height: "40vw", right: "-16vw", top: "-10vw" }],
      ["mancha-goiabada deriva-a", { width: "46vw", height: "46vw", right: "-20vw", bottom: "-20vw" }],
    ],
    baixo: [
      ["mancha-goiabada deriva-a", { width: "60vw", height: "40vw", left: "-10vw", bottom: "-26vw" }],
      ["mancha-manga deriva-b", { width: "40vw", height: "30vw", right: "-8vw", bottom: "-22vw" }],
    ],
  }[variante] as [string, React.CSSProperties][];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {v.map(([c, st], i) => <div key={i} className={`mancha ${c}`} style={st} />)}
    </div>
  );
}

/** Retícula de mini acentos recortada no formato do acento grande. */
export function AcentoReticula({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`reticula reticula-acento pointer-events-none absolute ${className}`} />;
}

function Cruz({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-5 w-5 text-white/70 ${className}`} aria-hidden>
      <path d="M12 2v20M2 12h20" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function Cruzes() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] hidden sm:block">
      <Cruz className="absolute left-8 top-8 lg:left-14 lg:top-14" />
      <Cruz className="absolute right-8 top-8 lg:right-14 lg:top-14" />
      <Cruz className="absolute bottom-8 left-8 lg:bottom-14 lg:left-14" />
      <Cruz className="absolute bottom-8 right-8 lg:bottom-14 lg:right-14" />
    </div>
  );
}

// Blocos em escada, como nos cantos das fotos da BB: 1 = quadrado cheio.
const BLOCOS: Record<string, string[]> = {
  escada: ["00011", "00110", "01100", "11000"],
  degrau: ["0011", "0110", "1100", "1000"],
  quebra: ["0110", "1100", "0001"],
  ponta: ["011", "110", "100"],
};

/** Blocos de pixel grandes que mordem o canto de uma foto (a foto fica de canto reto). */
export function Pixels({ variante = "escada", tam = 28, cor = "bg-manga", className = "", espelhar = false }: {
  variante?: keyof typeof BLOCOS; tam?: number; cor?: string; className?: string; espelhar?: boolean;
}) {
  const rows = BLOCOS[variante];
  return (
    <div aria-hidden className={`pointer-events-none grid ${espelhar ? "-scale-x-100" : ""} ${className}`}
      style={{ gridTemplateColumns: `repeat(${rows[0].length}, ${tam}px)`, gridAutoRows: `${tam}px` }}>
      {rows.flatMap((r, y) => r.split("").map((ch, x) => <span key={`${x}-${y}`} className={ch === "1" ? cor : ""} />))}
    </div>
  );
}
