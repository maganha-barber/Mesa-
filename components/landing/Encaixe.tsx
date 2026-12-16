"use client";
import { useLayoutEffect, useRef } from "react";

/**
 * Desenha o filho na largura fixa `base` e encolhe com transform pra caber no espaço.
 * (O `zoom` do CSS fazia o Safari do iPhone reservar a largura cheia e empurrar o texto pra fora da tela.)
 */
export function Encaixe({ base, children, className = "" }: { base: number; children: React.ReactNode; className?: string }) {
  const fora = useRef<HTMLDivElement>(null);
  const dentro = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const f = fora.current, d = dentro.current;
    if (!f || !d) return;
    const ajustar = () => {
      const s = Math.min(1, f.clientWidth / base);
      d.style.transform = `scale(${s})`;
      f.style.height = `${d.offsetHeight * s}px`;
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(f);
    ro.observe(d);
    return () => ro.disconnect();
  }, [base]);
  return (
    <div ref={fora} className={`relative min-w-0 ${className}`}>
      <div ref={dentro} style={{ width: base }} className="absolute left-0 top-0 origin-top-left">{children}</div>
    </div>
  );
}
