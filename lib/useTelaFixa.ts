"use client";
import { useEffect } from "react";

/**
 * Cardápio da mesa e painel da cozinha: a página só rola pra cima e pra baixo.
 * Tira o "estica" do navegador nas bordas (que mostrava o fundo branco) e o puxar-pra-recarregar.
 */
export function useTelaFixa() {
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("tela-fixa");
    return () => html.classList.remove("tela-fixa");
  }, []);
}
