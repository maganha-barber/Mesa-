"use client";
import { useState } from "react";
import { Check, Ticket, X } from "lucide-react";
import { Acento } from "@/components/Marca";
import { api } from "@/lib/client";
import { CUPOM_SO_MENSAL, DESCONTO_ANUAL_PCT, PLANOS, precoComCupom, precoPlano, reais, type Cupom, type Periodo, type PlanoId } from "@/lib/planos";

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
export function EscolhaPlano({ plano, periodo, onChange, escuro = false, cupom = null, mesas = 0 }: {
  plano: PlanoId; periodo: Periodo; onChange: (p: PlanoId) => void; escuro?: boolean; cupom?: Cupom | null;
  /** Mesas da casa: plano com limite menor fica bloqueado. */
  mesas?: number;
}) {
  return (
    <div role="radiogroup" aria-label="Plano" className="grid gap-3 sm:grid-cols-2">
      {(Object.keys(PLANOS) as PlanoId[]).map((id) => {
        const p = PLANOS[id];
        const preco = precoPlano(id, periodo);
        const on = plano === id;
        const bloqueado = mesas > p.limiteMesas;
        return (
          <button key={id} type="button" role="radio" aria-checked={on} disabled={bloqueado} onClick={() => onChange(id)}
            title={bloqueado ? `O ${p.nome} vai até ${p.limiteMesas} mesas` : undefined}
            className={`relative flex flex-col rounded-[16px] p-4 text-left transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 ${on ? "bg-manga text-jabuticaba ring-2 ring-manga" : escuro ? "bg-jabuticaba-2 text-white ring-2 ring-transparent hover:ring-white/30" : "bg-loucca text-jabuticaba ring-2 ring-loucca-3 hover:ring-jabuticaba/40"}`}>
            <span className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-display text-xl font-extrabold">
                {on && <Acento className="w-5 text-jabuticaba" />}{p.nome}
              </span>
              <span className={`grid size-6 place-items-center rounded-full ${on ? "bg-jabuticaba text-manga" : escuro ? "ring-2 ring-white/40" : "ring-2 ring-loucca-3"}`}>
                {on && <Check className="size-4" strokeWidth={3} />}
              </span>
            </span>
            <span className="mt-1 text-sm opacity-80">{p.resumo}</span>
            {bloqueado && <span className="mt-2 rounded-[8px] bg-goiabada px-2 py-1 text-sm font-semibold text-white">Não dá pra {mesas} mesas (vai até {p.limiteMesas})</span>}
            {cupom && periodo === "mensal" ? (() => {
              const c = precoComCupom(id, cupom);
              return (
                <>
                  <span className="mt-3 flex flex-wrap items-baseline gap-x-2">
                    <span className="preco text-3xl font-extrabold tracking-[-0.03em]">{reais(c.comCupomCents)}</span>
                    <span className="text-sm">/mês</span>
                    <span className="preco text-base line-through opacity-60">{reais(c.normalCents)}</span>
                  </span>
                  <span className="mt-0.5 text-sm opacity-80">nos {c.meses} primeiros meses, depois {reais(c.normalCents)}</span>
                </>
              );
            })() : (
              <>
                <span className="mt-3 flex items-baseline gap-1">
                  <span className="preco text-3xl font-extrabold tracking-[-0.03em]">{reais(preco.porMesCents)}</span>
                  <span className="text-sm">/mês</span>
                </span>
                <span className="mt-0.5 text-sm opacity-80">
                  {periodo === "anual" ? `${reais(preco.cobradoCents)} por ano · economiza ${reais(preco.economiaCents)}` : "cobrado todo mês"}
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** "Tem cupom?" → campo → aplicado. Quem confere é o servidor (/api/cupom); a página guarda o resultado. */
export function CampoCupom({ cupom, periodo, onChange, escuro = false }: {
  cupom: Cupom | null; periodo: Periodo; onChange: (c: Cupom | null) => void; escuro?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [txt, setTxt] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [conferindo, setConferindo] = useState(false);

  if (cupom && periodo === "mensal") {
    return (
      <div className={`flex items-center gap-3 rounded-[14px] px-4 py-3 ${escuro ? "bg-jabuticaba-2 text-white" : "bg-[#fff3d6] text-jabuticaba"}`}>
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-manga text-jabuticaba"><Ticket className="size-5" /></span>
        <span className="min-w-0 flex-1 text-base leading-snug">
          <b className="font-display">{cupom.codigo}</b> aplicado: {reais(cupom.descontoCents)} a menos por mês nos {cupom.meses} primeiros meses.
        </span>
        <button type="button" aria-label="Tirar o cupom" onClick={() => onChange(null)} className="rounded-[8px] p-1.5 opacity-70 transition hover:opacity-100"><X className="size-4" /></button>
      </div>
    );
  }
  if (cupom) {
    // tinha cupom, mas trocou pro anual
    return (
      <div className={`flex items-center gap-3 rounded-[14px] px-4 py-3 text-base ${escuro ? "bg-jabuticaba-2 text-white" : "bg-loucca-2"}`}>
        <Ticket className="size-5 shrink-0" />
        <span className="flex-1">{CUPOM_SO_MENSAL}. Volte pro mensal pra usar o {cupom.codigo}.</span>
        <button type="button" onClick={() => onChange(null)} className="font-semibold underline underline-offset-4">Tirar</button>
      </div>
    );
  }
  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)}
        className={`flex items-center gap-2 text-base font-semibold underline-offset-4 hover:underline ${escuro ? "text-white/85" : "text-jabuticaba"}`}>
        <Ticket className="size-5" /> Tenho um cupom
      </button>
    );
  }
  async function aplicar() {
    if (!txt.trim()) return setErro("Digite o cupom");
    if (periodo !== "mensal") return setErro(CUPOM_SO_MENSAL);
    setConferindo(true);
    try {
      const { cupom: c } = await api<{ cupom: Cupom }>("/api/cupom", { codigo: txt });
      setErro(null);
      onChange(c);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setConferindo(false);
    }
  }
  return (
    <div>
      <div className="flex gap-2">
        <input value={txt} autoFocus maxLength={30} aria-label="Cupom" placeholder="Digite o cupom"
          onChange={(e) => { setTxt(e.target.value.toUpperCase()); setErro(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); aplicar(); } }}
          className={`min-w-0 flex-1 rounded-[12px] border-2 px-4 py-3 font-display text-lg font-bold uppercase tracking-wide outline-none placeholder:normal-case placeholder:tracking-normal placeholder:font-normal ${escuro ? "border-white/20 bg-jabuticaba-2 text-white placeholder:text-white/40 focus:border-manga" : "border-loucca-3 bg-white placeholder:text-tinta-2/60 focus:border-jabuticaba"}`} />
        <button type="button" onClick={aplicar} disabled={conferindo}
          className={`rounded-[12px] px-5 font-display font-bold transition active:scale-95 disabled:opacity-60 ${escuro ? "bg-manga text-jabuticaba hover:bg-[#ffbd26]" : "bg-jabuticaba text-white hover:bg-jabuticaba-2"}`}>{conferindo ? "…" : "Aplicar"}</button>
      </div>
      {erro && <p role="alert" className={`mt-2 text-base font-semibold ${escuro ? "text-manga" : "text-goiabada"}`}>{erro}</p>}
    </div>
  );
}
