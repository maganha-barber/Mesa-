"use client";
/**
 * Tablet fixo na mesa: o garçom liga uma vez (com a senha) e o cardápio fica em tela cheia.
 * O navegador só deixa entrar em tela cheia com um toque, então qualquer toque na tela volta pra ela
 * se o cliente tiver saído. Travar de vez (não sair do app) é coisa do sistema: Acesso Guiado no iPad,
 * Fixar app no Android. O painel explica.
 */
import { useEffect, useState } from "react";

const CHAVE = "mesai:tablet-fixo";
type ComTelaCheia = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type DocTelaCheia = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };

export const podeTelaCheia = () =>
  typeof document !== "undefined" && !!(document.documentElement.requestFullscreen || (document.documentElement as ComTelaCheia).webkitRequestFullscreen);
const emTelaCheia = () => !!(document.fullscreenElement || (document as DocTelaCheia).webkitFullscreenElement);
/** Aberto pela tela de início (instalado): já está sem a barra do navegador. */
const instalado = () =>
  typeof window !== "undefined" && (matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export async function entrarTelaCheia() {
  if (emTelaCheia() || instalado()) return;
  const el = document.documentElement as ComTelaCheia;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else await el.webkitRequestFullscreen?.();
  } catch { /* sem gesto ou sem suporte: tenta no próximo toque */ }
}
async function sairTelaCheia() {
  const d = document as DocTelaCheia;
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await d.webkitExitFullscreen?.(); } catch { /* nada */ }
}

export function useTabletFixo() {
  const [fixo, setFixo] = useState(false);
  useEffect(() => {
    const on = localStorage.getItem(CHAVE) === "1";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o aparelho depois de montar (no servidor não existe localStorage)
    setFixo(on);
  }, []);
  useEffect(() => {
    if (!fixo) return;
    const volta = () => { void entrarTelaCheia(); };
    const semMenu = (e: Event) => e.preventDefault(); // segurar o dedo não abre "abrir em nova aba", "copiar link"…
    window.addEventListener("pointerup", volta, true);
    window.addEventListener("contextmenu", semMenu);
    return () => { window.removeEventListener("pointerup", volta, true); window.removeEventListener("contextmenu", semMenu); };
  }, [fixo]);
  return {
    fixo,
    instalado: instalado(),
    async ligar() { localStorage.setItem(CHAVE, "1"); setFixo(true); await entrarTelaCheia(); },
    async desligar() { localStorage.removeItem(CHAVE); setFixo(false); await sairTelaCheia(); },
  };
}
