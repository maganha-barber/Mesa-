"use client";
import { useState } from "react";
import { RODIZIO_PADRAO, type Rodizio } from "@/lib/rodizio";

/** Taxa de serviço da casa: entra na conta que o cliente vê. */
export function TaxaServico({ atual, onSalvar }: { atual: number; onSalvar: (v: string) => void }) {
  const [valor, setValor] = useState(String(atual).replace(".", ","));
  const mudou = Number(valor.replace(",", ".")) !== atual;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSalvar(valor); }}
      className="flex flex-wrap items-center gap-4 rounded-[20px] bg-white p-5">
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Taxa de serviço</h2>
        <p className="text-base text-tinta-2">Aparece separada na conta do cliente. Coloque 0 se a casa não cobra.</p>
      </div>
      <label className="flex items-center gap-2 rounded-[12px] bg-loucca px-4 py-2.5">
        <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value.replace(/[^0-9,.]/g, "").slice(0, 5))}
          aria-label="Taxa de serviço em porcentagem" className="preco w-16 bg-transparent text-right text-2xl font-bold outline-none" />
        <span className="preco text-2xl font-bold">%</span>
      </label>
      <button disabled={!mudou} className="rounded-[12px] bg-jabuticaba px-5 py-3 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95 disabled:opacity-40">
        Salvar
      </button>
    </form>
  );
}

/** Couvert artístico: valor por pessoa e o botão de ligar nas noites de música. */
export function Couvert({ cents, on, onSalvar }: { cents: number; on: boolean; onSalvar: (cents: number, on: boolean) => void }) {
  const [valor, setValor] = useState(cents ? (cents / 100).toFixed(2).replace(".", ",") : "");
  const novo = Math.round(Number(valor.replace(/\./g, "").replace(",", ".") || 0) * 100);
  const mudou = novo !== cents;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSalvar(novo, on && novo > 0); }} className="flex flex-wrap items-center gap-4 rounded-[20px] bg-white p-5">
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Couvert artístico</h2>
        <p className="text-base text-tinta-2">Por pessoa, só nas noites com música. O cliente vê na conta e diz quantos são na mesa.</p>
      </div>
      <label className="flex items-center gap-2 rounded-[12px] bg-loucca px-4 py-2.5">
        <span className="preco text-xl font-bold text-tinta-2">R$</span>
        <input inputMode="decimal" value={valor} placeholder="0,00" onChange={(e) => setValor(e.target.value.replace(/[^0-9,.]/g, "").slice(0, 7))}
          aria-label="Couvert por pessoa em reais" className="preco w-20 bg-transparent text-right text-2xl font-bold outline-none" />
      </label>
      {mudou ? (
        <button className="rounded-[12px] bg-jabuticaba px-5 py-3 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">Salvar</button>
      ) : (
        <button type="button" role="switch" aria-checked={on} disabled={!cents} onClick={() => onSalvar(cents, !on)}
          className={`flex items-center gap-2.5 rounded-[12px] px-4 py-3 font-display text-base font-bold transition active:scale-95 disabled:opacity-40 ${on ? "bg-manga text-jabuticaba" : "bg-loucca-2"}`}>
          <span className={`relative h-6 w-10 rounded-full transition ${on ? "bg-jabuticaba" : "bg-loucca-3"}`}>
            <span className={`absolute top-1 size-4 rounded-full bg-white transition-all ${on ? "left-5" : "left-1"}`} />
          </span>
          {on ? "Cobrando hoje" : "Desligado"}
        </button>
      )}
    </form>
  );
}

/** Rodízio da casa: preço por pessoa, o que aparece pro cliente e limite por rodada. */
export function RodizioCard({ rodizio, incluidos, onSalvar }: { rodizio: Rodizio | null; incluidos: number; onSalvar: (r: Rodizio) => Promise<boolean> | void }) {
  const r = rodizio ?? RODIZIO_PADRAO;
  const [preco, setPreco] = useState(r.precoCents ? (r.precoCents / 100).toFixed(2).replace(".", ",") : "");
  const [nome, setNome] = useState(r.nome);
  const [detalhe, setDetalhe] = useState(r.detalhe);
  const [limite, setLimite] = useState(r.limite);
  const precoCents = Math.round(Number(preco.replace(/\./g, "").replace(",", ".") || 0) * 100);
  const novo: Rodizio = { on: r.on && precoCents > 0, precoCents, nome: nome.trim() || "Rodízio", detalhe: detalhe.trim(), limite };
  const mudou = JSON.stringify(novo) !== JSON.stringify({ ...r, on: r.on && r.precoCents > 0 });
  const campo = "mt-1.5 w-full rounded-[12px] bg-loucca px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-jabuticaba";
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSalvar(novo); }} className="mb-6 rounded-[20px] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Rodízio</h2>
          <p className="text-base text-tinta-2">
            A mesa escolhe entre rodízio e à la carte logo na boas-vindas (dá pra misturar na mesma mesa). Em cada prato, diga em qual cardápio ele aparece: só à la carte, nos dois ou só no rodízio. Os pedidos chegam na cozinha marcados.
            {" "}{incluidos ? `${incluidos} prato${incluidos > 1 ? "s" : ""} no rodízio hoje.` : "Nenhum prato marcado ainda: marque em cada prato, no Cardápio."}
          </p>
        </div>
        <button type="button" role="switch" aria-checked={r.on} disabled={!r.precoCents || mudou} onClick={() => onSalvar({ ...r, on: !r.on })}
          title={mudou ? "Salve antes de ligar" : !r.precoCents ? "Coloque o preço por pessoa" : undefined}
          className={`flex shrink-0 items-center gap-2.5 rounded-[12px] px-4 py-3 font-display text-base font-bold transition active:scale-95 disabled:opacity-40 ${r.on ? "bg-manga text-jabuticaba" : "bg-loucca-2"}`}>
          <span className={`relative h-6 w-10 rounded-full transition ${r.on ? "bg-jabuticaba" : "bg-loucca-3"}`}>
            <span className={`absolute top-1 size-4 rounded-full bg-white transition-all ${r.on ? "left-5" : "left-1"}`} />
          </span>
          {r.on ? "Rodízio ligado" : "Desligado"}
        </button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_180px_180px]">
        <label className="block font-display text-base font-bold">Nome que o cliente vê
          <input value={nome} maxLength={40} onChange={(e) => setNome(e.target.value)} placeholder="Rodízio" className={`${campo} font-sans font-normal`} />
        </label>
        <label className="block font-display text-base font-bold">Preço por pessoa
          <span className="mt-1.5 flex items-center rounded-[12px] bg-loucca px-4 focus-within:ring-2 focus-within:ring-jabuticaba">
            <span className="preco text-lg text-tinta-2">R$</span>
            <input inputMode="decimal" value={preco} placeholder="0,00" onChange={(e) => setPreco(e.target.value.replace(/[^0-9,.]/g, "").slice(0, 8))}
              className="preco w-full bg-transparent px-2 py-3 text-lg font-bold outline-none" />
          </span>
        </label>
        <label className="block font-display text-base font-bold">Itens por rodada
          <select value={limite} onChange={(e) => setLimite(Number(e.target.value))} className={`${campo} font-sans font-normal`}>
            <option value={0}>Sem limite</option>
            {[4, 6, 8, 10, 12, 15, 20].map((n) => <option key={n} value={n}>Até {n}</option>)}
          </select>
        </label>
        <label className="block font-display text-base font-bold sm:col-span-2 lg:col-span-3">O que vem no rodízio <span className="font-sans text-sm font-normal text-tinta-2">(aparece no convite)</span>
          <input value={detalhe} maxLength={200} onChange={(e) => setDetalhe(e.target.value)} placeholder="Ex.: sushis, sashimis, temakis, pratos quentes e sobremesa" className={`${campo} font-sans font-normal`} />
        </label>
      </div>
      {mudou && (
        <button className="mt-4 rounded-[12px] bg-jabuticaba px-5 py-3 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">Salvar rodízio</button>
      )}
    </form>
  );
}
