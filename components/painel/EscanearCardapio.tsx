"use client";
/**
 * Foto do cardápio de papel → pratos cadastrados. A leitura roda no aparelho do dono (lib/fotoCardapio.ts) e nada é
 * gravado antes de ele conferir a lista. Sem IA e sem custo por uso.
 */
import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Plus, ScanLine, Trash2, TriangleAlert, X } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { usePopup } from "@/components/Popup";
import { api } from "@/lib/client";
import { centavos, chaveDoNome, lerCardapio } from "@/lib/lerCardapio";
import type { PanelView } from "@/lib/types";

type Linha = { id: number; vai: boolean; categoria: string; nome: string; descricao: string; preco: string; conferir: boolean; jaTem: boolean };
type Foto = { arquivo: File; url: string };
const MAX_FOTOS = 8, MAX_PRATOS = 200;
const texto = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));
const semNome = "Outros";
const campo = "w-full min-w-0 rounded-[10px] border-2 border-loucca-3 bg-white px-3 py-2 outline-none focus:border-jabuticaba";
const precoRuim = (l: Linha) => !(centavos(l.preco) > 0);

export function EscanearCardapio({ data, slug, onClose, onPronto }: { data: PanelView; slug: string; onClose: () => void; onPronto: (msg: string) => void }) {
  const popup = usePopup();
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [lendo, setLendo] = useState<{ foto: number; parte: number } | null>(null);
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const camera = useRef<HTMLInputElement>(null), galeria = useRef<HTMLInputElement>(null);
  const parar = useRef<AbortController | null>(null);
  const urls = useRef<string[]>([]);
  const seq = useRef(0);
  useEffect(() => () => { parar.current?.abort(); urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);

  const existentes = new Set(data.items.map((i) => chaveDoNome(i.name)));
  const nomesCategorias = [...new Set([...data.categories.map((c) => c.name), ...(linhas ?? []).map((l) => l.categoria)])].filter(Boolean);

  function escolher(lista: FileList | null) {
    if (!lista?.length) return;
    const novas = [...lista].slice(0, MAX_FOTOS - fotos.length).map((arquivo) => ({ arquivo, url: URL.createObjectURL(arquivo) }));
    urls.current.push(...novas.map((n) => n.url));
    setFotos((f) => [...f, ...novas]);
    setErro(fotos.length + lista.length > MAX_FOTOS ? `Até ${MAX_FOTOS} fotos por vez.` : null);
  }

  async function ler() {
    const c = (parar.current = new AbortController());
    setErro(null);
    setLendo({ foto: 0, parte: 0 });
    try {
      const { lerFotos } = await import("@/lib/fotoCardapio");
      const paginas = await lerFotos(fotos.map((f) => f.arquivo), (foto, parte) => setLendo({ foto, parte }), c.signal);
      let ultima = "";
      const vistos = new Set<string>();
      const lidos = paginas.flatMap((p) => lerCardapio(p).map((x) => {
        ultima = x.categoria || ultima; // a segunda página continua a categoria da primeira
        return { ...x, categoria: ultima };
      })).filter((x) => { const k = `${x.categoria}|${chaveDoNome(x.nome)}|${x.precoCents}`; return vistos.has(k) ? false : (vistos.add(k), true); }).slice(0, MAX_PRATOS);
      if (!lidos.length) throw new Error("Não achei nenhum prato com preço. Tente uma foto mais de perto, reta e com luz boa.");
      const iguais = new Map(data.categories.map((k) => [chaveDoNome(k.name), k.name]));
      setLinhas(lidos.map((x) => {
        const jaTem = existentes.has(chaveDoNome(x.nome));
        return { id: seq.current++, vai: !jaTem, categoria: iguais.get(chaveDoNome(x.categoria)) ?? (x.categoria || semNome), nome: x.nome, descricao: x.descricao, preco: texto(x.precoCents), conferir: x.conferir, jaTem };
      }));
    } catch (e) {
      if (!c.signal.aborted) setErro((e as Error).message || "Não deu pra ler a foto. Tente de novo.");
    } finally {
      setLendo(null);
    }
  }

  const muda = (id: number, m: Partial<Linha>) => { setErro(null); setLinhas((ls) => ls!.map((l) => (l.id === id ? { ...l, ...m } : l))); };
  const renomear = (de: string, para: string) => setLinhas((ls) => ls!.map((l) => (l.categoria === de ? { ...l, categoria: para } : l)));
  const novo = (categoria: string) => setLinhas((ls) => {
    const fim = ls!.findLastIndex((l) => l.categoria === categoria);
    return ls!.toSpliced(fim + 1, 0, { id: seq.current++, vai: true, categoria, nome: "", descricao: "", preco: "", conferir: false, jaTem: false });
  });

  const vao = (linhas ?? []).filter((l) => l.vai);
  const duvidas = vao.filter((l) => l.conferir || precoRuim(l)).length;

  async function salvar() {
    const falta = vao.find((l) => !l.nome.trim() || precoRuim(l));
    if (falta) {
      setErro(falta.nome.trim() ? `Coloque o preço de ${falta.nome}, ou desmarque.` : "Tem prato sem nome. Preencha ou apague.");
      document.getElementById(`lido-${falta.id}`)?.scrollIntoView({ block: "center" });
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const r = await api<{ criados: number; pulados: number }>(`/api/painel/${slug}`, {
        action: "cardapioImportar",
        itens: vao.map((l) => ({ categoria: l.categoria.trim() || semNome, name: l.nome, description: l.descricao, priceCents: centavos(l.preco) })),
      });
      onPronto(`${r.criados} ${r.criados === 1 ? "prato cadastrado" : "pratos cadastrados"}.${r.pulados ? ` ${r.pulados} já ${r.pulados === 1 ? "existia" : "existiam"} e ficou como estava.` : ""} Agora é só pôr as fotos.`);
    } catch (e) {
      setErro((e as Error).message);
      setSalvando(false);
    }
  }
  async function fechar() {
    if (salvando) return;
    if (linhas && !(await popup.confirmar("Sair sem cadastrar?", { texto: "A lista que você conferiu se perde.", ok: "Sair", perigo: true }))) return;
    onClose();
  }

  const aviso = erro && <p role="alert" className="mb-3 rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold text-white">{erro}</p>;
  const botao = "rounded-[12px] bg-manga px-5 py-3.5 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:opacity-50";
  const parte = lendo ? (lendo.foto + lendo.parte) / fotos.length : 0;

  return (
    <>
      <Sheet open largo={!!linhas} onClose={fechar} title={linhas ? "Confira antes de cadastrar" : "Escanear o cardápio"}
        rodape={linhas ? (
          <>
            {aviso}
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 text-base text-tinta-2">{duvidas ? `${duvidas} pra olhar com calma` : "Tudo preenchido"}</p>
              <button onClick={salvar} disabled={salvando || !vao.length} className={`${botao} max-sm:w-full`}>{salvando ? "Cadastrando…" : `Cadastrar ${vao.length} ${vao.length === 1 ? "prato" : "pratos"}`}</button>
            </div>
          </>
        ) : undefined}>
        {!linhas ? (
          <div>
            {aviso}
            {lendo ? (
              <div role="status" className="py-6">
                <p className="font-display text-xl font-bold">{fotos.length > 1 ? `Lendo a foto ${lendo.foto + 1} de ${fotos.length}` : "Lendo o cardápio"}</p>
                <div className="mt-4 h-3 overflow-hidden rounded-full bg-loucca-3"><div className="h-full origin-left bg-jabuticaba transition-transform duration-300" style={{ transform: `scaleX(${Math.max(0.03, parte)})` }} /></div>
                <p className="mt-3 text-tinta-2">Leva alguns segundos por foto. Na primeira vez demora um pouco mais.</p>
                <button onClick={() => parar.current?.abort()} className="mt-4 rounded-[12px] bg-loucca-2 px-5 py-3 font-display font-bold hover:bg-loucca-3">Parar</button>
              </div>
            ) : (
              <>
                <p className="text-lg text-tinta-2">Tire uma foto do cardápio de papel. O Mesaí separa as categorias, os pratos e os preços, e você confere antes de cadastrar.</p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <button onClick={() => camera.current?.click()} className="flex items-center gap-3 rounded-[14px] bg-white p-4 text-left font-display text-lg font-bold transition hover:bg-loucca-2 active:scale-[0.98] lg:hidden"><Camera className="size-6" /> Tirar foto</button>
                  <button onClick={() => galeria.current?.click()} className="flex items-center gap-3 rounded-[14px] bg-white p-4 text-left font-display text-lg font-bold transition hover:bg-loucca-2 active:scale-[0.98] lg:col-span-2"><ImagePlus className="size-6" /> Escolher fotos</button>
                </div>
                <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { escolher(e.target.files); e.target.value = ""; }} />
                <input ref={galeria} type="file" accept="image/*" multiple hidden onChange={(e) => { escolher(e.target.files); e.target.value = ""; }} />
                {fotos.length > 0 && (
                  <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
                    {fotos.map((f, i) => (
                      <li key={f.url} className="relative aspect-[3/4] overflow-hidden rounded-[12px] bg-loucca-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.url} alt={`Foto ${i + 1}`} className="size-full object-cover" />
                        <button onClick={() => setFotos((x) => x.filter((y) => y !== f))} aria-label={`Tirar a foto ${i + 1}`} className="absolute right-1.5 top-1.5 rounded-full bg-jabuticaba p-2 text-white"><X className="size-4" /></button>
                      </li>
                    ))}
                  </ul>
                )}
                <ul className="mt-5 list-disc space-y-1 pl-5 text-tinta-2">
                  <li>De perto e reta, uma página por foto.</li>
                  <li>Com luz boa e sem reflexo.</li>
                  <li>Letra desenhada ou escrita à mão costuma sair errada.</li>
                </ul>
                <button onClick={ler} disabled={!fotos.length} className={`${botao} mt-6 flex w-full items-center justify-center gap-2`}><ScanLine className="size-5" /> Ler o cardápio</button>
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="min-w-0">
              <p className="text-tinta-2">Compare com o papel e corrija o que saiu errado. O que estiver desmarcado não entra.</p>
              <datalist id="categorias-lidas">{nomesCategorias.map((n) => <option key={n} value={n} />)}</datalist>
              {[...new Set(linhas.map((l) => l.categoria))].map((cat) => (
                <Grupo key={`${linhas.find((l) => l.categoria === cat)!.id}-${cat}`} nome={cat} onNome={(n) => renomear(cat, n)} onNovo={() => novo(cat)}>
                  {linhas.filter((l) => l.categoria === cat).map((l) => {
                    const olhar = l.vai && (l.conferir || precoRuim(l));
                    return (
                      <li key={l.id} id={`lido-${l.id}`} className={`rounded-[14px] bg-white p-3 ring-2 ${olhar ? "ring-manga" : "ring-transparent"} ${l.vai ? "" : "opacity-60"}`}>
                        <div className="flex items-center gap-2 sm:gap-2.5">
                          <input type="checkbox" checked={l.vai} onChange={(e) => muda(l.id, { vai: e.target.checked })} aria-label={`Cadastrar ${l.nome || "prato"}`} className="size-5 shrink-0 accent-jabuticaba" />
                          <input value={l.nome} maxLength={80} onChange={(e) => muda(l.id, { nome: e.target.value, conferir: false })} placeholder="Nome do prato" aria-label="Nome do prato" className={`${campo} flex-1 font-bold`} />
                          <button onClick={() => setLinhas((ls) => ls!.filter((x) => x.id !== l.id))} aria-label={`Apagar ${l.nome || "prato"}`} className="shrink-0 rounded-[10px] p-2 text-goiabada hover:bg-loucca-2"><Trash2 className="size-5" /></button>
                        </div>
                        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_6rem] gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_6rem] sm:pl-[30px]">
                          <input value={l.descricao} maxLength={240} onChange={(e) => muda(l.id, { descricao: e.target.value })} placeholder="Descrição (opcional)" aria-label={`Descrição de ${l.nome || "prato"}`} className={`${campo} max-sm:col-span-2`} />
                          <CampoCategoria key={l.categoria} valor={l.categoria} onMuda={(categoria) => muda(l.id, { categoria })} />
                          <input value={l.preco} inputMode="decimal" onChange={(e) => muda(l.id, { preco: e.target.value.replace(/[^\d,.]/g, "").slice(0, 10), conferir: false })} placeholder="0,00" aria-label={`Preço de ${l.nome || "prato"}`} aria-invalid={l.vai && precoRuim(l)} className={`${campo} preco text-right font-bold`} />
                        </div>
                        {(olhar || l.jaTem) && (
                          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm font-semibold sm:pl-[30px]">
                            {olhar && <span className="flex items-center gap-1.5"><TriangleAlert className="size-4 text-manga-escura" /> {precoRuim(l) ? "Falta o preço" : "Confira nome e preço"}</span>}
                            {olhar && !precoRuim(l) && <button onClick={() => muda(l.id, { conferir: false })} className="underline underline-offset-4">Está certo</button>}
                            {l.jaTem && <span className="text-tinta-2">Já tem um prato com esse nome no cardápio</span>}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </Grupo>
              ))}
            </div>
            <div className="max-lg:order-first">
              <div className="flex gap-3 overflow-x-auto lg:sticky lg:top-0 lg:flex-col">
                {fotos.map((f, i) => (
                  <a key={f.url} href={f.url} target="_blank" rel="noopener" aria-label={`Abrir a foto ${i + 1} grande`} className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.url} alt={`Foto ${i + 1} do cardápio`} className="h-32 rounded-[12px] lg:h-auto lg:w-full" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </Sheet>
      {popup.elemento}
    </>
  );
}

/** O nome só troca quando sai do campo: trocar letra por letra juntaria dois grupos no meio da digitação. */
function Grupo({ nome, onNome, onNovo, children }: { nome: string; onNome: (n: string) => void; onNovo: () => void; children: React.ReactNode }) {
  const [v, setV] = useState(nome);
  const sair = () => { const n = v.trim().slice(0, 40) || nome; setV(n); if (n !== nome) onNome(n); };
  return (
    <section className="mt-5">
      <input value={v} maxLength={40} onChange={(e) => setV(e.target.value)} onBlur={sair} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} aria-label="Nome da categoria"
        className="w-full rounded-[10px] border-2 border-transparent bg-transparent py-1 font-display text-2xl font-extrabold tracking-[-0.02em] outline-none hover:border-loucca-3 focus:border-jabuticaba focus:bg-white focus:px-3" />
      <ul className="mt-2 flex flex-col gap-2">{children}</ul>
      <button onClick={onNovo} className="mt-2 flex items-center gap-1.5 rounded-[10px] px-2 py-2 font-semibold hover:bg-loucca-2"><Plus className="size-4" /> Prato que faltou</button>
    </section>
  );
}

function CampoCategoria({ valor, onMuda }: { valor: string; onMuda: (v: string) => void }) {
  const [v, setV] = useState(valor);
  const sair = () => { const n = v.trim().slice(0, 40) || valor; setV(n); if (n !== valor) onMuda(n); };
  return <input list="categorias-lidas" value={v} maxLength={40} onChange={(e) => setV(e.target.value)} onBlur={sair} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} aria-label="Categoria" className={`${campo} text-tinta-2`} />;
}
