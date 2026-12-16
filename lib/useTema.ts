import { useEffect } from "react";
import { variaveis, type Tema } from "./tema";

/**
 * Pinta a página com as cores da casa enquanto ela está aberta.
 * Vai no <html> porque as folhas (carrinho, conta, prato) abrem fora da página, direto no <body>.
 * Ao sair (ou quando o Next esconde a página), as cores do Mesaí voltam.
 */
export function useTemaDaCasa(tema: Tema | null | undefined) {
  const chave = tema ? `${tema.principal}${tema.destaque}` : "";
  useEffect(() => {
    if (!chave) return;
    const raiz = document.documentElement.style;
    const vars = variaveis({ principal: chave.slice(0, 7), destaque: chave.slice(7) });
    for (const [k, v] of Object.entries(vars)) raiz.setProperty(k, v);
    const cor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const corAntes = cor?.content;
    if (cor) cor.content = vars["--color-loucca"];
    return () => {
      for (const k of Object.keys(vars)) raiz.removeProperty(k);
      if (cor && corAntes) cor.content = corAntes;
    };
  }, [chave]);
}
