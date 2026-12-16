/** O acento do "í": um paralelogramo inclinado de cantos arredondados. É o sinal da marca. */
export function Acento({ className = "", title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 120 56" className={className} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title && <title>{title}</title>}
      <path
        d="M44 6 H106 Q116 6 110 14 L82 48 Q78 52 70 52 H14 Q4 52 10 44 L36 10 Q39 6 44 6 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Logo "Mesaí": Gabarito pesada, com o acento no lugar do pingo do i. */
export function Logo({ className = "", acento = "text-manga" }: { className?: string; acento?: string }) {
  return (
    <span className={`relative inline-block font-display font-extrabold leading-none tracking-[-0.03em] ${className}`} aria-label="Mesaí">
      <span aria-hidden>Mesa</span>
      <span aria-hidden className="relative">
        ı
        <Acento className={`absolute top-[0.06em] left-[0.02em] w-[0.58em] ${acento}`} />
      </span>
    </span>
  );
}

/** Ícone quadrado (app/favicon): o "í" sozinho. */
export function Simbolo({ className = "" }: { className?: string }) {
  return (
    <span className={`relative inline-flex items-center justify-center rounded-[22%] bg-jabuticaba ${className}`} aria-hidden>
      <span className="absolute bottom-[18%] left-[38%] h-[42%] w-[22%] rounded-[18%] bg-white" />
      <Acento className="absolute left-[36%] top-[13%] w-[46%] text-manga" />
    </span>
  );
}
