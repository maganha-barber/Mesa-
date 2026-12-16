"use client";
import { useState } from "react";
import Image from "next/image";
import { Check, Palette, Plus, RotateCcw, ShoppingBag, Sparkles } from "lucide-react";
import { Acento } from "@/components/Marca";
import { brl, type MenuItem } from "@/lib/types";
import { contraste, corValida, mesmoTema, paleta, TEMA_MESAI, TEMAS_PRONTOS, variaveis, type Tema } from "@/lib/tema";

/** O dono escolhe as cores do cardápio da mesa e vê na hora como fica. */
export function CoresCardapio({ tema, nome, itens, isDemo, onSalvar }: {
  tema: Tema | null; nome: string; itens: MenuItem[]; isDemo: boolean;
  onSalvar: (tema: Tema | null) => Promise<boolean>;
}) {
  const [rascunho, setRascunho] = useState<Tema>(tema ?? TEMA_MESAI);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const mudou = !mesmoTema(rascunho, tema);
  const p = paleta(rascunho);

  async function salvar(t: Tema | null) {
    setSalvando(true);
    const ok = await onSalvar(t && mesmoTema(t, null) ? null : t);
    setSalvando(false);
    if (ok) { setSalvo(true); setTimeout(() => setSalvo(false), 2200); }
  }

  return (
    <section aria-labelledby="cores-titulo" className="mb-6 grid gap-5 rounded-[24px] bg-white p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        <h2 id="cores-titulo" className="flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-[-0.02em]">
          <Palette className="size-6 text-manga-escura" /> Cores do cardápio
        </h2>
        <p className="mt-1 max-w-xl text-base text-tinta-2">
          Deixe o cardápio da mesa com a cara da sua casa. Escolha duas cores: a principal vai nos fundos escuros e no texto, a de destaque nos botões.
        </p>

        <p className="mt-6 font-display text-lg font-bold">Comece por uma pronta</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {TEMAS_PRONTOS.map(({ nome: n, tema: t }) => {
            const ativo = mesmoTema(t, rascunho);
            return (
              <button key={n} type="button" onClick={() => setRascunho(t)} aria-pressed={ativo}
                className={`flex items-center gap-2.5 rounded-[14px] p-2 pr-3 text-left transition active:scale-95 ${ativo ? "bg-jabuticaba text-white" : "bg-loucca hover:bg-loucca-2"}`}>
                <span aria-hidden className="relative h-9 w-12 shrink-0 overflow-hidden rounded-[10px]" style={{ background: t.principal }}>
                  <span className="absolute bottom-1.5 right-1.5 h-3 w-5 -skew-x-12 rounded-[3px]" style={{ background: t.destaque }} />
                </span>
                <span className="truncate font-display text-base font-bold">{n}</span>
              </button>
            );
          })}
        </div>

        <p className="mt-6 font-display text-lg font-bold">Ou use as cores exatas da sua marca</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Seletor rotulo="Principal" dica="Fundos escuros e texto" valor={rascunho.principal} onMuda={(principal) => setRascunho({ ...rascunho, principal })} />
          <Seletor rotulo="Destaque" dica="Botões e o que está ativo" valor={rascunho.destaque} onMuda={(destaque) => setRascunho({ ...rascunho, destaque })} />
        </div>

        {(p.ajustouPrincipal || p.ajustouDestaque) && (
          <p className="mt-4 flex items-start gap-2.5 rounded-[14px] bg-[#fff3d6] px-4 py-3 text-base">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-manga-escura" />
            <span>
              {p.ajustouPrincipal && "A principal ficou um pouco mais escura pra dar pra ler o cardápio. "}
              {p.ajustouDestaque && "O destaque ficou um pouco mais claro pra aparecer em cima da principal. "}
              A prévia já mostra como vai ficar.
            </span>
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" disabled={isDemo || !mudou || salvando} onClick={() => salvar(rascunho)}
            className="flex items-center gap-2 rounded-[12px] bg-jabuticaba px-5 py-3 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95 disabled:opacity-40">
            {salvo ? <><Check className="size-5" /> Salvo</> : salvando ? "Salvando…" : "Salvar as cores"}
          </button>
          {mudou && (
            <button type="button" onClick={() => setRascunho(tema ?? TEMA_MESAI)} className="rounded-[12px] px-4 py-3 font-display font-bold text-tinta-2 transition hover:bg-loucca-2">
              Desfazer
            </button>
          )}
          {tema && !isDemo && (
            <button type="button" disabled={salvando} onClick={() => { setRascunho(TEMA_MESAI); salvar(null); }}
              className="flex items-center gap-2 rounded-[12px] px-4 py-3 font-display font-bold text-tinta-2 transition hover:bg-loucca-2">
              <RotateCcw className="size-4" /> Voltar pras cores do Mesaí
            </button>
          )}
          {isDemo && <p className="text-base text-tinta-2">No exemplo dá pra testar à vontade. Pra salvar, crie a sua casa.</p>}
        </div>
      </div>

      <Previa tema={rascunho} nome={nome} itens={itens} />
    </section>
  );
}

function Seletor({ rotulo, dica, valor, onMuda }: { rotulo: string; dica: string; valor: string; onMuda: (v: string) => void }) {
  const [texto, setTexto] = useState(valor);
  const [ultimo, setUltimo] = useState(valor);
  // quando a cor muda por fora (tema pronto), o campo de texto acompanha
  if (valor !== ultimo) { setUltimo(valor); setTexto(valor); }
  return (
    <div className="flex items-center gap-3 rounded-[16px] bg-loucca p-3">
      <label className="relative size-14 shrink-0 cursor-pointer overflow-hidden rounded-[12px] ring-2 ring-white" style={{ background: valor }}>
        <input type="color" value={valor} onChange={(e) => onMuda(e.target.value.toLowerCase())} aria-label={`Escolher a cor ${rotulo.toLowerCase()}`}
          className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </label>
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-bold leading-tight">{rotulo}</p>
        <p className="text-sm text-tinta-2">{dica}</p>
      </div>
      <input value={texto} maxLength={7} spellCheck={false} aria-label={`Código da cor ${rotulo.toLowerCase()}`}
        onChange={(e) => {
          const v = ("#" + e.target.value.replace(/[^0-9a-f]/gi, "")).slice(0, 7).toLowerCase();
          setTexto(v);
          if (corValida(v)) onMuda(v);
        }}
        className="preco w-[5.5rem] rounded-[10px] bg-white px-2.5 py-2 text-center text-base font-bold uppercase outline-none focus:ring-2 focus:ring-jabuticaba" />
    </div>
  );
}

/** Um pedaço da tela da mesa com as cores escolhidas (as variáveis valem só aqui dentro). */
function Previa({ tema, nome, itens }: { tema: Tema; nome: string; itens: MenuItem[] }) {
  const v = variaveis(tema);
  const dois = itens.filter((i) => i.available).slice(0, 2);
  const nota = contraste(v["--color-sobre-manga"], v["--color-manga"]);
  return (
    <div className="min-w-0">
      <p className="mb-2 font-display text-lg font-bold">Como fica na mesa</p>
      <div style={v as React.CSSProperties} className="overflow-hidden rounded-[22px] bg-loucca text-tinta ring-1 ring-black/5" aria-label="Prévia do cardápio" role="img">
        <div className="bg-jabuticaba px-4 pb-4 pt-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-display text-xl font-extrabold tracking-[-0.02em]">{nome}</p>
            <span className="flex shrink-0 items-center gap-1.5 rounded-[10px] bg-white px-2.5 py-1 font-display text-sm font-bold text-jabuticaba">
              <Acento className="w-4 text-manga" /> Mesa 4
            </span>
          </div>
          <div className="mt-3 flex gap-1.5">
            <span className="rounded-[10px] bg-manga px-3 py-1.5 font-display text-sm font-bold text-sobre-manga">Pratos</span>
            <span className="rounded-[10px] px-3 py-1.5 font-display text-sm font-bold text-white/85">Bebidas</span>
            <span className="rounded-[10px] px-3 py-1.5 font-display text-sm font-bold text-white/85">Doces</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 p-3">
          {(dois.length ? dois : [null, null]).map((i, k) => (
            <div key={i?.id ?? k} className="overflow-hidden rounded-[14px] bg-white">
              <div className="relative aspect-[4/3] bg-loucca-2">
                {i?.photo && <Image src={i.photo} alt="" fill sizes="160px" className="object-cover" />}
              </div>
              <div className="p-2.5">
                <p className="truncate font-display text-base font-bold">{i?.name ?? (k ? "Suco natural" : "Prato da casa")}</p>
                <p className="truncate text-xs text-tinta-2">{i?.description || "Descrição do prato"}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="preco text-sm font-bold">{brl(i?.priceCents ?? (k ? 1200 : 4890))}</span>
                  <span className="grid size-7 place-items-center rounded-[8px] bg-manga text-sobre-manga"><Plus className="size-4" /></span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="px-3 pb-3">
          <span className="flex items-center justify-between rounded-[12px] bg-manga px-4 py-2.5 font-display font-bold text-sobre-manga">
            <span className="flex items-center gap-2"><ShoppingBag className="size-4" /> Meu pedido · 2</span>
            <span className="preco">{brl(6090)}</span>
          </span>
        </div>
      </div>
      <p className="mt-2 text-sm text-tinta-2">
        Leitura dos botões: {nota >= 7 ? "ótima" : "boa"} · o texto em cima do destaque fica {v["--color-sobre-manga"] === "#ffffff" ? "branco" : v["--color-sobre-manga"] === "#141414" ? "preto" : "na cor principal"} sozinho.
      </p>
    </div>
  );
}
