"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Info } from "lucide-react";

type Pedido = { titulo: string; texto?: string; ok: string; cancelar?: string; perigo?: boolean; resolver: (v: boolean) => void };

/**
 * Popup do Mesaí no lugar de confirm()/alert() do navegador.
 *   const popup = usePopup();
 *   if (!(await popup.confirmar("Liberar 1 mês?", { ok: "Liberar" }))) return;
 *   popup.avisar("Deu erro", mensagem);
 *   ...e renderize {popup.elemento} uma vez na tela.
 */
export function usePopup() {
  const [pedido, setPedido] = useState<Pedido | null>(null);

  const confirmar = useCallback((titulo: string, o: { texto?: string; ok?: string; cancelar?: string; perigo?: boolean } = {}) =>
    new Promise<boolean>((resolver) => setPedido({ titulo, texto: o.texto, ok: o.ok ?? "Confirmar", cancelar: o.cancelar ?? "Cancelar", perigo: o.perigo, resolver })), []);

  const avisar = useCallback((titulo: string, texto?: string) =>
    new Promise<void>((r) => setPedido({ titulo, texto, ok: "Entendi", resolver: () => r() })), []);

  const fechar = (v: boolean) => { pedido?.resolver(v); setPedido(null); };
  const elemento = pedido ? <Janela p={pedido} fechar={fechar} /> : null;
  return { confirmar, avisar, elemento };
}

function Janela({ p, fechar }: { p: Pedido; fechar: (v: boolean) => void }) {
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    botao.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(false); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fechar]);
  const Icone = p.perigo ? AlertTriangle : Info;

  return createPortal(
    <div className="fixed inset-0 z-[100] grid place-items-center bg-jabuticaba/60 p-5" onClick={() => fechar(false)}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="popup-titulo" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[20px] bg-white p-6 text-tinta shadow-2xl">
        <div className={`mb-4 grid size-11 place-items-center rounded-[12px] ${p.perigo ? "bg-goiabada text-white" : "bg-manga text-jabuticaba"}`}>
          <Icone className="size-5" />
        </div>
        <h2 id="popup-titulo" className="font-display text-xl font-bold leading-tight">{p.titulo}</h2>
        {p.texto && <p className="mt-2 text-base leading-relaxed text-tinta-2">{p.texto}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          {p.cancelar && <button onClick={() => fechar(false)} className="rounded-[12px] px-4 py-2.5 font-semibold hover:bg-loucca active:scale-95">{p.cancelar}</button>}
          <button ref={botao} onClick={() => fechar(true)}
            className={`rounded-[12px] px-5 py-2.5 font-bold active:scale-95 ${p.perigo ? "bg-goiabada text-white" : "bg-manga text-jabuticaba"}`}>{p.ok}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
