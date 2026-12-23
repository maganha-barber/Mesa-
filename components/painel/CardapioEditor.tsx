"use client";
import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, ImagePlus, Pencil, Play, Plus, ScanLine, Search, Trash2 } from "lucide-react";
import { FotoPrato } from "@/components/FotoPrato";
import { Sheet } from "@/components/Sheet";
import { Pagination, usePagination } from "@/components/Pagination";
import { Acento } from "@/components/Marca";
import { api } from "@/lib/client";
import { brl, type Category, type MenuItem, type PanelView } from "@/lib/types";
import { precoInicial, SEM_OPCOES, temOpcoes, type GrupoOpcoes, type OpcoesPrato } from "@/lib/opcoes";
import { Bloco, OpcoesEditor } from "./OpcoesEditor";
import { centavos } from "@/lib/lerCardapio";
import { EscanearCardapio } from "./EscanearCardapio";
import { VideoAjuda } from "./VideoAjuda";
import { noCardapio, type Cardapio } from "@/lib/rodizio";

const PARTES_VIDEO = [["Começo", 0], ["Tirar a foto", 10.4], ["Conferir", 28.5], ["Foto do prato", 54.2], ["Criar na mão", 62.3]] as const;

/** Nome vazio, grupo sem opção: avisa antes de mandar pro servidor. */
function conferirOpcoes(o: OpcoesPrato): string | null {
  if (o.variants.some((v) => !v.name.trim())) return `Dê nome a cada ${o.variantLabel.toLowerCase() || "variação"}`;
  if (o.variants.length === 1) return `Com uma ${o.variantLabel.toLowerCase() || "variação"} só, é melhor usar o preço normal do prato`;
  for (const g of o.groups) {
    if (!g.name.trim()) return "Dê nome a cada grupo de escolha";
    if (g.options.some((x) => !x.name.trim())) return `${g.name}: dê nome a cada opção`;
    if (!g.repetir && g.min > g.options.length) return `${g.name}: pede ${g.min} mas só tem ${g.options.length} opções`;
  }
  return null;
}

type Rascunho = { id?: string; categoryId: string; name: string; description: string; preco: string; photo: string; opcoes: OpcoesPrato };

const precoTexto = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** Comprime no navegador: lado maior até 1400px, WebP. Foto de celular de 5 MB vira ~200 KB. */
export async function comprimir(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const escala = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Não deu pra ler a foto"))), "image/webp", 0.82));
}

export function CardapioEditor({ data, slug, refresh, onToggle }: {
  data: PanelView; slug: string; refresh: () => void; onToggle: (id: string, available: boolean) => void;
}) {
  const url = `/api/painel/${slug}`;
  const demo = data.restaurant.isDemo;
  const [video, setVideo] = useState(false);
  const [cat, setCat] = useState<string>("todas");
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<Rascunho | null>(null);
  const [categoriasAbertas, setCategoriasAbertas] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  const [feito, setFeito] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // os dois cardápios: o que a mesa vê à la carte e o que vê no rodízio
  const [qual, setQual] = useState<"tudo" | Cardapio>("tudo");
  const temRodizio = !!data.restaurant.rodizio?.on || data.items.some((i) => i.rodizio !== "nao");

  const catName = new Map(data.categories.map((c) => [c.id, c.name]));
  const termo = busca.trim().toLowerCase();
  const list = useMemo(
    () => data.items.filter((i) => (cat === "todas" || i.categoryId === cat) && (qual === "tudo" || noCardapio(i, qual)) && (!termo || i.name.toLowerCase().includes(termo))),
    [data.items, cat, termo, qual],
  );
  const pag = usePagination(list);

  async function acao(body: Record<string, unknown>) {
    setErro(null);
    try { await api(url, body); refresh(); return true; } catch (e) { setErro((e as Error).message); return false; }
  }

  const novo = () => setEditando({
    categoryId: cat !== "todas" ? cat : data.categories[0]?.id ?? "", name: "", description: "", preco: "", photo: "", opcoes: SEM_OPCOES,
  });
  const editar = (i: MenuItem) => setEditando({
    id: i.id, categoryId: i.categoryId, name: i.name, description: i.description, preco: precoTexto(i.priceCents), photo: i.photo,
    opcoes: { variantLabel: i.variantLabel, variants: i.variants, groups: i.groups, rodizio: i.rodizio },
  });

  return (
    <>
      {demo && (
        <p className="mb-5 flex items-center gap-3 rounded-[16px] bg-[#fff3d6] px-5 py-4 text-base">
          <Acento className="w-6 shrink-0 text-manga-escura" />
          Esse é o restaurante de exemplo: dá pra marcar prato como esgotado, mas criar e editar só na sua casa.
        </p>
      )}
      {erro && <p role="alert" className="mb-5 rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold text-white">{erro}</p>}

      {feito && <p role="status" className="mb-5 rounded-[12px] bg-[#d5efdf] px-4 py-3 text-base font-semibold text-[#14532d]">{feito}</p>}
      {escaneando && <EscanearCardapio data={data} slug={slug} onClose={() => setEscaneando(false)} onPronto={(m) => { setEscaneando(false); setFeito(m); setCat("todas"); setBusca(""); refresh(); }} />}

      <Sheet open={video} onClose={() => setVideo(false)} title="Como criar o cardápio" largo>
        <VideoAjuda arquivo="escanear-cardapio" descricao="Como escanear o cardápio de papel e criar os pratos" partes={PARTES_VIDEO} />
      </Sheet>

      {/* Barra: busca, categorias e prato novo */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex min-w-0 flex-1 basis-60 items-center gap-2 rounded-[12px] bg-white px-4 py-3 focus-within:ring-2 focus-within:ring-jabuticaba">
          <Search className="size-5 shrink-0 text-tinta-2" />
          <input value={busca} onChange={(e) => { setBusca(e.target.value); pag.setPage(1); }} placeholder="Buscar prato"
            className="w-full min-w-0 bg-transparent text-lg outline-none placeholder:text-tinta-2/70" />
        </label>
        <button onClick={() => setCategoriasAbertas(true)} disabled={demo}
          className="rounded-[12px] bg-white px-4 py-3 font-display text-base font-bold transition hover:bg-loucca-2 active:scale-95 disabled:opacity-40">
          Categorias
        </button>
        <button onClick={() => { setFeito(null); setEscaneando(true); }} disabled={demo}
          className="flex items-center gap-2 rounded-[12px] bg-white px-4 py-3 font-display text-base font-bold transition hover:bg-loucca-2 active:scale-95 disabled:opacity-40">
          <ScanLine className="size-5" /> Escanear cardápio
        </button>
        <button onClick={() => setVideo(true)}
          className="flex items-center gap-2 rounded-[12px] bg-white px-4 py-3 font-display text-base font-bold transition hover:bg-loucca-2 active:scale-95">
          <Play className="size-5" /> Ver o vídeo
        </button>
        <button onClick={novo} disabled={demo || data.categories.length === 0}
          className="flex items-center gap-2 rounded-[12px] bg-manga px-5 py-3 font-display text-base font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-95 disabled:opacity-40">
          <Plus className="size-5" strokeWidth={3} /> Novo prato
        </button>
      </div>

      {temRodizio && (
        <div role="tablist" aria-label="Qual cardápio" className="mb-3 grid grid-cols-3 gap-1 rounded-[14px] bg-white p-1 sm:w-fit">
          {([["tudo", "Tudo"], ["carta", "Cardápio à la carte"], ["rodizio", "Cardápio do rodízio"]] as const).map(([v, t]) => (
            <button key={v} role="tab" aria-selected={qual === v} onClick={() => { setQual(v); pag.setPage(1); }}
              className={`rounded-[10px] px-3 py-2.5 font-display text-sm font-bold leading-tight transition active:scale-95 sm:px-5 sm:text-base ${qual === v ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>
              {t} <span className={`preco font-sans text-sm font-semibold ${qual === v ? "text-white/70" : "text-tinta-2"}`}>{v === "tudo" ? data.items.length : data.items.filter((i) => noCardapio(i, v)).length}</span>
            </button>
          ))}
        </div>
      )}
      <div className="no-scrollbar mb-5 flex gap-1 overflow-x-auto">
        {[{ id: "todas", name: "Todas" }, ...data.categories].map((c) => {
          const n = c.id === "todas" ? data.items.length : data.items.filter((i) => i.categoryId === c.id).length;
          return (
            <button key={c.id} onClick={() => { setCat(c.id); pag.setPage(1); }}
              className={`flex shrink-0 items-center gap-2 rounded-[12px] px-4 py-2 font-display text-base font-bold transition active:scale-95 ${cat === c.id ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>
              {cat === c.id && <Acento className="w-5 text-manga" />}
              {c.name}
              <span className={`preco text-sm ${cat === c.id ? "text-white/70" : "text-tinta-2"}`}>{n}</span>
            </button>
          );
        })}
      </div>

      {data.items.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-[20px] bg-white p-8">
          <Acento className="w-12 text-manga" />
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.02em]">O cardápio está vazio</h2>
          <p className="max-w-lg text-lg text-tinta-2">
            Tem o cardápio no papel? Tire uma foto e o Mesaí cadastra os pratos e os preços pra você conferir. Ou crie um por um. O vídeo ali em cima mostra como.
          </p>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => { setFeito(null); setEscaneando(true); }} disabled={demo}
              className="flex items-center gap-2 rounded-[12px] bg-manga px-5 py-3.5 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-95">
              <ScanLine className="size-5" /> Escanear cardápio
            </button>
            <button onClick={data.categories.length ? novo : () => setCategoriasAbertas(true)}
              className="flex items-center gap-2 rounded-[12px] bg-loucca-2 px-5 py-3.5 font-display text-lg font-bold transition hover:bg-loucca-3 active:scale-95">
              <Plus className="size-5" strokeWidth={3} /> {data.categories.length ? "Criar prato" : "Criar categoria"}
            </button>
          </div>
        </div>
      ) : list.length === 0 ? (
        <p className="rounded-[16px] bg-white p-6 text-lg text-tinta-2">Nenhum prato com esse filtro.</p>
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-2">
          {pag.items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 rounded-[16px] bg-white p-2 pr-3 sm:gap-4 sm:pr-4">
              <button onClick={() => !demo && editar(i)} disabled={demo} aria-label={`Editar ${i.name}`}
                className="relative size-16 shrink-0 overflow-hidden rounded-[12px] sm:size-[72px]">
                <FotoPrato photo={i.photo} name={i.name} alt="" sizes="72px" tamanho="mini" className={i.available ? "" : "grayscale"} />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><span className="truncate font-display text-lg font-bold leading-tight">{i.name}</span>{i.semEstoque && <span className="shrink-0 rounded-[6px] bg-[#f7dde4] px-1.5 text-sm font-semibold text-goiabada">sem estoque</span>}</div>
                <div className="truncate text-base text-tinta-2">{catName.get(i.categoryId)} · <span className="preco font-bold text-jabuticaba">{i.variants.length > 1 ? "a partir de " : ""}{brl(precoInicial(i))}</span>{i.rodizio !== "nao" && <span className="ml-1.5 rounded-[6px] bg-[#fff3d6] px-1.5 text-sm text-manga-escura">{i.rodizio === "so" ? "só rodízio" : "nos dois"}</span>}{temOpcoes(i) && <span className="ml-1.5 rounded-[6px] bg-loucca-2 px-1.5 text-sm">{[i.variants.length && `${i.variants.length} ${(i.variantLabel || "opção").toLowerCase()}s`, i.groups.length && `${i.groups.length} escolha${i.groups.length > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}</span>}</div>
              </div>
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-base font-semibold">
                <span className={`hidden sm:inline ${i.available ? "text-jabuticaba" : "text-goiabada"}`}>{i.available ? "Tem" : "Esgotou"}</span>
                <input type="checkbox" role="switch" aria-label={`${i.name} disponível`} checked={i.available} onChange={(e) => onToggle(i.id, e.target.checked)} className="peer sr-only" />
                <span className="relative h-7 w-12 rounded-full bg-goiabada transition peer-checked:bg-jabuticaba after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5 peer-checked:after:bg-manga peer-focus-visible:ring-2 peer-focus-visible:ring-manga" />
              </label>
              {!demo && (
                <button onClick={() => editar(i)} aria-label={`Editar ${i.name}`}
                  className="shrink-0 rounded-[12px] p-2.5 text-tinta-2 transition hover:bg-loucca hover:text-jabuticaba active:scale-90">
                  <Pencil className="size-5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination {...pag} />

      {editando && (
        <PratoSheet key={editando.id ?? "novo"} inicial={editando} categorias={data.categories} slug={slug} outros={data.items.filter((x) => x.id !== editando.id)}
          onClose={() => setEditando(null)}
          onSalvar={async (item, id) => (await acao(id ? { action: "itemUpdate", id, item } : { action: "itemCreate", item })) && setEditando(null)}
          onApagar={async (id) => (await acao({ action: "itemDelete", id })) && setEditando(null)} />
      )}
      <CategoriasSheet open={categoriasAbertas} onClose={() => setCategoriasAbertas(false)} categorias={data.categories}
        itens={data.items} acao={acao} />
    </>
  );
}

function PratoSheet({ inicial, categorias, slug, outros, onClose, onSalvar, onApagar }: {
  inicial: Rascunho; categorias: Category[]; slug: string; outros: MenuItem[]; onClose: () => void;
  onSalvar: (item: Record<string, unknown>, id?: string) => Promise<unknown>; onApagar: (id: string) => Promise<unknown>;
}) {
  const [r, setR] = useState(inicial);
  const [subindo, setSubindo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [confirmaApagar, setConfirmaApagar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const trava = useRef(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const vs = r.opcoes.variants;
  // Com tamanhos/sabores, o preço do prato é o menor deles ("a partir de").
  const preco = vs.length ? Math.min(...vs.map((v) => v.priceCents)) : centavos(r.preco);

  async function escolherFoto(file: File | undefined) {
    if (!file) return;
    setErro(null);
    setSubindo(true);
    try {
      const blob = file.type === "image/webp" && file.size < 600_000 ? file : await comprimir(file);
      const form = new FormData();
      form.append("foto", new File([blob], "foto.webp", { type: blob.type || "image/webp" }));
      const res = await fetch(`/api/painel/${slug}/foto`, { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Não deu pra subir a foto");
      setR((x) => ({ ...x, photo: json.url }));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSubindo(false);
      if (arquivo.current) arquivo.current.value = "";
    }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    if (!r.name.trim()) return setErro("Dê um nome pro prato");
    if (!Number.isFinite(preco)) return setErro("Coloque o preço, por exemplo 32,90");
    const furo = conferirOpcoes(r.opcoes);
    if (furo) return setErro(furo);
    trava.current = true;
    setSalvando(true);
    setErro(null);
    await onSalvar({ categoryId: r.categoryId, name: r.name, description: r.description, priceCents: preco, photo: r.photo, opcoes: r.opcoes }, r.id);
    trava.current = false;
    setSalvando(false);
  }

  const campo = "mt-2 w-full rounded-[12px] border-2 border-loucca-3 bg-white px-4 py-3 font-sans text-lg font-normal outline-none placeholder:text-tinta-2/70 focus:border-jabuticaba";
  const rodape = (
    <div>
      {erro && <p role="alert" className="mb-3 rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold text-white">{erro}</p>}
      <div className="flex flex-wrap items-center gap-3">
        {r.id && (confirmaApagar ? (
          <span className="flex items-center gap-2 text-base">
            Apagar mesmo?
            <button type="button" onClick={() => onApagar(r.id!)} className="rounded-[10px] bg-goiabada px-3 py-2 font-display font-bold text-white">Apagar</button>
            <button type="button" onClick={() => setConfirmaApagar(false)} className="px-2 py-2 font-semibold">Não</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmaApagar(true)}
            className="flex items-center gap-2 rounded-[12px] px-3 py-3 font-semibold text-goiabada transition hover:bg-[#f7dde4]">
            <Trash2 className="size-5" /> Apagar
          </button>
        ))}
        <button form="form-prato" disabled={salvando || subindo}
          className="ml-auto flex min-w-48 flex-1 items-center justify-between gap-3 rounded-[12px] bg-manga px-5 py-3.5 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:opacity-60 sm:flex-none">
          <span>{salvando ? "Salvando…" : r.id ? "Salvar" : "Criar prato"}</span>
          {Number.isFinite(preco) && preco > 0 && <span className="preco">{vs.length > 1 ? "a partir de " : ""}{brl(preco)}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <Sheet open largo onClose={onClose} title={r.id ? "Editar prato" : "Novo prato"} rodape={rodape}>
      <form id="form-prato" onSubmit={salvar} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <Bloco titulo="O prato" texto="Foto, nome e o que vem nele. É o que o cliente vê no cardápio.">
            {/* Foto: toca pra escolher */}
            <div className="grid grid-cols-[120px_1fr] items-center gap-4">
              <button type="button" onClick={() => arquivo.current?.click()} disabled={subindo}
                className="group relative aspect-[4/3] overflow-hidden rounded-[14px] bg-loucca-2 ring-2 ring-loucca-3 transition hover:ring-jabuticaba">
                {r.photo || r.name ? <FotoPrato photo={r.photo} name={r.name || "?"} alt="" sizes="120px" tamanho="mini" /> : null}
                <span className={`absolute inset-0 flex items-center justify-center bg-jabuticaba/50 text-white transition ${r.photo && !subindo ? "opacity-0 group-hover:opacity-100" : ""}`}>
                  {subindo ? <span className="text-sm font-semibold">Subindo…</span> : <ImagePlus className="size-7" />}
                </span>
              </button>
              <div className="text-base">
                <p className="font-display font-bold">Foto</p>
                <p className="text-tinta-2">De cima ou de lado, com luz boa. A gente diminui sozinho.</p>
                <div className="mt-1.5 flex gap-3">
                  <button type="button" onClick={() => arquivo.current?.click()} className="font-semibold underline-offset-4 hover:underline">{r.photo ? "Trocar" : "Escolher foto"}</button>
                  {r.photo && <button type="button" onClick={() => setR({ ...r, photo: "" })} className="text-goiabada underline-offset-4 hover:underline">Tirar</button>}
                </div>
              </div>
              <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => escolherFoto(e.target.files?.[0])} />
            </div>

            <label className="mt-5 block font-display text-base font-bold">Nome
              <input required maxLength={80} value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="Ex.: Poke de salmão" className={campo} />
            </label>
            <label className="mt-4 block font-display text-base font-bold">Descrição <span className="font-sans text-sm font-normal text-tinta-2">(opcional)</span>
              <textarea maxLength={240} rows={2} value={r.description} onChange={(e) => setR({ ...r, description: e.target.value })}
                placeholder="O que vem, tamanho, pra quantas pessoas" className={`${campo} resize-none`} />
            </label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block font-display text-base font-bold">Categoria
                <select value={r.categoryId} onChange={(e) => setR({ ...r, categoryId: e.target.value })} className={campo}>
                  {categorias.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              {vs.length ? (
                <div className="font-display text-base font-bold">Preço
                  <p className="mt-2 rounded-[12px] bg-loucca-2 px-4 py-3.5 font-sans text-base font-normal text-tinta-2">
                    Cada {r.opcoes.variantLabel.toLowerCase() || "opção"} tem o seu, logo abaixo.
                  </p>
                </div>
              ) : (
                <label className="block font-display text-base font-bold">Preço
                  <span className="mt-2 flex items-center rounded-[12px] border-2 border-loucca-3 bg-white px-4 focus-within:border-jabuticaba">
                    <span className="preco text-lg text-tinta-2">R$</span>
                    <input required inputMode="decimal" value={r.preco} onChange={(e) => setR({ ...r, preco: e.target.value.replace(/[^\d,.]/g, "").slice(0, 10) })}
                      onBlur={() => Number.isFinite(preco) && setR((x) => ({ ...x, preco: precoTexto(preco) }))}
                      placeholder="0,00" className="preco w-full bg-transparent px-2 py-3 text-lg font-bold outline-none" />
                  </span>
                </label>
              )}
            </div>
            {/* rodízio: só aparece pra mesa quando a casa liga o rodízio (Cardápio → Rodízio) */}
            <fieldset className="mt-4">
              <legend className="font-display text-base font-bold">Em qual cardápio aparece</legend>
              <div role="radiogroup" className="mt-2 grid grid-cols-3 gap-1 rounded-[14px] bg-loucca-2 p-1">
                {([["nao", "Só à la carte", "Cobra sempre"], ["inclui", "Nos dois", "Grátis no rodízio"], ["so", "Só no rodízio", "Não vende avulso"]] as const).map(([v, t, d]) => {
                  const ativo = (r.opcoes.rodizio ?? "nao") === v;
                  return (
                    <button key={v} type="button" role="radio" aria-checked={ativo} onClick={() => setR((x) => ({ ...x, opcoes: { ...x.opcoes, rodizio: v } }))}
                      className={`rounded-[10px] px-2 py-2 text-center transition active:scale-95 ${ativo ? "bg-jabuticaba text-white" : "hover:bg-loucca-3"}`}>
                      <span className="block font-display text-base font-bold leading-tight">{t}</span>
                      <span className={`block text-xs ${ativo ? "text-white/75" : "text-tinta-2"}`}>{d}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </Bloco>

          <OpcoesEditor valor={r.opcoes} onChange={(opcoes) => setR((x) => ({ ...x, opcoes }))} outros={outros} />
        </div>

        {/* Prévia ao vivo: o prato como aparece pro cliente no tablet */}
        <aside className="hidden lg:block">
          <div className="sticky top-0 pt-4">
            <p className="mb-2 flex items-center gap-2 font-display text-base font-bold"><Eye className="size-4" /> Como o cliente vê</p>
            <Previa r={r} preco={preco} />
          </div>
        </aside>
      </form>
    </Sheet>
  );
}

/** O prato como sai no tablet: foto, preço, tamanhos e cada grupo com a regra escrita. */
function Previa({ r, preco }: { r: Rascunho; preco: number }) {
  const { variants, groups, variantLabel } = r.opcoes;
  const item = { ...r, priceCents: Number.isFinite(preco) ? preco : 0, variants, groups, variantLabel } as unknown as MenuItem;
  const inicial = precoInicial(item);
  const regra = (g: GrupoOpcoes) => g.min === 0 ? `Opcional · até ${g.max}` : g.min === g.max ? `Obrigatório · ${g.min}` : `Obrigatório · ${g.min} a ${g.max}`;
  return (
    <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_18px_40px_-26px_rgba(58,18,48,0.5)] ring-1 ring-loucca-3">
      <div className="relative aspect-[16/10] bg-loucca-2">
        {(r.photo || r.name) && <FotoPrato photo={r.photo} name={r.name || "?"} alt="" sizes="300px" />}
      </div>
      <div className="max-h-[52svh] overflow-y-auto p-4">
        <p className="font-display text-xl font-extrabold leading-tight">{r.name || "Nome do prato"}</p>
        {r.description && <p className="mt-1 text-sm text-tinta-2">{r.description}</p>}
        {variants.length > 0 && (
          <div className="mt-4">
            <p className="flex items-center justify-between font-display text-base font-bold">{variantLabel || "Tamanho"} <span className="rounded-[6px] bg-loucca-2 px-1.5 py-0.5 font-sans text-xs">Obrigatório</span></p>
            <ul className="mt-1.5 space-y-1">
              {variants.map((v) => (
                <li key={v.id} className={`flex items-center gap-2 rounded-[10px] bg-loucca px-2.5 py-2 text-sm ${v.available ? "" : "opacity-40"}`}>
                  <span className="size-4 rounded-full ring-2 ring-loucca-3" />
                  <span className="flex-1 truncate">{v.name || "…"}</span>
                  <span className="preco font-bold">{v.available ? brl(v.priceCents) : "esgotou"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {groups.map((g) => (
          <div key={g.id} className="mt-4">
            <p className="flex items-center justify-between gap-2 font-display text-base font-bold"><span className="truncate">{g.name || "Grupo"}</span> <span className="shrink-0 rounded-[6px] bg-loucca-2 px-1.5 py-0.5 font-sans text-xs">{regra(g)}</span></p>
            <ul className="mt-1.5 space-y-1">
              {g.options.map((o) => (
                <li key={o.id} className={`flex items-center gap-2 rounded-[10px] bg-loucca px-2.5 py-2 text-sm ${o.available ? "" : "opacity-40"}`}>
                  <span className={`size-4 ring-2 ring-loucca-3 ${g.max === 1 && !g.repetir ? "rounded-full" : "rounded-[4px]"}`} />
                  <span className="flex-1 truncate">{o.name || "…"}</span>
                  {o.priceCents > 0 && <span className="preco text-tinta-2">+{brl(o.priceCents)}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="mt-4 flex items-center justify-between rounded-[12px] bg-manga px-3.5 py-3 font-display font-bold">
          Adicionar <span className="preco">{variants.length > 1 ? "a partir de " : ""}{brl(inicial)}</span>
        </div>
      </div>
    </div>
  );
}

function CategoriasSheet({ open, onClose, categorias, itens, acao }: {
  open: boolean; onClose: () => void; categorias: Category[]; itens: MenuItem[];
  acao: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [nova, setNova] = useState("");
  const [nomes, setNomes] = useState<Record<string, string>>({});
  const contagem = (id: string) => itens.filter((i) => i.categoryId === id).length;

  return (
    <Sheet open={open} onClose={onClose} title="Categorias">
      <p className="text-base text-tinta-2">A ordem daqui é a ordem do cardápio no tablet.</p>
      <ul className="mt-4 space-y-2">
        {categorias.map((c, k) => {
          const nome = nomes[c.id] ?? c.name;
          const mudou = nome.trim() !== c.name;
          return (
            <li key={c.id} className="flex items-center gap-2 rounded-[14px] bg-white p-2">
              <div className="flex flex-col">
                <button aria-label={`Subir ${c.name}`} disabled={k === 0} onClick={() => acao({ action: "categoryMove", id: c.id, dir: -1 })}
                  className="rounded-[8px] p-1 transition hover:bg-loucca disabled:opacity-25"><ArrowUp className="size-4" /></button>
                <button aria-label={`Descer ${c.name}`} disabled={k === categorias.length - 1} onClick={() => acao({ action: "categoryMove", id: c.id, dir: 1 })}
                  className="rounded-[8px] p-1 transition hover:bg-loucca disabled:opacity-25"><ArrowDown className="size-4" /></button>
              </div>
              <input value={nome} maxLength={40} aria-label="Nome da categoria" onChange={(e) => setNomes({ ...nomes, [c.id]: e.target.value })}
                className="min-w-0 flex-1 rounded-[10px] bg-loucca px-3 py-2.5 font-display text-lg font-bold outline-none focus:ring-2 focus:ring-jabuticaba" />
              {mudou ? (
                <button onClick={async () => { if (await acao({ action: "categoryRename", id: c.id, name: nome })) setNomes((n) => { const resto = { ...n }; delete resto[c.id]; return resto; }); }}
                  className="rounded-[10px] bg-jabuticaba px-3 py-2.5 font-display font-bold text-white">Salvar</button>
              ) : (
                <span className="preco w-16 text-right text-sm text-tinta-2">{contagem(c.id)} {contagem(c.id) === 1 ? "prato" : "pratos"}</span>
              )}
              <button aria-label={`Apagar ${c.name}`} disabled={contagem(c.id) > 0} title={contagem(c.id) > 0 ? "Mova ou apague os pratos antes" : "Apagar"}
                onClick={() => acao({ action: "categoryDelete", id: c.id })}
                className="rounded-[10px] p-2.5 text-goiabada transition hover:bg-[#f7dde4] disabled:text-tinta-2/30 disabled:hover:bg-transparent"><Trash2 className="size-5" /></button>
            </li>
          );
        })}
      </ul>
      <form onSubmit={async (e) => { e.preventDefault(); if (nova.trim() && (await acao({ action: "categoryCreate", name: nova }))) setNova(""); }}
        className="mt-4 flex gap-2">
        <input value={nova} onChange={(e) => setNova(e.target.value)} maxLength={40} placeholder="Nova categoria (ex.: Temakis)"
          className="min-w-0 flex-1 rounded-[12px] border-2 border-loucca-3 bg-white px-4 py-3 text-lg outline-none focus:border-jabuticaba" />
        <button disabled={!nova.trim()} className="flex items-center gap-2 rounded-[12px] bg-manga px-4 font-display font-bold text-jabuticaba disabled:opacity-40">
          <Plus className="size-5" strokeWidth={3} /> Criar
        </button>
      </form>
    </Sheet>
  );
}
