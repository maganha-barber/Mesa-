"use client";
import { useState } from "react";
import { DIAS_TESTE } from "@/lib/assinatura";
import { EscolhaPeriodo } from "@/components/Planos";
import { DESCONTO_ANUAL_PCT, PLANOS, precoPlano, reais, type Periodo } from "@/lib/planos";
import { Botao } from "./Botao";
import { Grao, Manchas } from "./Decor";

/** Os dois planos em dois campos de cor, com a troca mensal/anual. O botão já leva o plano pro cadastro. */
export function Precos() {
  const [periodo, setPeriodo] = useState<Periodo>("mensal");
  const link = (plano: string) => `/entrar?modo=criar&plano=${plano}&periodo=${periodo}`;
  const campos = [
    { id: "mesa" as const, fundo: "bg-manga text-jabuticaba", botao: "escuro" as const, manchas: false },
    { id: "salao" as const, fundo: "bg-[#2c0d24] text-white", botao: "manga" as const, manchas: true },
  ];
  return (
    <section id="preco" className="scroll-mt-16">
      <div className="relative isolate flex flex-wrap items-center justify-between gap-4 overflow-hidden bg-jabuticaba px-5 py-8 md:px-14">
        <Grao suave />
        <p className="relative font-display text-[clamp(1.8rem,3.4vw,2.8rem)] font-extrabold leading-none tracking-[-0.03em]">
          {DIAS_TESTE} dias grátis. Depois, preço fixo e sem taxa por pedido.
        </p>
        <div className="relative flex items-center gap-3">
          {periodo === "anual" && <span className="hidden text-base text-white/85 sm:inline">2 meses de graça no ano</span>}
          <EscolhaPeriodo escuro periodo={periodo} onChange={setPeriodo} />
        </div>
      </div>
      <div className="grid md:grid-cols-2">
        {campos.map((c) => {
          const p = PLANOS[c.id];
          const preco = precoPlano(c.id, periodo);
          return (
            <div key={c.id} className={`relative isolate flex min-h-[70svh] flex-col overflow-hidden p-8 md:p-14 ${c.fundo}`}>
              {c.manchas && <Manchas variante="direita" />}
              <Grao suave />
              <h2 className="relative font-display text-[clamp(2.6rem,5vw,4.5rem)] font-extrabold leading-none tracking-[-0.03em]">{p.nome}</h2>
              <p className="relative mt-2 font-display text-xl font-bold">{p.resumo}</p>
              <ul className="relative mt-6 space-y-2 text-lg md:text-xl">
                {p.itens.map((t) => <li key={t} className="flex gap-3"><span aria-hidden className="mt-2.5 size-2 shrink-0 bg-current" />{t}</li>)}
              </ul>
              <div className="relative mt-auto flex flex-wrap items-end justify-between gap-6 pt-12">
                <div>
                  <p className="preco text-[clamp(3.4rem,6.5vw,6.5rem)] font-extrabold leading-none tracking-[-0.04em]">
                    {reais(preco.porMesCents)}<span className="ml-2 font-sans text-xl font-semibold tracking-normal">por mês</span>
                  </p>
                  <p className="mt-2 text-base opacity-85">
                    {periodo === "anual"
                      ? `${reais(preco.cobradoCents)} no ano · economia de ${reais(preco.economiaCents)} (−${DESCONTO_ANUAL_PCT}%)`
                      : `Ou ${reais(precoPlano(c.id, "anual").porMesCents)}/mês no plano anual`}
                  </p>
                </div>
                <Botao href={link(c.id)} cor={c.botao}>{`Começar no ${p.nome}`}</Botao>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
