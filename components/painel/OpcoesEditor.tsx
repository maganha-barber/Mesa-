"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2, X } from "lucide-react";
import type { GrupoOpcoes, OpcoesPrato, Opcao, Variacao } from "@/lib/opcoes";
import type { MenuItem } from "@/lib/types";

const novoId = () => Math.random().toString(36).slice(2, 10);
export const centavos = (txt: string) => {
  const limpo = txt.replace(/[^\d,.]/g, "");
  if (!limpo) return NaN;
  const norm = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  return Math.round(Number(norm) * 100);
};
export const precoTexto = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** Campo de preço que aceita "7,90" e só devolve centavos ao sair do campo. */
function Preco({ valor, onChange, label, mais = false }: { valor: number; onChange: (c: number) => void; label: string; mais?: boolean }) {
  const [txt, setTxt] = useState(valor ? precoTexto(valor) : "");
  return (
    <span className="flex w-[7.5rem] shrink-0 items-center rounded-[10px] border-2 border-loucca-3 bg-white px-2.5 focus-within:border-jabuticaba">
      <span className="preco text-sm text-tinta-2">{mais ? "+R$" : "R$"}</span>
      <input aria-label={label} inputMode="decimal" value={txt} placeholder="0,00"
        onChange={(e) => setTxt(e.target.value.replace(/[^\d,.]/g, "").slice(0, 9))}
        onBlur={() => { const c = centavos(txt); const v = Number.isFinite(c) ? c : 0; onChange(v); setTxt(v ? precoTexto(v) : ""); }}
        className="preco w-full min-w-0 bg-transparent px-1.5 py-2 text-base font-bold outline-none" />
    </span>
  );
}

function Numero({ valor, onChange, label, min = 0, max = 20 }: { valor: number; onChange: (n: number) => void; label: string; min?: number; max?: number }) {
  return (
    <span className="flex items-center rounded-[10px] bg-loucca-2">
      <button type="button" aria-label={`Menos ${label}`} onClick={() => onChange(Math.max(min, valor - 1))} className="px-2.5 py-1.5 text-lg font-bold transition hover:bg-loucca-3 active:scale-90">−</button>
      <span className="preco w-6 text-center font-bold" aria-label={label}>{valor}</span>
      <button type="button" aria-label={`Mais ${label}`} onClick={() => onChange(Math.min(max, valor + 1))} className="px-2.5 py-1.5 text-lg font-bold transition hover:bg-loucca-3 active:scale-90">+</button>
    </span>
  );
}

const campo = "min-w-0 flex-1 rounded-[10px] border-2 border-loucca-3 bg-white px-3 py-2 text-base outline-none placeholder:text-tinta-2/70 focus:border-jabuticaba";
const botaoMais = "flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-base font-semibold text-jabuticaba transition hover:bg-loucca-2 active:scale-95";

const MODELOS: { nome: string; min: number; max: number; opcoes: [string, number][] }[] = [
  { nome: "Adicionais", min: 0, max: 5, opcoes: [["Bacon", 600], ["Cheddar", 500], ["Ovo", 300]] },
  { nome: "Proteína", min: 1, max: 1, opcoes: [["Salmão", 0], ["Frango", 0], ["Atum", 0]] },
  { nome: "Ponto da carne", min: 1, max: 1, opcoes: [["Mal passada", 0], ["Ao ponto", 0], ["Bem passada", 0]] },
  { nome: "Acompanhamento", min: 1, max: 2, opcoes: [["Arroz", 0], ["Fritas", 0], ["Salada", 0]] },
  { nome: "Tirar", min: 0, max: 5, opcoes: [["Sem cebola", 0], ["Sem tomate", 0], ["Sem molho", 0]] },
];

export function OpcoesEditor({ valor, onChange, outros }: { valor: OpcoesPrato; onChange: (o: OpcoesPrato) => void; outros: MenuItem[] }) {
  const { variants, groups } = valor;
  const setV = (vs: Variacao[]) => onChange({ ...valor, variants: vs, variantLabel: vs.length ? valor.variantLabel || "Tamanho" : "" });
  const setG = (gs: GrupoOpcoes[]) => onChange({ ...valor, groups: gs });
  const setUmG = (id: string, g: Partial<GrupoOpcoes>) => setG(groups.map((x) => (x.id === id ? { ...x, ...g } : x)));
  const comGrupos = outros.filter((i) => i.groups.length > 0);

  function novoGrupo(m?: (typeof MODELOS)[number]) {
    setG([...groups, {
      id: novoId(), name: m?.nome ?? "", min: m?.min ?? 0, max: m?.max ?? 1, repetir: false, gratis: 0, porVariacao: {},
      options: (m?.opcoes ?? [["", 0]]).map(([name, priceCents]) => ({ id: novoId(), name, priceCents, available: true })),
    }]);
  }
  function copiarDe(itemId: string) {
    const it = outros.find((i) => i.id === itemId);
    if (!it) return;
    // ids novos: os limites por variação do outro prato não valem aqui
    setG([...groups, ...it.groups.map((g) => ({ ...g, id: novoId(), porVariacao: {}, options: g.options.map((o) => ({ ...o, id: novoId() })) }))]);
  }

  return (
    <div className="mt-6 space-y-6">
      {/* Variações */}
      <section className="rounded-[16px] bg-white p-4">
        <h3 className="font-display text-lg font-bold">Tamanhos ou sabores</h3>
        <p className="text-sm text-tinta-2">Um prato só com vários preços. Ex.: Refrigerante → Coca, Guaraná. Poke → M, G.</p>
        {variants.length > 0 && (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">O cliente escolhe o</span>
              {["Tamanho", "Sabor", "Tipo"].map((l) => (
                <button type="button" key={l} onClick={() => onChange({ ...valor, variantLabel: l })}
                  className={`rounded-[8px] px-2.5 py-1 text-sm font-bold ${valor.variantLabel === l ? "bg-jabuticaba text-white" : "bg-loucca-2"}`}>{l.toLowerCase()}</button>
              ))}
              <input value={["Tamanho", "Sabor", "Tipo"].includes(valor.variantLabel) ? "" : valor.variantLabel} maxLength={30} placeholder="outro…"
                aria-label="Nome da variação" onChange={(e) => onChange({ ...valor, variantLabel: e.target.value })}
                className="w-28 rounded-[8px] border-2 border-loucca-3 px-2 py-0.5 text-sm outline-none focus:border-jabuticaba" />
            </div>
            <ul className="mt-3 space-y-2">
              {variants.map((v) => (
                <li key={v.id} className="flex items-center gap-2">
                  <input value={v.name} maxLength={60} placeholder="Ex.: Coca-Cola, Grande" aria-label="Nome da variação"
                    onChange={(e) => setV(variants.map((x) => (x.id === v.id ? { ...x, name: e.target.value } : x)))} className={campo} />
                  <Preco valor={v.priceCents} label={`Preço de ${v.name}`} onChange={(c) => setV(variants.map((x) => (x.id === v.id ? { ...x, priceCents: c } : x)))} />
                  <Disponivel on={v.available} nome={v.name} onChange={(a) => setV(variants.map((x) => (x.id === v.id ? { ...x, available: a } : x)))} />
                  <button type="button" aria-label={`Tirar ${v.name}`} onClick={() => setV(variants.filter((x) => x.id !== v.id))}
                    className="rounded-[8px] p-2 text-tinta-2 hover:bg-loucca hover:text-goiabada"><X className="size-4" /></button>
                </li>
              ))}
            </ul>
          </>
        )}
        <button type="button" onClick={() => setV([...variants, ...(variants.length ? [] : [{ id: novoId(), name: "", priceCents: 0, available: true }]), { id: novoId(), name: "", priceCents: 0, available: true }])}
          className={`${botaoMais} mt-2`}><Plus className="size-4" strokeWidth={3} /> {variants.length ? "Mais uma" : "Ter tamanhos ou sabores"}</button>
      </section>

      {/* Grupos de escolha */}
      <section className="rounded-[16px] bg-white p-4">
        <h3 className="font-display text-lg font-bold">Escolhas e adicionais</h3>
        <p className="text-sm text-tinta-2">Proteína, molho, adicionais pagos, o que tirar. Você decide o mínimo e o máximo de cada um.</p>

        <div className="mt-3 space-y-3">
          {groups.map((g, k) => (
            <Grupo key={g.id} g={g} variants={variants} primeiro={k === 0} ultimo={k === groups.length - 1}
              onChange={(p) => setUmG(g.id, p)}
              onMover={(d) => { const n = [...groups]; [n[k], n[k + d]] = [n[k + d], n[k]]; setG(n); }}
              onTirar={() => setG(groups.filter((x) => x.id !== g.id))} />
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => novoGrupo()} className={`${botaoMais} bg-loucca`}><Plus className="size-4" strokeWidth={3} /> Grupo</button>
          {MODELOS.filter((m) => !groups.some((g) => g.name === m.nome)).map((m) => (
            <button type="button" key={m.nome} onClick={() => novoGrupo(m)} className="rounded-[10px] px-2.5 py-2 text-sm font-semibold text-tinta-2 hover:bg-loucca-2 hover:text-jabuticaba">+ {m.nome}</button>
          ))}
        </div>
        {comGrupos.length > 0 && (
          <label className="mt-2 flex items-center gap-2 text-sm text-tinta-2">
            <Copy className="size-4" />
            <select value="" onChange={(e) => copiarDe(e.target.value)} className="rounded-[8px] bg-loucca px-2 py-1.5 font-semibold text-jabuticaba outline-none">
              <option value="">Copiar escolhas de outro prato…</option>
              {comGrupos.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.groups.map((g) => g.name).join(", ")})</option>)}
            </select>
          </label>
        )}
      </section>
    </div>
  );
}

function Disponivel({ on, nome, onChange }: { on: boolean; nome: string; onChange: (a: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!on)} aria-pressed={!on} aria-label={`${nome || "Opção"}: ${on ? "tem" : "esgotou"}`}
      className={`shrink-0 rounded-[8px] px-2 py-1.5 text-xs font-bold ${on ? "bg-loucca-2 text-jabuticaba" : "bg-goiabada text-white"}`}>
      {on ? "Tem" : "Esgotou"}
    </button>
  );
}

function Grupo({ g, variants, primeiro, ultimo, onChange, onMover, onTirar }: {
  g: GrupoOpcoes; variants: Variacao[]; primeiro: boolean; ultimo: boolean;
  onChange: (p: Partial<GrupoOpcoes>) => void; onMover: (d: -1 | 1) => void; onTirar: () => void;
}) {
  const setO = (os: Opcao[]) => onChange({ options: os });
  const regra = g.min === 0 ? `opcional, até ${g.max}` : g.min === g.max ? `escolhe ${g.min}` : `de ${g.min} a ${g.max}`;
  return (
    <div className="rounded-[14px] bg-loucca p-3">
      <div className="flex items-center gap-2">
        <input value={g.name} maxLength={60} placeholder="Nome do grupo (ex.: Proteína)" aria-label="Nome do grupo"
          onChange={(e) => onChange({ name: e.target.value })} className={`${campo} font-display font-bold`} />
        <button type="button" aria-label="Subir grupo" disabled={primeiro} onClick={() => onMover(-1)} className="rounded-[8px] p-1.5 hover:bg-loucca-2 disabled:opacity-25"><ArrowUp className="size-4" /></button>
        <button type="button" aria-label="Descer grupo" disabled={ultimo} onClick={() => onMover(1)} className="rounded-[8px] p-1.5 hover:bg-loucca-2 disabled:opacity-25"><ArrowDown className="size-4" /></button>
        <button type="button" aria-label="Apagar grupo" onClick={onTirar} className="rounded-[8px] p-1.5 text-goiabada hover:bg-[#f7dde4]"><Trash2 className="size-4" /></button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="flex items-center gap-2">Mínimo <Numero valor={g.min} label="mínimo" max={g.max} onChange={(min) => onChange({ min })} /></span>
        <span className="flex items-center gap-2">Máximo <Numero valor={g.max} label="máximo" min={Math.max(1, g.min)} onChange={(max) => onChange({ max })} /></span>
        <span className="rounded-[8px] bg-white px-2 py-1 font-semibold text-tinta-2">{regra}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={g.repetir} onChange={(e) => onChange({ repetir: e.target.checked })} className="size-4 accent-jabuticaba" /> Pode repetir (2× bacon)</label>
        <span className="flex items-center gap-2">Grátis até <Numero valor={g.gratis} label="grátis" max={g.max} onChange={(gratis) => onChange({ gratis })} /> <span className="text-tinta-2">{g.gratis ? "depois cobra" : "todas cobram"}</span></span>
      </div>

      <ul className="mt-3 space-y-2">
        {g.options.map((o) => (
          <li key={o.id} className="flex items-center gap-2">
            <input value={o.name} maxLength={60} placeholder="Opção (ex.: Salmão)" aria-label="Nome da opção"
              onChange={(e) => setO(g.options.map((x) => (x.id === o.id ? { ...x, name: e.target.value } : x)))} className={campo} />
            <Preco mais valor={o.priceCents} label={`Valor a mais de ${o.name}`} onChange={(c) => setO(g.options.map((x) => (x.id === o.id ? { ...x, priceCents: c } : x)))} />
            <Disponivel on={o.available} nome={o.name} onChange={(a) => setO(g.options.map((x) => (x.id === o.id ? { ...x, available: a } : x)))} />
            <button type="button" aria-label={`Tirar ${o.name}`} disabled={g.options.length === 1} onClick={() => setO(g.options.filter((x) => x.id !== o.id))}
              className="rounded-[8px] p-2 text-tinta-2 hover:bg-white hover:text-goiabada disabled:opacity-25"><X className="size-4" /></button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setO([...g.options, { id: novoId(), name: "", priceCents: 0, available: true }])} className={`${botaoMais} mt-1`}>
        <Plus className="size-4" strokeWidth={3} /> Opção
      </button>

      {variants.length > 0 && (
        <details className="mt-2 rounded-[10px] bg-white px-3 py-2" open={Object.keys(g.porVariacao).length > 0}>
          <summary className="cursor-pointer text-sm font-semibold">Limite diferente por {variants.length ? "tamanho/sabor" : ""} (ex.: M escolhe 1, G escolhe 2)</summary>
          <ul className="mt-2 space-y-2 text-sm">
            {variants.map((v) => {
              const l = g.porVariacao[v.id];
              const set = (n: { min: number; max: number } | null) => {
                const pv = { ...g.porVariacao };
                if (n) pv[v.id] = n; else delete pv[v.id];
                onChange({ porVariacao: pv });
              };
              return (
                <li key={v.id} className="flex flex-wrap items-center gap-2">
                  <span className="w-28 truncate font-semibold">{v.name || "sem nome"}</span>
                  {l ? (
                    <>
                      mín <Numero valor={l.min} label={`mínimo em ${v.name}`} max={l.max} onChange={(min) => set({ ...l, min })} />
                      máx <Numero valor={l.max} label={`máximo em ${v.name}`} min={l.min} onChange={(max) => set({ ...l, max })} />
                      <button type="button" onClick={() => set(null)} className="text-tinta-2 underline-offset-2 hover:underline">usar o padrão</button>
                      {l.max === 0 && <span className="text-goiabada">esse grupo some nesse tamanho</span>}
                    </>
                  ) : (
                    <button type="button" onClick={() => set({ min: g.min, max: g.max })} className="text-tinta-2 underline-offset-2 hover:underline">
                      padrão ({regra}) · mudar
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
