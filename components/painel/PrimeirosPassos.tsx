"use client";
import { useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import type { PanelView } from "@/lib/types";

/** Casa nova: o que falta pra receber o primeiro pedido. Some sozinho quando tudo estiver feito. */
export function PrimeirosPassos({ data, slug, irPara }: { data: PanelView; slug: string; irPara: (k: "cardapio" | "visual" | "qr") => void }) {
  const chave = `mesai:passos:${slug}`;
  const [escondido, setEscondido] = useState(() => { try { return localStorage.getItem(chave) === "nao"; } catch { return false; } });
  const r = data.restaurant;
  const passos = [
    { feito: data.items.length > 0, nome: "Monte o cardápio", texto: "Pratos com foto e preço", ir: "cardapio" as const },
    { feito: !!r.coverPhoto || !!r.tema, nome: "Deixe com a sua cara", texto: "Foto de fundo e cores da casa", ir: "visual" as const },
    { feito: r.hasStaffPin, nome: "Crie a senha do tablet", texto: "E imprima os QR das mesas", ir: "qr" as const },
  ];
  const prontos = passos.filter((p) => p.feito).length;
  if (r.isDemo || escondido || prontos === passos.length) return null;
  return (
    <section className="mb-6 rounded-[20px] bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Pra receber o primeiro pedido</h2><p className="text-tinta-2">{prontos} de {passos.length} prontos</p></div>
        <button onClick={() => { try { localStorage.setItem(chave, "nao"); } catch { /* volta na próxima visita */ } setEscondido(true); }} aria-label="Esconder os primeiros passos" className="rounded-[10px] p-2 text-tinta-2 hover:bg-loucca-2"><X className="size-5" /></button>
      </div>
      <ul className="mt-4 grid gap-2.5 md:grid-cols-3">
        {passos.map((p) => (
          <li key={p.nome}>
            <button onClick={() => irPara(p.ir)} className={`flex h-full w-full items-center gap-3 rounded-[14px] p-3.5 text-left transition ${p.feito ? "bg-loucca text-tinta-2" : "bg-manga/40 hover:bg-manga/60"}`}>
              <span className={`grid size-9 shrink-0 place-items-center rounded-full ${p.feito ? "bg-[#d5efdf] text-[#14532d]" : "bg-white"}`}>{p.feito ? <Check className="size-5" strokeWidth={3} /> : <ArrowRight className="size-5" />}</span>
              <span className="min-w-0"><b className="block font-display text-lg leading-tight">{p.nome}</b><span className="text-sm">{p.feito ? "Pronto" : p.texto}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
