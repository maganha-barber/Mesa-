"use client";
import { useCallback, useSyncExternalStore } from "react";

const ouvir = (f: () => void) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); };
export const dentroDeOutraPagina = () => window.self !== window.top;

/** A seção aberta fica no endereço (#mesas): recarregar e o botão voltar funcionam. A primeira chave é a padrão. */
export function useSecao<K extends string>(chaves: readonly K[]): [K, (k: K) => void] {
  const hash = useSyncExternalStore(ouvir, () => window.location.hash.slice(1), () => "");
  const ir = useCallback((k: K) => {
    // no exemplo dentro do site, trocar de seção não pode encher o "voltar" do visitante
    if (dentroDeOutraPagina()) window.location.replace(`#${k}`);
    else window.location.hash = k;
  }, []);
  return [chaves.find((k) => k === hash) ?? chaves[0], ir];
}
