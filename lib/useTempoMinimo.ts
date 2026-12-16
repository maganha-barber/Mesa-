"use client";
import { useEffect, useState } from "react";
import { TEMPO_MINIMO_MS } from "@/components/Carregando";

/** Fica false durante os primeiros `ms` depois de montar a tela. */
export function useTempoMinimo(ms = TEMPO_MINIMO_MS) {
  const [passou, setPassou] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setPassou(true), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return passou;
}
