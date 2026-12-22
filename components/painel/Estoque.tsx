"use client";
import { useMemo, useState } from "react";
import { AlertTriangle, ChefHat, Minus, Package, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { FotoPrato } from "@/components/FotoPrato";
import { Sheet } from "@/components/Sheet";
import { Pagination, usePagination } from "@/components/Pagination";
import { Acento } from "@/components/Marca";
import { api } from "@/lib/client";
import type { MenuItem, PanelView } from "@/lib/types";
import { MAX_LINHAS_RECEITA, NOME_UNIDADE, qtdTexto, situacao, UNIDADES, type Ingrediente, type LinhaReceita, type Unidade } from "@/lib/estoque";

/** "1,5" ou "1.5" → 1.5. Vazio ou lixo → NaN. */
function num(txt: string) {
  const s = txt.trim();
  if (!s) return NaN;
  return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
}
const txt = (n: number) => (Number.isFinite(n) ? String(n).replace(".", ",") : "");

const CHIP = {
  ok: "bg-loucca-2 text-tinta-2",
  baixo: "bg-[#fff3d6] text-manga-escura",
  acabou: "bg-[#f7dde4] text-goiabada",
} as const;
const NOME_SITUACAO = { ok: "Tem", baixo: "Acabando", acabou: "Acabou" } as const;

const botaoManga = "flex items-center justify-center gap-2 rounded-[12px] bg-manga px-5 py-3 font-display text-base font-bold text-jabuticaba transition hover:bg-manga-hover active:scale-95 disabled:opacity-40";
const botaoBranco = "flex items-center justify-center gap-2 rounded-[12px] bg-white px-4 py-3 font-display text-base font-bold transition hover:bg-loucca-2 active:scale-95 disabled:opacity-40";
const campo = "w-full rounded-[12px] border-2 border-loucca-3 bg-white px-3.5 py-3 text-lg outline-none transition focus:border-jabuticaba";

export function Estoque({ data, slug, refresh }: { data: PanelView; slug: string; refresh: () => void }) {
  const url = `/api/painel/${slug}`;
  const demo = data.restaurant.isDemo;
  const [aba, setAba] = useState<"ingredientes" | "receitas">("ingredientes");
  const [busca, setBusca] = useState("");
  const [so, setSo] = useState<"todos" | "atencao">("todos");
  const [editando, setEditando] = useState<Partial<Ingrediente> | null>(null);
  const [mexendo, setMexendo] = useState<Ingrediente | null>(null);
  const [receitaDe, setReceitaDe] = useState<MenuItem | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const ings = data.ingredientes;
  const porId = useMemo(() => new Map(ings.map((i) => [i.id, i])), [ings]);
  const acabando = ings.filter((i) => situacao(i) !== "ok");
  const semEstoque = data.items.filter((i) => i.semEstoque);
  const semReceita = data.items.filter((i) => !i.receita?.length);
  // quantos pratos usam cada ingrediente
  const usos = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of data.items) for (const l of it.receita ?? []) m.set(l.ingredientId, (m.get(l.ingredientId) ?? 0) + 1);
    return m;
  }, [data.items]);

  const termo = busca.trim().toLowerCase();
  const listaIngs = ings.filter((i) => (so === "todos" || situacao(i) !== "ok") && (!termo || i.name.toLowerCase().includes(termo)));
  const listaPratos = data.items.filter((i) => !termo || i.name.toLowerCase().includes(termo));
  const pagIngs = usePagination(listaIngs);
  const pagPratos = usePagination(listaPratos);

  async function acao(body: Record<string, unknown>) {
    setErro(null);
    try { await api(url, body); refresh(); return true; } catch (e) { setErro((e as Error).message); return false; }
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 font-display text-3xl font-extrabold tracking-[-0.02em]"><Acento className="w-7 text-manga" /> Estoque</h1>
          <p className="mt-1 max-w-2xl text-lg text-tinta-2">
            Quando a cozinha marca um pedido como <b className="text-jabuticaba">Pronto</b>, a receita de cada prato sai daqui sozinha.
            Se um ingrediente não dá mais uma porção, o prato some das mesas até você repor.
          </p>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-2">
        <Resumo icone={<Package className="size-5" />} titulo="Ingredientes" valor={ings.length} detalhe={`${data.items.length - semReceita.length} de ${data.items.length} pratos com receita`} />
        <Resumo icone={<AlertTriangle className="size-5" />} titulo="Acabando ou acabou" curto="Acabando" valor={acabando.length} alerta={acabando.length > 0}
          detalhe={acabando.length ? acabando.slice(0, 3).map((i) => i.name).join(", ") + (acabando.length > 3 ? "…" : "") : "Tudo em dia"}
          onClick={acabando.length ? () => { setAba("ingredientes"); setSo("atencao"); pagIngs.setPage(1); } : undefined} />
        <Resumo icone={<ChefHat className="size-5" />} titulo="Pratos sem estoque" curto="Sem estoque" valor={semEstoque.length} alerta={semEstoque.length > 0}
          detalhe={semEstoque.length ? (demo ? "No exemplo eles continuam nas mesas" : "Estão como esgotados nas mesas") : "Todos os pratos saem"} />
      </div>

      {demo && (
        <p className="mb-4 rounded-[14px] bg-[#fff3d6] px-4 py-3 text-base text-jabuticaba">
          No restaurante de exemplo dá pra ver a baixa e repor. A lista e as receitas não mudam: crie a sua casa pra montar o seu estoque.
        </p>
      )}
      {erro && <p role="alert" className="mb-4 rounded-[14px] bg-[#f7dde4] px-4 py-3 font-semibold text-goiabada">{erro}</p>}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Estoque" className="grid grid-cols-2 gap-1 rounded-[14px] bg-white p-1">
          {([["ingredientes", "Ingredientes"], ["receitas", "Receitas dos pratos"]] as const).map(([v, t]) => (
            <button key={v} role="tab" aria-selected={aba === v} onClick={() => setAba(v)}
              className={`rounded-[10px] px-3 py-2.5 font-display text-sm font-bold leading-tight transition active:scale-95 sm:px-5 sm:text-base ${aba === v ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>
              {t}
            </button>
          ))}
        </div>
        <label className="relative min-w-0 flex-1 basis-48">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-tinta-2" />
          <input value={busca} onChange={(e) => { setBusca(e.target.value); pagIngs.setPage(1); pagPratos.setPage(1); }}
            placeholder={aba === "ingredientes" ? "Buscar ingrediente" : "Buscar prato"} aria-label="Buscar"
            className="w-full rounded-[12px] bg-white py-3 pl-11 pr-3 text-base outline-none ring-jabuticaba focus:ring-2" />
        </label>
        {aba === "ingredientes" && (
          <button onClick={() => setEditando({ unit: "un", qty: 0, minQty: 0 })} disabled={demo} className={botaoManga}>
            <Plus className="size-5" strokeWidth={3} /> Novo ingrediente
          </button>
        )}
      </div>

      {aba === "ingredientes" && (
        <>
          {so === "atencao" && (
            <button onClick={() => setSo("todos")} className="mb-3 flex items-center gap-1.5 rounded-[10px] bg-jabuticaba px-3 py-1.5 text-sm font-bold text-white">
              Só os que acabam <X className="size-4" />
            </button>
          )}
          {ings.length === 0 ? (
            <div className="flex flex-col items-start gap-4 rounded-[20px] bg-white p-8">
              <Acento className="w-12 text-manga" />
              <h2 className="font-display text-3xl font-extrabold tracking-[-0.02em]">Nenhum ingrediente ainda</h2>
              <p className="max-w-lg text-lg text-tinta-2">
                Cadastre o que você compra (massa em quilos, refrigerante em unidades, chope em litros) e quanto tem agora.
                Depois, em <b>Receitas dos pratos</b>, diga quanto de cada um vai numa porção.
              </p>
              <button onClick={() => setEditando({ unit: "un", qty: 0, minQty: 0 })} disabled={demo} className={botaoManga}>
                <Plus className="size-5" strokeWidth={3} /> Cadastrar o primeiro
              </button>
            </div>
          ) : listaIngs.length === 0 ? (
            <p className="rounded-[16px] bg-white p-6 text-lg text-tinta-2">Nenhum ingrediente com esse filtro.</p>
          ) : (
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-2">
              {pagIngs.items.map((i) => {
                const s = situacao(i);
                const n = usos.get(i.id) ?? 0;
                return (
                  <li key={i.id} className="flex items-center gap-3 rounded-[16px] bg-white p-3 sm:gap-4 sm:px-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-display text-lg font-bold leading-tight">{i.name}</span>
                        <span className={`shrink-0 rounded-[6px] px-1.5 text-sm font-semibold ${CHIP[s]} ${s === "ok" ? "max-sm:hidden" : ""}`}>{NOME_SITUACAO[s]}</span>
                      </div>
                      <div className="truncate text-base text-tinta-2">
                        {n ? `Em ${n} prato${n > 1 ? "s" : ""}` : "Em nenhum prato"}{i.minQty > 0 && ` · avisa com ${qtdTexto(i.minQty)} ${i.unit}`}
                      </div>
                    </div>
                    <div className={`preco shrink-0 text-right font-display text-2xl font-extrabold tracking-[-0.02em] ${s === "acabou" ? "text-goiabada" : ""}`}>
                      {qtdTexto(i.qty)} <span className="text-base font-bold text-tinta-2">{i.unit}</span>
                    </div>
                    <button onClick={() => setMexendo(i)} aria-label={`Repor ${i.name}`}
                      className="shrink-0 rounded-[12px] bg-manga px-3 py-2 font-display text-base font-bold text-jabuticaba transition hover:bg-manga-hover active:scale-95">
                      Repor
                    </button>
                    {!demo && (
                      <button onClick={() => setEditando(i)} aria-label={`Editar ${i.name}`}
                        className="shrink-0 rounded-[12px] p-2.5 text-tinta-2 transition hover:bg-loucca hover:text-jabuticaba active:scale-90">
                        <Pencil className="size-5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <Pagination {...pagIngs} />
        </>
      )}

      {aba === "receitas" && (
        data.items.length === 0 ? (
          <p className="rounded-[16px] bg-white p-6 text-lg text-tinta-2">O cardápio está vazio. Crie os pratos na aba Cardápio.</p>
        ) : (
          <>
            {semReceita.length > 0 && ings.length > 0 && (
              <p className="mb-3 text-base text-tinta-2">{semReceita.length} prato{semReceita.length > 1 ? "s" : ""} sem receita: eles não mexem no estoque.</p>
            )}
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-2">
              {pagPratos.items.map((it) => {
                const receita = it.receita ?? [];
                return (
                  <li key={it.id}>
                    <button onClick={() => setReceitaDe(it)} disabled={ings.length === 0 && !receita.length}
                      className="flex w-full items-center gap-3 rounded-[16px] bg-white p-2 pr-3 text-left transition hover:ring-2 hover:ring-loucca-3 active:scale-[.99] disabled:cursor-not-allowed sm:gap-4 sm:pr-4">
                      <span className="relative size-14 shrink-0 overflow-hidden rounded-[12px]">
                        <FotoPrato photo={it.photo} name={it.name} alt="" sizes="56px" tamanho="mini" className={it.semEstoque ? "grayscale" : ""} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-display text-lg font-bold leading-tight">{it.name}</span>
                          {it.semEstoque && <span className="shrink-0 rounded-[6px] bg-[#f7dde4] px-1.5 text-sm font-semibold text-goiabada">Sem estoque</span>}
                        </span>
                        <span className="block truncate text-base text-tinta-2">
                          {receita.length
                            ? receita.map((l) => { const g = porId.get(l.ingredientId); return g ? `${qtdTexto(l.qty)} ${g.unit} ${g.name}` : null; }).filter(Boolean).join(" · ")
                            : "Sem receita"}
                        </span>
                      </span>
                      <Pencil className="size-5 shrink-0 text-tinta-2" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <Pagination {...pagPratos} />
            {ings.length === 0 && <p className="mt-3 text-base text-tinta-2">Cadastre os ingredientes primeiro, na outra aba.</p>}
          </>
        )
      )}

      {editando && (
        <IngredienteSheet key={editando.id ?? "novo"} inicial={editando} usos={editando.id ? usos.get(editando.id) ?? 0 : 0} onClose={() => setEditando(null)}
          onSalvar={async (ingrediente) => (await acao({ action: "ingredienteSalvar", id: editando.id, ingrediente })) && setEditando(null)}
          onApagar={async () => (await acao({ action: "ingredienteApagar", id: editando.id })) && setEditando(null)} />
      )}
      {mexendo && (
        <ReporSheet key={mexendo.id} ing={porId.get(mexendo.id) ?? mexendo} onClose={() => setMexendo(null)}
          onMexer={async (delta) => (await acao({ action: "ingredienteMexer", id: mexendo.id, delta })) && setMexendo(null)} />
      )}
      {receitaDe && (
        <ReceitaSheet key={receitaDe.id} prato={receitaDe} ingredientes={ings} demo={demo} onClose={() => setReceitaDe(null)}
          onSalvar={async (receita) => (await acao({ action: "receita", itemId: receitaDe.id, receita })) && setReceitaDe(null)} />
      )}
    </>
  );
}

function Resumo({ icone, titulo, curto = titulo, valor, detalhe, alerta = false, onClick }: {
  icone: React.ReactNode; titulo: string; curto?: string; valor: number; detalhe: string; alerta?: boolean; onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`rounded-[16px] p-3 text-left sm:rounded-[20px] sm:p-5 ${alerta ? "bg-jabuticaba text-white" : "bg-white"} ${onClick ? "transition active:scale-[.98]" : ""}`}>
      <p className={`flex items-start gap-1.5 text-sm leading-tight [&>svg]:shrink-0 max-sm:[&>svg]:hidden sm:items-center sm:gap-2 sm:text-base ${alerta ? "text-white/75" : "text-tinta-2"}`}>{icone} <span className="sm:hidden">{curto}</span><span className="max-sm:hidden">{titulo}</span></p>
      <p className={`preco mt-1 text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] ${alerta ? "text-manga" : ""}`}>{valor}</p>
      <p className={`mt-1 hidden truncate text-sm sm:block ${alerta ? "text-white/75" : "text-tinta-2"}`}>{detalhe}</p>
    </Tag>
  );
}

function IngredienteSheet({ inicial, usos, onClose, onSalvar, onApagar }: {
  inicial: Partial<Ingrediente>; usos: number; onClose: () => void;
  onSalvar: (i: { name: string; unit: Unidade; qty: number; minQty: number }) => Promise<unknown>; onApagar: () => Promise<unknown>;
}) {
  const [name, setName] = useState(inicial.name ?? "");
  const [unit, setUnit] = useState<Unidade>(inicial.unit ?? "un");
  const [qty, setQty] = useState(inicial.id ? txt(inicial.qty ?? 0) : "");
  const [minQty, setMinQty] = useState(inicial.minQty ? txt(inicial.minQty) : "");
  const [confirma, setConfirma] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    const q = qty.trim() ? num(qty) : 0, m = minQty.trim() ? num(minQty) : 0;
    if (!name.trim()) return setErro("Dê um nome ao ingrediente");
    if (!(q >= 0) || !(m >= 0)) return setErro("Use só números (ex.: 2,5)");
    setErro(null); setSalvando(true);
    await onSalvar({ name: name.trim(), unit, qty: q, minQty: m });
    setSalvando(false);
  }

  return (
    <Sheet open onClose={onClose} title={inicial.id ? "Editar ingrediente" : "Novo ingrediente"}
      rodape={
        <div className="flex gap-2">
          {inicial.id && (confirma ? (
            <button onClick={onApagar} className="rounded-[12px] bg-goiabada px-4 py-3 font-display font-bold text-white active:scale-95">Apagar mesmo</button>
          ) : (
            <button onClick={() => setConfirma(true)} aria-label="Apagar ingrediente" className="rounded-[12px] bg-white p-3 text-goiabada active:scale-95"><Trash2 className="size-5" /></button>
          ))}
          <button onClick={salvar} disabled={salvando} className={`${botaoManga} flex-1`}>{salvando ? "Salvando…" : "Salvar"}</button>
        </div>
      }>
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 font-semibold">Nome
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ex.: Queijo muçarela" className={campo} />
        </label>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 font-semibold">Medido em</legend>
          <div className="grid grid-cols-5 gap-1 rounded-[14px] bg-white p-1">
            {UNIDADES.map((u) => (
              <button key={u} type="button" onClick={() => setUnit(u)} aria-pressed={unit === u} title={NOME_UNIDADE[u]}
                className={`rounded-[10px] py-2.5 font-display text-base font-bold transition active:scale-95 ${unit === u ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>{u}</button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5 font-semibold">Tem agora ({unit})
            <input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" className={`${campo} preco`} />
          </label>
          <label className="flex flex-col gap-1.5 font-semibold">Avisar com ({unit})
            <input inputMode="decimal" value={minQty} onChange={(e) => setMinQty(e.target.value)} placeholder="0" className={`${campo} preco`} />
          </label>
        </div>
        <p className="text-base text-tinta-2">Quando chegar no “avisar com”, o ingrediente aparece como <b className="text-manga-escura">Acabando</b>.</p>
        {confirma && usos > 0 && <p className="text-base font-semibold text-goiabada">Ele sai da receita de {usos} prato{usos > 1 ? "s" : ""}.</p>}
        {erro && <p role="alert" className="font-semibold text-goiabada">{erro}</p>}
      </div>
    </Sheet>
  );
}

function ReporSheet({ ing, onClose, onMexer }: { ing: Ingrediente; onClose: () => void; onMexer: (delta: number) => Promise<unknown> }) {
  const [valor, setValor] = useState("");
  const [modo, setModo] = useState<"entrou" | "saiu">("entrou");
  const [salvando, setSalvando] = useState(false);
  const n = num(valor);
  const ok = n > 0;
  const depois = ok ? Math.max(0, ing.qty + (modo === "entrou" ? n : -n)) : ing.qty;
  const sugestoes = ing.unit === "un" ? [6, 12, 24] : ing.unit === "g" || ing.unit === "ml" ? [250, 500, 1000] : [1, 5, 10];

  async function salvar() {
    if (!ok) return;
    setSalvando(true);
    await onMexer(modo === "entrou" ? n : -n);
    setSalvando(false);
  }

  return (
    <Sheet open onClose={onClose} title={ing.name}
      rodape={<button onClick={salvar} disabled={!ok || salvando} className={`${botaoManga} w-full`}>{salvando ? "Salvando…" : modo === "entrou" ? "Somar no estoque" : "Tirar do estoque"}</button>}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-1 rounded-[14px] bg-white p-1">
          {([["entrou", "Chegou mercadoria"], ["saiu", "Perdeu ou estragou"]] as const).map(([v, t]) => (
            <button key={v} type="button" onClick={() => setModo(v)} aria-pressed={modo === v}
              className={`rounded-[10px] px-2 py-2.5 font-display text-sm font-bold transition active:scale-95 sm:text-base ${modo === v ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>{t}</button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5 font-semibold">Quanto ({NOME_UNIDADE[ing.unit]})
          <div className="flex items-center gap-2">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-white">{modo === "entrou" ? <Plus className="size-5" /> : <Minus className="size-5" />}</span>
            <input autoFocus inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0" className={`${campo} preco`}
              onKeyDown={(e) => e.key === "Enter" && salvar()} />
          </div>
        </label>
        <div className="flex flex-wrap gap-2">
          {sugestoes.map((s) => (
            <button key={s} type="button" onClick={() => setValor(txt(s))} className={botaoBranco}>{modo === "entrou" ? "+" : "−"}{qtdTexto(s)} {ing.unit}</button>
          ))}
        </div>
        <div className="flex items-baseline justify-between rounded-[16px] bg-white p-4">
          <span className="text-base text-tinta-2">Tem {qtdTexto(ing.qty)} {ing.unit}. Fica com</span>
          <span className="preco font-display text-3xl font-extrabold tracking-[-0.02em]">{qtdTexto(depois)} <span className="text-base text-tinta-2">{ing.unit}</span></span>
        </div>
      </div>
    </Sheet>
  );
}

type Linha = { ingredientId: string; qty: string };

function ReceitaSheet({ prato, ingredientes, demo, onClose, onSalvar }: {
  prato: MenuItem; ingredientes: Ingrediente[]; demo: boolean; onClose: () => void; onSalvar: (r: LinhaReceita[]) => Promise<unknown>;
}) {
  const porId = new Map(ingredientes.map((i) => [i.id, i]));
  const [linhas, setLinhas] = useState<Linha[]>(() => {
    const atuais = (prato.receita ?? []).filter((l) => porId.has(l.ingredientId)).map((l) => ({ ingredientId: l.ingredientId, qty: txt(l.qty) }));
    return atuais.length ? atuais : [{ ingredientId: "", qty: "" }];
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const muda = (k: number, p: Partial<Linha>) => setLinhas((ls) => ls.map((l, i) => (i === k ? { ...l, ...p } : l)));

  async function salvar() {
    const cheias = linhas.filter((l) => l.ingredientId || l.qty.trim());
    for (const l of cheias) {
      if (!l.ingredientId) return setErro("Escolha o ingrediente de cada linha");
      if (!(num(l.qty) > 0)) return setErro(`${porId.get(l.ingredientId)?.name}: diga quanto vai numa porção`);
    }
    const ids = cheias.map((l) => l.ingredientId);
    if (new Set(ids).size !== ids.length) return setErro("Um ingrediente apareceu duas vezes");
    setErro(null); setSalvando(true);
    await onSalvar(cheias.map((l) => ({ ingredientId: l.ingredientId, qty: num(l.qty) })));
    setSalvando(false);
  }

  // quantas porções dá pra fazer com o estoque de agora
  const porcoes = (() => {
    const validas = linhas.filter((l) => porId.has(l.ingredientId) && num(l.qty) > 0);
    if (!validas.length) return null;
    return Math.min(...validas.map((l) => Math.floor(porId.get(l.ingredientId)!.qty / num(l.qty) + 1e-9)));
  })();

  return (
    <Sheet open onClose={onClose} title={prato.name}
      rodape={demo ? undefined : <button onClick={salvar} disabled={salvando} className={`${botaoManga} w-full`}>{salvando ? "Salvando…" : "Salvar receita"}</button>}>
      <div className="flex flex-col gap-3">
        <p className="text-base text-tinta-2">Quanto de cada ingrediente vai em <b className="text-jabuticaba">uma porção</b>. Variações e adicionais não entram na conta.</p>
        <ul className="flex flex-col gap-2">
          {linhas.map((l, k) => {
            const g = porId.get(l.ingredientId);
            return (
              <li key={k} className="flex items-center gap-2">
                <select value={l.ingredientId} disabled={demo} onChange={(e) => muda(k, { ingredientId: e.target.value })} aria-label="Ingrediente"
                  className={`${campo} min-w-0 flex-1 py-2.5 text-base`}>
                  <option value="">Escolha…</option>
                  {ingredientes.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
                <input inputMode="decimal" value={l.qty} disabled={demo} onChange={(e) => muda(k, { qty: e.target.value })} aria-label="Quanto"
                  placeholder="0" className={`${campo} preco w-20 py-2.5 text-base sm:w-24`} />
                <span className="w-7 shrink-0 text-base font-semibold text-tinta-2">{g?.unit ?? ""}</span>
                {!demo && (
                  <button type="button" onClick={() => setLinhas((ls) => (ls.length > 1 ? ls.filter((_, i) => i !== k) : [{ ingredientId: "", qty: "" }]))}
                    aria-label="Tirar linha" className="shrink-0 rounded-[10px] p-2 text-tinta-2 transition hover:bg-white hover:text-goiabada active:scale-90">
                    <X className="size-5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {!demo && linhas.length < MAX_LINHAS_RECEITA && (
          <button type="button" onClick={() => setLinhas((ls) => [...ls, { ingredientId: "", qty: "" }])} className={`${botaoBranco} self-start`}>
            <Plus className="size-5" /> Ingrediente
          </button>
        )}
        {porcoes !== null && (
          <p className={`rounded-[14px] px-4 py-3 text-base font-semibold ${porcoes > 0 ? "bg-white" : "bg-[#f7dde4] text-goiabada"}`}>
            {porcoes > 0 ? `Com o estoque de agora dá pra fazer ${porcoes} porç${porcoes > 1 ? "ões" : "ão"}.` : "Com o estoque de agora não sai nenhuma porção."}
          </p>
        )}
        {erro && <p role="alert" className="font-semibold text-goiabada">{erro}</p>}
      </div>
    </Sheet>
  );
}
