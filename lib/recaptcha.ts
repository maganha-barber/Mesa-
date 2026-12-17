"use client";
// reCAPTCHA v2, a caixinha "Não sou um robô". O script do Google só carrega nas telas que mostram a caixa,
// nunca no tablet da mesa. Sem NEXT_PUBLIC_RECAPTCHA_SITE_KEY fica desligado.

export const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";

export type Grecaptcha = {
  render: (el: HTMLElement, o: { sitekey: string; theme?: "light" | "dark"; callback: (t: string) => void; "expired-callback": () => void; "error-callback": () => void }) => number;
  reset: (id?: number) => void;
};

let carregando: Promise<Grecaptcha | null> | null = null;

/** Carrega o script uma vez só e entrega o grecaptcha pronto. */
export function carregarRecaptcha(): Promise<Grecaptcha | null> {
  if (!RECAPTCHA_SITE_KEY || typeof window === "undefined") return Promise.resolve(null);
  const w = window as unknown as { grecaptcha?: Grecaptcha; __mesaiRecaptcha?: () => void };
  if (w.grecaptcha?.render) return Promise.resolve(w.grecaptcha);
  carregando ??= new Promise((resolve) => {
    w.__mesaiRecaptcha = () => resolve(w.grecaptcha ?? null);
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.google.com/recaptcha/api.js?render=explicit&hl=pt-BR&onload=__mesaiRecaptcha";
    s.onerror = () => { carregando = null; resolve(null); };
    document.head.appendChild(s);
  });
  return carregando;
}
