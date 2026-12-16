"use client";
import { useEffect, useRef } from "react";

/** Enquanto passa pela tela, o conteúdo sobe devagar, gira de leve e cresce até o centro (só transform). */
export function ScrollFx({ children, className = "", forca = 1 }: { children: React.ReactNode; className?: string; forca?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    // no celular o tablet fica parado: mexer nele durante a rolagem é o que trava no iPhone
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2)));
      const a = Math.abs(p);
      el.style.transform = `translate3d(0, ${p * 70 * forca}px, 0) rotate(${p * -3 * forca}deg) scale(${1 - a * 0.1 * forca})`;
    };
    const onScroll = () => (raf ||= requestAnimationFrame(update));
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [forca]);
  return <div ref={ref} className={`will-change-transform ${className}`}>{children}</div>;
}
