"use client";
import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Rolagem suave com inércia (Lenis), a mesma da BB Agency: a roda do mouse não pula, a página desliza.
 * No celular o toque continua nativo. Sem animação se o sistema pedir menos movimento.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.08,
      anchors: { offset: -72 },
      prevent: (node) => !!node.closest?.('[role="dialog"], [data-lenis-prevent]'),
    });
    return () => lenis.destroy();
  }, []);
  return null;
}
