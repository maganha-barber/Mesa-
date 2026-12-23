"use client";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { brl, dividirConta } from "@/lib/types";

/** Quanto dá pra cada um, em partes iguais. Começa em 1 (uma pessoa paga tudo) e só divide se a mesa quiser. Não muda nada no pedido. */
export function DividirConta({ totalCents }: { totalCents: number }) {
  const [n, setN] = useState(1);
  const partes = dividirConta(totalCents, n);
  const botao = "grid size-11 place-items-center rounded-[10px] transition hover:bg-loucca-3 active:scale-90 disabled:opacity-30";
  return (
    <section aria-label="Dividir a conta" className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[16px] bg-white p-4">
      <div>
        <p className="font-display text-lg font-bold">Dividir a conta</p>
        <p aria-live="polite" className="text-base text-tinta-2">
          {partes.map((p, i) => <span key={p.cents}>{i > 0 && " e "}{partes.length > 1 ? `${p.pessoas} ${p.pessoas === 1 ? "paga" : "pagam"} ` : n === 1 ? "Uma pessoa paga tudo: " : "Cada um paga "}<b className="preco text-xl text-tinta">{brl(p.cents)}</b></span>)}
        </p>
      </div>
      <span className="flex items-center rounded-[12px] bg-loucca-2 text-jabuticaba">
        <button type="button" aria-label="Dividir por menos gente" disabled={n <= 1} onClick={() => setN(n - 1)} className={botao}><Minus className="size-5" /></button>
        <span className="preco min-w-24 text-center font-bold">{n} {n === 1 ? "pessoa" : "pessoas"}</span>
        <button type="button" aria-label="Dividir por mais gente" disabled={n >= 30} onClick={() => setN(n + 1)} className={botao}><Plus className="size-5" /></button>
      </span>
    </section>
  );
}
