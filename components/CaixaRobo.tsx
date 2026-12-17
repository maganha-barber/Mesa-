"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { carregarRecaptcha, RECAPTCHA_SITE_KEY, type Grecaptcha } from "@/lib/recaptcha";

export interface CaixaRoboRef { limpar: () => void }

/**
 * A caixinha "Não sou um robô" (reCAPTCHA v2). Avisa o token por onToken ("" quando expira).
 * Sem a chave configurada, não aparece nada.
 */
export const CaixaRobo = forwardRef<CaixaRoboRef, { onToken: (t: string) => void; tema?: "light" | "dark"; className?: string }>(
  function CaixaRobo({ onToken, tema = "dark", className = "" }, ref) {
    const lugar = useRef<HTMLDivElement>(null);
    const g = useRef<{ api: Grecaptcha; id: number } | null>(null);
    const avisar = useRef(onToken);
    const [falhou, setFalhou] = useState(false);
    useEffect(() => { avisar.current = onToken; }, [onToken]);

    useImperativeHandle(ref, () => ({
      limpar: () => { if (g.current) g.current.api.reset(g.current.id); avisar.current(""); },
    }), []);

    useEffect(() => {
      let vivo = true;
      carregarRecaptcha().then((api) => {
        if (!vivo || !lugar.current) return;
        if (!api) { setFalhou(true); return; }
        if (g.current) return;
        const id = api.render(lugar.current, {
          sitekey: RECAPTCHA_SITE_KEY, theme: tema,
          callback: (t) => avisar.current(t),
          "expired-callback": () => avisar.current(""),
          "error-callback": () => avisar.current(""),
        });
        g.current = { api, id };
      });
      return () => { vivo = false; };
    }, [tema]);

    if (!RECAPTCHA_SITE_KEY) return null;
    return (
      <div className={className}>
        <div ref={lugar} className="min-h-[78px]" />
        {falhou && <p className="mt-2 text-sm">Não carregou a confirmação de robô. Confira a internet e recarregue a página.</p>}
      </div>
    );
  },
);
