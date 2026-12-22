"use client";
import { useEffect, useRef, useState } from "react";
import { BoasVindas } from "@/components/BoasVindas";
import { BOAS_VINDAS_PADRAO, type TextosBoasVindas } from "@/lib/boasVindas";
import type { Restaurant } from "@/lib/types";
import { comprimir } from "./CardapioEditor";

/** A primeira tela que o cliente vê na mesa: tudo editável (foto, textos, botão, QR), com a tela de verdade ao lado em miniatura. */
export function BoasVindasCard({ slug, restaurant, onSalvar }: {
  slug: string; restaurant: Restaurant;
  onSalvar: (info: { name: string; coverPhoto: string; tagline: string; address: string; hours: string; boasVindas: TextosBoasVindas }) => Promise<boolean>;
}) {
  const inicial = restaurant.boasVindas ?? BOAS_VINDAS_PADRAO;
  const [nome, setNome] = useState(restaurant.name);
  const [foto, setFoto] = useState(restaurant.coverPhoto);
  const [frase, setFrase] = useState(restaurant.tagline);
  const [endereco, setEndereco] = useState(restaurant.address);
  const [horario, setHorario] = useState(restaurant.hours);
  const [txt, setTxt] = useState<TextosBoasVindas>(inicial);
  const [subindo, setSubindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0.4);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setEscala(el.clientWidth / 1180));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const mudou = nome.trim() !== restaurant.name || foto !== restaurant.coverPhoto || frase !== restaurant.tagline || endereco !== restaurant.address
    || horario !== restaurant.hours || JSON.stringify(txt) !== JSON.stringify(inicial);
  const muda = <K extends keyof TextosBoasVindas>(k: K, v: TextosBoasVindas[K]) => setTxt((x) => ({ ...x, [k]: v }));

  async function escolher(file: File | undefined) {
    if (!file) return;
    setErro(null); setSubindo(true);
    try {
      const blob = file.type === "image/webp" && file.size < 600_000 ? file : await comprimir(file);
      const form = new FormData();
      form.append("foto", new File([blob], "fundo.webp", { type: blob.type || "image/webp" }));
      const res = await fetch(`/api/painel/${slug}/foto`, { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Não deu pra subir a foto");
      setFoto(json.url);
    } catch (e) { setErro((e as Error).message); }
    finally { setSubindo(false); if (arquivo.current) arquivo.current.value = ""; }
  }

  const campo = "mt-1.5 w-full rounded-[12px] bg-loucca px-4 py-3 font-sans text-lg font-normal outline-none focus:ring-2 focus:ring-jabuticaba";
  const rotulo = "block font-display text-base font-bold";
  const dica = "mt-1 block font-sans text-sm font-normal text-tinta-2";
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!restaurant.isDemo) onSalvar({ name: nome.trim(), coverPhoto: foto, tagline: frase, address: endereco, hours: horario, boasVindas: txt }); }}
      className="mb-6 grid gap-6 rounded-[20px] bg-white p-5 sm:p-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="min-w-0">
        <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Boas-vindas da mesa</h2>
        <p className="text-base text-tinta-2">A primeira tela que o cliente vê ao sentar. Mude a foto e qualquer texto: a prévia ao lado mostra como fica no tablet.</p>

        <label className={`${rotulo} mt-6`}>Nome do restaurante
          <input value={nome} maxLength={80} required minLength={2} disabled={restaurant.isDemo} onChange={(e) => setNome(e.target.value)} className={campo} />
          <span className={dica}>Aparece no cardápio, no painel e nas cobranças. Os QR das mesas continuam os mesmos.</span>
        </label>

        <h3 className="mt-6 font-display text-lg font-extrabold">Foto de fundo</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input ref={arquivo} type="file" accept="image/*" className="hidden" onChange={(e) => escolher(e.target.files?.[0])} />
          <button type="button" onClick={() => arquivo.current?.click()} disabled={subindo || restaurant.isDemo}
            className="rounded-[12px] bg-jabuticaba px-4 py-2.5 font-display font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95 disabled:opacity-60">
            {subindo ? "Subindo a foto…" : foto ? "Trocar a foto" : "Escolher a foto"}
          </button>
          {foto && <button type="button" onClick={() => setFoto("")} className="rounded-[12px] px-4 py-2.5 font-display font-bold text-tinta-2 hover:bg-loucca-2">Tirar a foto</button>}
        </div>
        <p className="mt-1 text-sm text-tinta-2">O salão, a fachada ou um prato bonito. Foto deitada fica melhor.</p>
        {erro && <p className="mt-2 text-base font-semibold text-goiabada">{erro}</p>}
        <label className={`${rotulo} mt-4`}>Escurecer a foto: {txt.escuro}%
          <input type="range" min={20} max={90} step={5} value={txt.escuro} onChange={(e) => muda("escuro", Number(e.target.value))} className="mt-2 w-full accent-jabuticaba" />
          <span className={dica}>Mais escuro deixa o texto mais fácil de ler.</span>
        </label>

        <h3 className="mt-6 font-display text-lg font-extrabold">Textos</h3>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <label className={rotulo}>Saudação
            <input value={txt.saudacao} maxLength={40} onChange={(e) => muda("saudacao", e.target.value)} placeholder="Seja bem-vindo ao" className={campo} />
          </label>
          <label className={rotulo}>Nome em destaque
            <input value={txt.titulo} maxLength={60} onChange={(e) => muda("titulo", e.target.value)} placeholder={nome || restaurant.name} className={campo} />
            <span className={dica}>Vazio usa o nome da casa.</span>
          </label>
          <label className={`${rotulo} sm:col-span-2`}>Frase embaixo do nome
            <input value={frase} maxLength={80} onChange={(e) => setFrase(e.target.value)} placeholder="Ex.: Sushi bar · rodízio e à la carte" className={campo} />
          </label>
          <label className={`${rotulo} sm:col-span-2`}>Texto de apresentação
            <textarea value={txt.texto} maxLength={220} rows={3} onChange={(e) => muda("texto", e.target.value)} className={`${campo} resize-none`} />
          </label>
          <label className={rotulo}>Texto do botão
            <input value={txt.botao} maxLength={28} onChange={(e) => muda("botao", e.target.value)} placeholder="Ver o cardápio" className={campo} />
          </label>
          <label className={rotulo}>Pergunta do rodízio
            <input value={txt.pergunta} maxLength={50} onChange={(e) => muda("pergunta", e.target.value)} placeholder="Como vocês vão pedir?" className={campo} />
            <span className={dica}>Aparece depois do botão, se o rodízio estiver ligado.</span>
          </label>
          <label className={rotulo}>Endereço
            <input value={endereco} maxLength={120} onChange={(e) => setEndereco(e.target.value)} placeholder="Rua, número · cidade" className={campo} />
          </label>
          <label className={rotulo}>Horário
            <input value={horario} maxLength={80} onChange={(e) => setHorario(e.target.value)} placeholder="Ex.: Ter a dom, 11h30 às 23h" className={campo} />
          </label>
        </div>
        <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-[12px] bg-loucca px-4 py-3 font-display text-base font-bold">
          <input type="checkbox" checked={txt.qr} onChange={(e) => muda("qr", e.target.checked)} className="size-5 accent-jabuticaba" />
          Mostrar o QR da mesa no tablet (pra pedir também pelo celular)
        </label>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {restaurant.isDemo
            ? <p className="text-base font-semibold text-tinta-2">No restaurante de exemplo não dá pra salvar. Crie a sua casa pra editar.</p>
            : <button disabled={subindo || !mudou} className="rounded-[12px] bg-manga px-5 py-3 font-display text-lg font-bold text-jabuticaba transition hover:bg-manga-hover active:scale-95 disabled:opacity-50">Salvar boas-vindas</button>}
          <button type="button" onClick={() => setTxt({ ...BOAS_VINDAS_PADRAO })} className="rounded-[12px] px-4 py-3 font-display font-bold text-tinta-2 transition hover:bg-loucca-2">Voltar os textos padrão</button>
        </div>
      </div>

      {/* prévia: a tela de verdade, em miniatura (1180×820, o tamanho de um iPad deitado) */}
      <div className="min-w-0 xl:sticky xl:top-4 xl:self-start">
        <p className="mb-2 font-display text-lg font-extrabold">Como fica no tablet</p>
        <div ref={caixa} className="relative w-full overflow-hidden rounded-[16px] bg-jabuticaba" style={{ aspectRatio: "1180 / 820" }}>
          <div className="absolute left-0 top-0 origin-top-left" style={{ width: 1180, height: 820, transform: `scale(${escala})` }}>
            <BoasVindas previa nome={nome || restaurant.name} tagline={frase} capa={foto} endereco={endereco} horario={horario} mesa={4}
              rodizio={restaurant.rodizio?.on ? restaurant.rodizio : null} textos={txt} onCarta={() => {}} onRodizio={() => {}} />
          </div>
        </div>
        <p className="mt-2 text-sm text-tinta-2">Toque em “{txt.botao}” na prévia pra ver a pergunta do rodízio.</p>
      </div>
    </form>
  );
}
