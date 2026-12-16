"use client";
import { Check } from "lucide-react";
import { Acento } from "@/components/Marca";
import { DESCONTO_ANUAL_PCT, PLANOS, precoPlano, reais, type Periodo, type PlanoId } from "@/lib/planos";

/** Mensal ou anual: o anual mostra o desconto. */
export function EscolhaPeriodo({ periodo, onChange, escuro = false }: { periodo: Periodo; onChange: (p: Periodo) => void; escuro?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Período" className={`inline-flex rounded-[14px] p-1 ${escuro ? "bg-jabuticaba-2" : "bg-loucca-2"}`}>
      {(["mensal", "anual"] as const).map((p) => {
        const on = periodo === p;
        return (
          <button key={p} type="button" role="radio" aria-checked={on} onClick={() => onChange(p)}
            className={`flex items-center gap-2 rounded-[10px] px-4 py-2.5 font-display text-base font-bold transition active:scale-95 ${on ? (escuro ? "bg-white text-jabuticaba" : "bg-jabuticaba text-white") : escuro ? "text-white/85 hover:text-white" : "text-jabuticaba hover:bg-loucca-3"}`}>
            {p === "mensal" ? "Mensal" : "Anual"}
            {p === "anual" && <span className="rounded-[6px] bg-manga px-1.5 py-0.5 text-xs text-jabuticaba">−{DESCONTO_ANUAL_PCT}%</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Os dois planos como cartões escolhíveis. */
export function EscolhaPlano({ plano, periodo, onChange, escuro = false }: {
  plano: PlanoId; periodo: Periodo; onChange: (p: PlanoId) => void; escuro?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label="Plano" className="grid gap-3 sm:grid-cols-2">
      {(Object.keys(PLANOS) as PlanoId[]).map((id) => {
        const p = PLANOS[id];
        const preco = precoPlano(id, periodo);
        const on = plano === id;
        return (
          <button key={id} type="button" role="radio" aria-checked={on} onClick={() => onChange(id)}
            className={`relative flex flex-col rounded-[16px] p-4 text-left transition active:scale-[0.99] ${on ? "bg-manga text-jabuticaba ring-2 ring-manga" : escuro ? "bg-jabuticaba-2 text-white ring-2 ring-transparent hover:ring-white/30" : "bg-loucca text-jabuticaba ring-2 ring-loucca-3 hover:ring-jabuticaba/40"}`}>
            <span className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-display text-xl font-extrabold">
                {on && <Acento className="w-5 text-jabuticaba" />}{p.nome}
              </span>
              <span className={`grid size-6 place-items-center rounded-full ${on ? "bg-jabuticaba text-manga" : escuro ? "ring-2 ring-white/40" : "ring-2 ring-loucca-3"}`}>
                {on && <Check className="size-4" strokeWidth={3} />}
              </span>
            </span>
            <span className="mt-1 text-sm opacity-80">{p.resumo}</span>
            <span className="mt-3 flex items-baseline gap-1">
              <span className="preco text-3xl font-extrabold tracking-[-0.03em]">{reais(preco.porMesCents)}</span>
              <span className="text-sm">/mês</span>
            </span>
            <span className="mt-0.5 text-sm opacity-80">
              {periodo === "anual" ? `${reais(preco.cobradoCents)} por ano · economiza ${reais(preco.economiaCents)}` : "cobrado todo mês"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
