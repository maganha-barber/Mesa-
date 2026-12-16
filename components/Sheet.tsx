"use client";
import { X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";

/** Gaveta que sobe de baixo no celular e vira janela no tablet/PC. */
export function Sheet({ open, onClose, title, children, cover, largo = false, rodape }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; cover?: React.ReactNode;
  /** janela larga (editor com prévia ao lado) */ largo?: boolean;
  /** barra fixa embaixo (o botão de salvar fica sempre à vista) */ rodape?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Fechar" className="absolute inset-0 bg-jabuticaba/60" onClick={onClose} />
      <div className={`animate-subir relative flex max-h-[92svh] w-full ${largo ? "max-w-5xl" : "max-w-xl"} flex-col overflow-hidden rounded-t-[24px] bg-loucca text-tinta shadow-2xl sm:rounded-[24px]`}>
        {cover}
        <div className="flex items-center justify-between gap-4 px-6 pb-2 pt-5">
          <h2 className="font-display text-[1.75rem] font-bold leading-tight tracking-[-0.02em]">{title}</h2>
          <button onClick={onClose} aria-label="Fechar" className="rounded-full bg-loucca-2 p-2 transition hover:bg-loucca-3 active:scale-90">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 pb-6 pt-3">{children}</div>
        {rodape && <div className="border-t-2 border-loucca-2 bg-loucca px-6 py-3">{rodape}</div>}
      </div>
    </div>,
    document.body,
  );
}
