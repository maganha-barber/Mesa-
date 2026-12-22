"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { contar, lerOrigem } from "@/lib/medicao";

/*
 * Aviso de cookies (LGPD) + Microsoft Clarity (gravação das visitas e mapa de calor) + contagem do funil.
 * O Clarity só carrega com o aceite e só nas páginas de divulgação: nunca no cardápio da mesa, no painel,
 * na conta ou no admin, onde aparecem pedidos, observações de saúde e dados de cobrança.
 * Sem NEXT_PUBLIC_CLARITY_ID na Vercel, nem o aviso aparece.
 */
const CLARITY = process.env.NEXT_PUBLIC_CLARITY_ID?.trim() ?? "";
const LIGADO = /^[a-z0-9]{6,20}$/i.test(CLARITY);
const CHAVE = "mesai:cookies"; // "sim" | "nao"
const REABRIR = "mesai:abrir-cookies";
const PUBLICAS = ["/", "/entrar", "/termos", "/privacidade", "/creditos"];

type Clarity = ((...a: unknown[]) => void) & { q?: unknown[][] };
const janela = () => window as unknown as { clarity?: Clarity };
const carregado = () => !!document.getElementById("clarity-tag");

function carregarClarity() {
  if (!LIGADO || carregado()) return;
  const w = janela();
  const fila: Clarity = (...a: unknown[]) => void (fila.q ??= []).push(a);
  w.clarity ??= fila;
  const s = document.createElement("script");
  s.id = "clarity-tag";
  s.async = true;
  s.src = `https://www.clarity.ms/tag/${CLARITY}`;
  document.head.appendChild(s);
  w.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
}

function ler() {
  try { return localStorage.getItem(CHAVE); } catch { return null; }
}

/** Link do rodapé: abre o aviso de novo pra mudar a escolha. */
export function PreferenciasCookies({ className = "" }: { className?: string }) {
  if (!LIGADO) return null;
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(REABRIR))}>Cookies</button>;
}

export function Cookies() {
  const caminho = usePathname();
  const publica = PUBLICAS.includes(caminho);
  const [aberto, setAberto] = useState(false);

  // funil: só a contagem do dia, sem identificar ninguém
  useEffect(() => {
    if (!publica) return;
    lerOrigem();
    contar("visita");
    if (caminho === "/entrar" && new URLSearchParams(location.search).get("modo") === "criar") contar("criar");
  }, [publica, caminho]);

  useEffect(() => {
    if (!LIGADO) return;
    // saiu das páginas de divulgação sem recarregar (ex.: entrou no painel): recarrega pra tirar o Clarity da página
    if (!publica) { if (carregado()) location.reload(); return; }
    const escolha = ler();
    if (escolha === "sim") carregarClarity();
    const t = escolha ? undefined : setTimeout(() => setAberto(true), 1200);
    const reabrir = () => setAberto(true);
    window.addEventListener(REABRIR, reabrir);
    return () => { clearTimeout(t); window.removeEventListener(REABRIR, reabrir); };
  }, [publica]);

  if (!LIGADO || !publica || !aberto) return null;

  function escolher(sim: boolean) {
    try { localStorage.setItem(CHAVE, sim ? "sim" : "nao"); } catch { /* sem localStorage: pergunta de novo na próxima */ }
    setAberto(false);
    contar(sim ? "cookies_sim" : "cookies_nao");
    if (sim) return carregarClarity();
    // tinha aceitado e mudou de ideia: apaga os cookies do Clarity e recarrega sem ele
    if (carregado()) { janela().clarity?.("consent", false); setTimeout(() => location.reload(), 300); }
  }

  const botao = "flex-1 rounded-[12px] border-2 border-jabuticaba px-5 py-3 font-display font-bold transition active:scale-[0.97] sm:flex-none";
  return (
    <section aria-label="Aviso de cookies" className="fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-3xl rounded-[20px] bg-white p-5 text-jabuticaba shadow-[0_24px_60px_-20px_rgba(20,5,16,0.7)] sm:flex sm:items-center sm:gap-6">
      <p className="text-base leading-snug">
        <b className="font-display text-lg">Podemos usar cookies?</b><br />
        Eles mostram onde o site ajuda e onde atrapalha. O site funciona igual se você recusar.{" "}
        <a href="/privacidade#aparelho" className="font-semibold underline underline-offset-4">Saiba mais</a>
      </p>
      <div className="mt-4 flex shrink-0 gap-2 sm:mt-0">
        <button type="button" onClick={() => escolher(false)} className={`${botao} hover:bg-loucca-2`}>Recusar</button>
        <button type="button" onClick={() => escolher(true)} className={`${botao} bg-jabuticaba text-white hover:bg-jabuticaba-2`}>Aceitar</button>
      </div>
    </section>
  );
}
