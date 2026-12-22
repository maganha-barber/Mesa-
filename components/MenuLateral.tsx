"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PanelLeftClose, PanelLeftOpen, type LucideIcon } from "lucide-react";
import { Acento, Logo } from "@/components/Marca";

export interface ItemMenu<K extends string = string> { k: K; nome: string; Icone: LucideIcon; n?: number }
export interface AcaoMenu { nome: string; /** nome de uma palavra, pra caber embaixo do ícone */ curto?: string; Icone: LucideIcon; href?: string; onClick?: () => void; destaque?: boolean }

const CHAVE = "mesai:menu";
/** Vale o que a pessoa escolheu neste aparelho; sem escolha, tablet deitado começa só com os ícones. */
function comecaFechado() {
  try {
    const v = localStorage.getItem(CHAVE);
    if (v) return v === "fechado";
  } catch { /* sem armazenamento: vai pelo tamanho da tela */ }
  return window.innerWidth < 1280;
}

/** Menu do painel e do admin: coluna na esquerda no computador, barra que rola pro lado no celular. */
export function MenuLateral<K extends string>({ titulo, inicio, grupos, ativo, onIr, acoes, email }: {
  titulo: string; inicio: string; grupos: { nome?: string; itens: ItemMenu<K>[] }[]; ativo: K; onIr: (k: K) => void; acoes: AcaoMenu[]; email?: string;
}) {
  const [fechado, setFechado] = useState(comecaFechado);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    // no celular a barra rola pro lado: deixa a seção aberta à vista
    const item = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (item) nav.current?.scrollTo({ left: item.offsetLeft - 60 });
  }, [ativo]);
  function alternar() {
    setFechado(!fechado);
    try { localStorage.setItem(CHAVE, fechado ? "aberto" : "fechado"); } catch { /* só não lembra */ }
  }
  // com muitas ações, elas viram uma fila de ícones: o menu inteiro cabe num notebook
  const emFila = acoes.length > 3;
  const some = fechado ? "lg:hidden" : "";
  const linha = `flex shrink-0 items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 font-semibold transition lg:py-2 lg:[@media(max-height:740px)]:py-1.5 ${fechado ? "lg:justify-center lg:px-0" : ""}`;
  const apagado = "text-white/85 hover:bg-jabuticaba-2 hover:text-white";

  return (
    <aside className={`nao-imprime sticky top-0 z-30 flex flex-col bg-jabuticaba text-white lg:h-svh lg:shrink-0 lg:overflow-y-auto lg:[scrollbar-width:none] ${fechado ? "lg:w-[4.75rem]" : "lg:w-60"}`}>
      <div className="flex shrink-0 items-center gap-3 px-5 pt-3 lg:pb-2 lg:pt-5">
        <Link href={inicio} aria-label="Início" className={some}><Logo className="text-[1.9rem]" /></Link>
        <button onClick={alternar} aria-label="Recolher menu" title="Recolher menu" className={`-mr-2 ml-auto rounded-[10px] p-2 text-white/70 transition hover:bg-jabuticaba-2 hover:text-white max-lg:hidden ${some}`}><PanelLeftClose className="size-5" /></button>
        {fechado && <Link href={inicio} aria-label="Início" className="mx-auto max-lg:hidden"><Acento className="w-9 text-manga" /></Link>}
        <span className={`min-w-0 truncate font-display text-lg font-bold lg:hidden ${titulo.length > 8 ? "max-sm:hidden" : ""}`}>{titulo}</span>
        <span className="ml-auto flex shrink-0 gap-0.5 lg:hidden">
          {acoes.map((a) => <Acao key={a.nome} a={a} className={`rounded-[10px] p-2.5 ${a.destaque ? "bg-manga text-sobre-manga" : ""}`} soIcone />)}
        </span>
      </div>
      <p className={`shrink-0 truncate px-5 pb-3 font-display text-lg font-bold max-lg:hidden ${some}`} title={titulo}>{titulo}</p>

      <nav ref={nav} aria-label="Seções" className="no-scrollbar relative flex gap-1 overflow-x-auto px-3 py-2.5 lg:shrink-0 lg:flex-col lg:overflow-visible lg:py-0">
        {grupos.map((g, i) => (
          <div key={g.nome ?? i} className={`flex gap-1 lg:flex-col ${i ? "lg:mt-3" : ""}`}>
            {g.nome && <p className={`px-3.5 text-sm text-white/55 max-lg:hidden [@media(max-height:740px)]:hidden ${some}`}>{g.nome}</p>}
            {g.itens.map(({ k, nome, Icone, n }) => (
              <a key={k} href={`#${k}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onIr(k); }}
                aria-current={ativo === k ? "page" : undefined} title={fechado ? nome : undefined}
                className={`relative ${linha} ${ativo === k ? "bg-white text-jabuticaba" : apagado}`}>
                <Icone className="size-[1.2rem] shrink-0" /> <span className={`whitespace-nowrap ${fechado ? "lg:sr-only" : ""}`}>{nome}</span>
                {!!n && <span className={`preco ml-auto min-w-6 rounded-[7px] bg-manga px-1.5 text-center text-sm font-bold text-sobre-manga ${fechado ? "lg:absolute lg:right-0 lg:top-0 lg:min-w-5 lg:px-1 lg:text-xs" : ""}`}>{n}</span>}
              </a>
            ))}
          </div>
        ))}
      </nav>

      <div className="mt-auto shrink-0 space-y-1 px-3 pb-4 pt-4 max-lg:hidden">
        {email && <p className={`truncate px-3.5 pb-1 text-sm text-white/60 ${some}`} title={email}>{email}</p>}
        {(emFila && !fechado ? acoes.filter((a) => a.destaque !== undefined) : acoes).map((a) => (
          <Acao key={a.nome} a={a} soIcone={fechado} className={`${linha} w-full ${a.destaque ? "bg-manga text-sobre-manga hover:bg-manga-hover" : apagado}`} />
        ))}
        {emFila && !fechado && (
          <div className="flex gap-1 pt-1">
            {acoes.filter((a) => a.destaque === undefined).map((a) => <Acao key={a.nome} a={a} soIcone={false} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[12px] py-2 text-xs font-semibold transition ${apagado}`} />)}
          </div>
        )}
        {fechado && <button onClick={alternar} aria-label="Abrir o menu" title="Abrir o menu" className={`${linha} w-full ${apagado}`}><PanelLeftOpen className="size-[1.2rem]" /></button>}
      </div>
    </aside>
  );
}

function Acao({ a, className, soIcone }: { a: AcaoMenu; className: string; soIcone: boolean }) {
  const dentro = <><a.Icone className="size-[1.2rem] shrink-0" /> {!soIcone && <span>{a.curto ?? a.nome}</span>}</>;
  const comum = { className, "aria-label": soIcone ? a.nome : undefined, title: soIcone ? a.nome : undefined };
  return a.href ? <Link href={a.href} {...comum}>{dentro}</Link> : <button type="button" onClick={a.onClick} {...comum}>{dentro}</button>;
}
