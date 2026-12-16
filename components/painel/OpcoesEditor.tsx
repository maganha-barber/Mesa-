"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Copy, Plus, Trash2, X } from "lucide-react";
import { Acento } from "@/components/Marca";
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
    <span className="flex w-[7.5rem] shrink-0 items-center rounded-[10px] max-sm:flex-1 border-2 border-loucca-3 bg-white px-2.5 focus-within:border-jabuticaba">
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
  const nomeVar = (valor.variantLabel || "tamanho").toLowerCase();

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
  function comecarVariacoes(label: string, nomes: [string, string]) {
    onChange({ ...valor, variantLabel: label, variants: nomes.map(() => ({ id: novoId(), name: "", priceCents: 0, available: true })) });
  }

  return (
    <>
      {/* Preço: um só, ou por tamanho/sabor */}
      <Bloco titulo="Mais de um preço?" texto="Use quando o mesmo prato tem tamanhos ou sabores com preços diferentes.">
        {variants.length === 0 ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <Escolha titulo="Por tamanho" exemplo="Poke M e G · Pizza broto e grande" onClick={() => comecarVariacoes("Tamanho", ["", ""])} />
            <Escolha titulo="Por sabor" exemplo="Refrigerante: Coca, Guaraná, Sprite" onClick={() => comecarVariacoes("Sabor", ["", ""])} />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base">O cliente escolhe o</span>
              {["Tamanho", "Sabor", "Tipo"].map((l) => (
                <button type="button" key={l} onClick={() => onChange({ ...valor, variantLabel: l })}
                  className={`rounded-[10px] px-3 py-1.5 text-base font-bold transition ${valor.variantLabel === l ? "bg-jabuticaba text-white" : "bg-loucca-2 hover:bg-loucca-3"}`}>{l.toLowerCase()}</button>
              ))}
              <input value={["Tamanho", "Sabor", "Tipo"].includes(valor.variantLabel) ? "" : valor.variantLabel} maxLength={30} placeholder="outro…"
                aria-label="Nome da variação" onChange={(e) => onChange({ ...valor, variantLabel: e.target.value })}
                className="w-28 rounded-[10px] border-2 border-loucca-3 px-2.5 py-1 text-base outline-none focus:border-jabuticaba" />
            </div>
            <Cabecalho colunas={[`Nome do ${nomeVar}`, "Preço", "À venda"]} />
            <ul className="space-y-2">
              {variants.map((v, k) => (
                <li key={v.id} className="flex flex-wrap items-center gap-2 max-sm:rounded-[12px] max-sm:bg-loucca max-sm:p-2 sm:flex-nowrap">
                  <input value={v.name} maxLength={60} placeholder={valor.variantLabel === "Sabor" ? ["Ex.: Coca-Cola", "Ex.: Guaraná"][k] ?? "Outro sabor" : ["Ex.: Pequeno", "Ex.: Grande"][k] ?? "Outro tamanho"}
                    aria-label={`Nome do ${nomeVar}`}
                    onChange={(e) => setV(variants.map((x) => (x.id === v.id ? { ...x, name: e.target.value } : x)))} className={`${campo} max-sm:basis-full`} />
                  <Preco valor={v.priceCents} label={`Preço de ${v.name}`} onChange={(c) => setV(variants.map((x) => (x.id === v.id ? { ...x, priceCents: c } : x)))} />
                  <Disponivel on={v.available} nome={v.name} onChange={(a) => setV(variants.map((x) => (x.id === v.id ? { ...x, available: a } : x)))} />
                  <button type="button" aria-label={`Tirar ${v.name}`} onClick={() => setV(variants.filter((x) => x.id !== v.id))}
                    className="rounded-[8px] p-2 text-tinta-2 hover:bg-loucca hover:text-goiabada"><X className="size-4" /></button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <button type="button" onClick={() => setV([...variants, { id: novoId(), name: "", priceCents: 0, available: true }])} className={botaoMais}>
                <Plus className="size-4" strokeWidth={3} /> Mais um {nomeVar}
              </button>
              <button type="button" onClick={() => onChange({ ...valor, variants: [], variantLabel: "" })} className="text-sm font-semibold text-tinta-2 underline-offset-4 hover:underline">
                Voltar pra preço único
              </button>
            </div>
          </>
        )}
      </Bloco>

      {/* Grupos de escolha */}
      <Bloco titulo="O que o cliente escolhe" texto="Proteína, molho, ponto da carne, adicionais pagos, o que tirar. Cada grupo diz quantas opções o cliente pode marcar.">
        <div className="space-y-3">
          {groups.map((g, k) => (
            <Grupo key={g.id} g={g} variants={variants} nomeVar={nomeVar} primeiro={k === 0} ultimo={k === groups.length - 1}
              onChange={(p) => setUmG(g.id, p)}
              onMover={(d) => { const n = [...groups]; [n[k], n[k + d]] = [n[k + d], n[k]]; setG(n); }}
              onTirar={() => setG(groups.filter((x) => x.id !== g.id))} />
          ))}
        </div>

        <p className={`font-display text-base font-bold ${groups.length ? "mt-5" : ""}`}>{groups.length ? "Adicionar outro grupo" : "Comece por um pronto ou em branco"}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {MODELOS.filter((m) => !groups.some((g) => g.name === m.nome)).map((m) => (
            <Escolha key={m.nome} titulo={m.nome} exemplo={m.opcoes.map(([n]) => n).join(", ")} onClick={() => novoGrupo(m)} />
          ))}
          <Escolha titulo="Em branco" exemplo="Você dá o nome e as opções" onClick={() => novoGrupo()} />
        </div>
        {comGrupos.length > 0 && (
          <label className="mt-3 flex items-center gap-2 text-base text-tinta-2">
            <Copy className="size-4 shrink-0" />
            <select value="" onChange={(e) => copiarDe(e.target.value)} className="min-w-0 flex-1 rounded-[10px] bg-loucca px-3 py-2 font-semibold text-jabuticaba outline-none">
              <option value="">Copiar os grupos de outro prato…</option>
              {comGrupos.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.groups.map((g) => g.name).join(", ")})</option>)}
            </select>
          </label>
        )}
      </Bloco>
    </>
  );
}

/** Um bloco do editor: título, uma frase do que é, o conteúdo. */
export function Bloco({ titulo, texto, children }: { titulo: string; texto: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 rounded-[18px] bg-white p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-display text-xl font-extrabold tracking-[-0.01em]"><Acento className="w-5 text-manga-escura" /> {titulo}</h3>
      <p className="mb-4 mt-1 text-base text-tinta-2">{texto}</p>
      {children}
    </section>
  );
}

function Escolha({ titulo, exemplo, onClick }: { titulo: string; exemplo: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="group flex items-start gap-3 rounded-[14px] bg-loucca p-3.5 text-left ring-2 ring-transparent transition hover:ring-jabuticaba/30 active:scale-[0.99]">
      <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-white text-jabuticaba transition group-hover:bg-manga"><Plus className="size-4" strokeWidth={3} /></span>
      <span className="min-w-0">
        <span className="block font-display text-base font-bold">{titulo}</span>
        <span className="block truncate text-sm text-tinta-2">{exemplo}</span>
      </span>
    </button>
  );
}

function Cabecalho({ colunas }: { colunas: [string, string, string] }) {
  return (
    <div className="mb-1.5 mt-4 hidden items-center gap-2 text-sm font-semibold text-tinta-2 sm:flex">
      <span className="flex-1">{colunas[0]}</span>
      <span className="w-[7.5rem]">{colunas[1]}</span>
      <span className="w-[4.6rem]">{colunas[2]}</span>
      <span className="w-8" />
    </div>
  );
}

function Disponivel({ on, nome, onChange }: { on: boolean; nome: string; onChange: (a: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!on)} aria-pressed={!on} aria-label={`${nome || "Opção"}: ${on ? "à venda" : "esgotou"}`}
      className={`w-[4.6rem] shrink-0 rounded-[10px] px-2 py-2 text-sm font-bold transition ${on ? "bg-loucca-2 text-jabuticaba hover:bg-loucca-3" : "bg-goiabada text-white"}`}>
      {on ? "Sim" : "Esgotou"}
    </button>
  );
}

/** A regra do grupo em frase: obrigatório/opcional e quantas. */
const regraDe = (min: number, max: number) =>
  min === 0 ? (max === 1 ? "opcional, escolhe até 1" : `opcional, escolhe até ${max}`)
    : min === max ? `obrigatório, escolhe ${min}` : `obrigatório, escolhe de ${min} a ${max}`;

function Grupo({ g, variants, nomeVar, primeiro, ultimo, onChange, onMover, onTirar }: {
  g: GrupoOpcoes; variants: Variacao[]; nomeVar: string; primeiro: boolean; ultimo: boolean;
  onChange: (p: Partial<GrupoOpcoes>) => void; onMover: (d: -1 | 1) => void; onTirar: () => void;
}) {
  const setO = (os: Opcao[]) => onChange({ options: os });
  const obrigatorio = g.min > 0;
  const regrasExtras = [g.repetir && "pode repetir", g.gratis > 0 && `${g.gratis} grátis`, Object.keys(g.porVariacao).length > 0 && `limite por ${nomeVar}`].filter(Boolean) as string[];
  return (
    <div className="rounded-[16px] bg-loucca p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <input value={g.name} maxLength={60} placeholder="Nome do grupo (ex.: Proteína)" aria-label="Nome do grupo"
          onChange={(e) => onChange({ name: e.target.value })} className={`${campo} font-display text-lg font-bold`} />
        <button type="button" aria-label="Subir grupo" disabled={primeiro} onClick={() => onMover(-1)} className="rounded-[8px] p-2 hover:bg-loucca-2 disabled:opacity-25"><ArrowUp className="size-4" /></button>
        <button type="button" aria-label="Descer grupo" disabled={ultimo} onClick={() => onMover(1)} className="rounded-[8px] p-2 hover:bg-loucca-2 disabled:opacity-25"><ArrowDown className="size-4" /></button>
        <button type="button" aria-label="Apagar grupo" onClick={onTirar} className="rounded-[8px] p-2 text-goiabada hover:bg-[#f7dde4]"><Trash2 className="size-4" /></button>
      </div>

      {/* A regra, como frase */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[12px] bg-white p-3 text-base">
        <span role="radiogroup" aria-label="Obrigatório ou opcional" className="inline-flex rounded-[10px] bg-loucca-2 p-0.5">
          {([[true, "Obrigatório"], [false, "Opcional"]] as const).map(([v, rot]) => (
            <button key={rot} type="button" role="radio" aria-checked={obrigatorio === v}
              onClick={() => onChange(v ? { min: Math.max(1, g.min), max: Math.max(g.max, 1) } : { min: 0 })}
              className={`rounded-[8px] px-3 py-1.5 font-bold transition ${obrigatorio === v ? "bg-jabuticaba text-white" : "text-tinta-2 hover:text-jabuticaba"}`}>{rot}</button>
          ))}
        </span>
        {obrigatorio ? (
          <span className="flex flex-wrap items-center gap-2">
            escolhe de <Numero valor={g.min} label="mínimo" min={1} max={g.max} onChange={(min) => onChange({ min })} />
            até <Numero valor={g.max} label="máximo" min={g.min} onChange={(max) => onChange({ max })} />
          </span>
        ) : (
          <span className="flex items-center gap-2">escolhe até <Numero valor={g.max} label="máximo" min={1} onChange={(max) => onChange({ max })} /></span>
        )}
      </div>

      <Cabecalho colunas={["Opção", "Valor a mais", "À venda"]} />
      <ul className="space-y-2">
        {g.options.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-2 max-sm:rounded-[12px] max-sm:bg-white max-sm:p-2 sm:flex-nowrap">
            <input value={o.name} maxLength={60} placeholder="Ex.: Salmão" aria-label="Nome da opção"
              onChange={(e) => setO(g.options.map((x) => (x.id === o.id ? { ...x, name: e.target.value } : x)))} className={`${campo} max-sm:basis-full`} />
            <Preco mais valor={o.priceCents} label={`Valor a mais de ${o.name}`} onChange={(c) => setO(g.options.map((x) => (x.id === o.id ? { ...x, priceCents: c } : x)))} />
            <Disponivel on={o.available} nome={o.name} onChange={(a) => setO(g.options.map((x) => (x.id === o.id ? { ...x, available: a } : x)))} />
            <button type="button" aria-label={`Tirar ${o.name}`} disabled={g.options.length === 1} onClick={() => setO(g.options.filter((x) => x.id !== o.id))}
              className="rounded-[8px] p-2 text-tinta-2 hover:bg-white hover:text-goiabada disabled:opacity-25"><X className="size-4" /></button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setO([...g.options, { id: novoId(), name: "", priceCents: 0, available: true }])} className={`${botaoMais} mt-1.5`}>
        <Plus className="size-4" strokeWidth={3} /> Opção
      </button>

      <details className="group mt-2 rounded-[12px] bg-white" open={regrasExtras.length > 0}>
        <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-base font-semibold [&::-webkit-details-marker]:hidden">
          <ChevronDown className="size-4 transition group-open:rotate-180" /> Mais regras
          <span className="ml-auto flex flex-wrap justify-end gap-1">
            {regrasExtras.length ? regrasExtras.map((r) => <span key={r} className="rounded-[8px] bg-[#fff3d6] px-2 py-0.5 text-sm text-manga-escura">{r}</span>)
              : <span className="text-sm font-normal text-tinta-2">repetir, grátis, limite por {nomeVar}</span>}
          </span>
        </summary>
        <div className="space-y-3 px-3 pb-3 text-base">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={g.repetir} onChange={(e) => onChange({ repetir: e.target.checked })} className="mt-1 size-5 accent-jabuticaba" />
            <span><b>Pode repetir a mesma opção</b><span className="block text-sm text-tinta-2">Ex.: 2× bacon, 3× salmão.</span></span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <b>As primeiras</b> <Numero valor={g.gratis} label="grátis" max={g.max} onChange={(gratis) => onChange({ gratis })} /> <b>saem de graça</b>
            <span className="w-full text-sm text-tinta-2">{g.gratis ? `Cobra o valor a mais só a partir da ${g.gratis + 1}ª escolha (as mais caras ficam grátis).` : "Hoje todas cobram o valor a mais."}</span>
          </div>
          {variants.length > 0 && (
            <div>
              <b>Limite diferente por {nomeVar}</b>
              <span className="block text-sm text-tinta-2">Ex.: o M escolhe 1 proteína, o G escolhe 2. Máximo 0 esconde o grupo nesse {nomeVar}.</span>
              <ul className="mt-2 space-y-2">
                {variants.map((v) => {
                  const l = g.porVariacao[v.id];
                  const set = (n: { min: number; max: number } | null) => {
                    const pv = { ...g.porVariacao };
                    if (n) pv[v.id] = n; else delete pv[v.id];
                    onChange({ porVariacao: pv });
                  };
                  return (
                    <li key={v.id} className="flex flex-wrap items-center gap-2 rounded-[10px] bg-loucca px-3 py-2">
                      <span className="w-28 truncate font-semibold">{v.name || `sem nome`}</span>
                      {l ? (
                        <>
                          de <Numero valor={l.min} label={`mínimo em ${v.name}`} max={l.max} onChange={(min) => set({ ...l, min })} />
                          até <Numero valor={l.max} label={`máximo em ${v.name}`} min={l.min} onChange={(max) => set({ ...l, max })} />
                          <button type="button" onClick={() => set(null)} className="ml-auto text-sm text-tinta-2 underline-offset-2 hover:underline">usar a regra do grupo</button>
                          {l.max === 0 && <span className="w-full text-sm text-goiabada">Esse grupo não aparece no {v.name || nomeVar}.</span>}
                        </>
                      ) : (
                        <>
                          <span className="text-tinta-2">{regraDe(g.min, g.max)}</span>
                          <button type="button" onClick={() => set({ min: g.min, max: g.max })} className="ml-auto text-sm font-semibold underline-offset-2 hover:underline">mudar</button>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
