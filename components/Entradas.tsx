"use client";
import { useEffect } from "react";

/** Liga a entrada (sobe + aparece) dos elementos com data-entra quando entram na tela. */
export function Entradas() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-entra]"));
    if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("entrou")); return; }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add("entrou"); io.unobserve(e.target); }
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return null;
}
