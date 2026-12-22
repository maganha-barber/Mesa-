"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Armchair, BellRing, Check, ChefHat, Clock, Flame, Printer, RotateCcw, Trophy, UtensilsCrossed, X } from "lucide-react";
import { Acento } from "@/components/Marca";
import { Pagination, usePagination } from "@/components/Pagination";
import { gruposDaLinha, imprimirComanda, lerImpressao } from "@/lib/comanda";
import { origemDoPedido } from "@/lib/rodizio";
import { brl, mesasOcupadas, MOTIVOS_CANCELAMENTO, NEXT_STATUS, STATUS_LABEL, type Order, type OrderStatus, type Table } from "@/lib/types";
import { minutesAgo } from "./tempo";

const COLUNAS: { status: OrderStatus; titulo: string; curto: string; fundo: string; marca: string; barra: string; vazio: string; Icone: typeof ChefHat }[] = [
  { status: "recebido", titulo: "Novos", curto: "Novos", fundo: "bg-[#fff3d6]", marca: "text-manga-escura", barra: "bg-manga", Icone: BellRing,
    vazio: "Quando uma mesa pedir, o pedido cai aqui com um apito." },
  { status: "preparando", titulo: "No fogo", curto: "No fogo", fundo: "bg-loucca-2", marca: "text-jabuticaba-3", barra: "bg-jabuticaba", Icone: Flame,
    vazio: "Aperte “Começar” num pedido novo e ele vem pra cá." },
  { status: "pronto", titulo: "Prontos pra levar", curto: "Prontos", fundo: "bg-[#f7dde4]", marca: "text-goiabada", barra: "bg-goiabada", Icone: UtensilsCrossed,
    vazio: "Nenhum prato esperando garçom." },
];

/** Depois disso o pedido parado na fila fica vermelho. */
const MIN_ATRASO = 15;
const minutosDesde = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 60000);

export function Pedidos({ slug, orders, tables, comRodizio, soComandas, onStatus }: { slug: string; orders: Order[]; tables: Table[]; comRodizio: boolean; /** tela da cozinha: sem resumo nem entregues */ soComandas: boolean; onStatus: (id: string, s: OrderStatus, reason?: string) => void }) {
  // "Limpar lista" só esconde nesta tela (guarda os ids neste aparelho); os pedidos continuam nas Finanças.
  const chaveLimpos = `mesai:limpos:${slug}`;
  const [limpos, setLimpos] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem(chaveLimpos) ?? "[]")); } catch { return new Set(); }
  });
  const [confirmaLimpar, setConfirmaLimpar] = useState(false);
  const finalizados = orders.filter((o) => (o.status === "entregue" || o.status === "cancelado") && !limpos.has(o.id));
  function limpar() {
    // só os pedidos das últimas 24h importam: o resto nem vem mais do servidor
    const ids = new Set([...orders.filter((o) => o.status === "entregue" || o.status === "cancelado").map((o) => o.id)]);
    localStorage.setItem(chaveLimpos, JSON.stringify([...ids]));
    setLimpos(ids);
    setConfirmaLimpar(false);
  }
  const pag = usePagination(finalizados);
  // no celular cabe uma coluna por vez
  const [coluna, setColuna] = useState<OrderStatus>("recebido");
  const validos = orders.filter((o) => o.status !== "cancelado");
  // Sem dinheiro aqui: a tela da cozinha fica aberta pra equipe toda. Quanto vendeu só em Finanças.
  const naFila = orders.filter((o) => o.status === "recebido" || o.status === "preparando");
  const maisAntigo = naFila.reduce<Order | null>((a, o) => (!a || o.createdAt < a.createdAt ? o : a), null);
  const ocupadas = mesasOcupadas(tables, orders).size;
  const naCozinha = orders.filter((o) => o.status === "recebido" || o.status === "preparando").reduce((s, o) => s + o.lines.reduce((n, l) => n + l.qty, 0), 0);
  const contagem = new Map<string, number>();
  for (const o of validos) for (const l of o.lines) contagem.set(l.name, (contagem.get(l.name) ?? 0) + l.qty);
  const campeao = [...contagem].sort((a, b) => b[1] - a[1])[0];

  return (
    <>
      {/* O dia num olhar */}
      {!soComandas && <section aria-label="Resumo do dia" className="mb-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <div className="relative overflow-hidden rounded-[20px] bg-jabuticaba p-3.5 text-white sm:p-5">
          <Acento className="absolute -right-4 -top-3 w-28 text-jabuticaba-2" />
          <p className="relative text-sm text-white/75 sm:text-base">Pedidos nas últimas 24h</p>
          <p className="preco relative mt-1 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">{validos.length}</p>
          <p className="relative mt-1 text-xs text-white/75 sm:mt-2 sm:text-sm">
            {maisAntigo ? <>O mais antigo na fila: mesa {maisAntigo.tableNumber}, {minutesAgo(maisAntigo.createdAt)}</> : "Ninguém esperando agora"}
          </p>
        </div>
        <Resumo icone={<Armchair className="size-5" />} titulo="Mesas com conta aberta" valor={`${ocupadas}`} detalhe={`de ${tables.length} mesas`} cor="bg-manga" />
        <Resumo icone={<ChefHat className="size-5" />} titulo="Pratos na cozinha" valor={`${naCozinha}`} detalhe={naCozinha ? "entre novos e no fogo" : "cozinha tranquila"} cor="bg-[#f7dde4]" />
        <Resumo icone={<Trophy className="size-5" />} titulo="Mais pedido" valor={campeao ? campeao[0] : "—"} detalhe={campeao ? `${campeao[1]} ${campeao[1] === 1 ? "vez" : "vezes"} hoje` : "ainda sem pedidos"} cor="bg-loucca-2" texto />
      </section>}

      <div role="group" aria-label="Fila" className="mb-3 grid grid-cols-3 gap-1 rounded-[14px] bg-white p-1 sm:hidden">
        {COLUNAS.map((c) => {
          const n = orders.filter((o) => o.status === c.status).length;
          return (
            <button key={c.status} onClick={() => setColuna(c.status)} aria-pressed={coluna === c.status}
              className={`flex items-center justify-center gap-1.5 rounded-[10px] px-1 py-2.5 font-display font-bold ${coluna === c.status ? "bg-jabuticaba text-white" : ""}`}>
              {c.curto} {n > 0 && <span className="preco rounded-[6px] bg-manga px-1.5 text-sm text-sobre-manga">{n}</span>}
            </button>
          );
        })}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {COLUNAS.map((col) => {
          const list = orders.filter((o) => o.status === col.status).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return (
            <section key={col.status} className={`min-w-0 rounded-[22px] p-3 ${col.fundo} ${coluna === col.status ? "" : "max-sm:hidden"}`}>
              <h2 className="mb-3 flex items-center gap-2 px-2 pt-1 font-display text-2xl font-extrabold tracking-[-0.02em]">
                <Acento className={`w-6 ${col.marca}`} /> {col.titulo}
                <span className={`preco ml-auto grid min-w-9 place-items-center rounded-[10px] px-2 py-0.5 text-lg ${list.length ? `${col.barra} ${col.status === "recebido" ? "text-jabuticaba" : "text-white"}` : "bg-white/60 text-tinta-2"}`}>{list.length}</span>
              </h2>
              <div className="space-y-3">
                {list.length === 0 && (
                  <div className="flex flex-col items-center gap-3 rounded-[16px] bg-white/55 px-6 py-10 text-center">
                    <span className={`grid size-12 place-items-center rounded-full bg-white ${col.marca}`}><col.Icone className="size-6" /></span>
                    <p className="max-w-56 text-base text-tinta-2">{col.vazio}</p>
                  </div>
                )}
                <ListaDaColuna list={list} barra={col.barra} comRodizio={comRodizio} onStatus={onStatus} onImprimir={(o) => imprimirComanda(o, lerImpressao(slug).papel)} />
              </div>
            </section>
          );
        })}
      </div>

      {!soComandas && <section className="mt-10">
        <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold tracking-[-0.02em]">
          <Acento className="w-6 text-jabuticaba-3" /> Entregues e cancelados
          {finalizados.length > 0 && <span className="preco ml-1 text-lg text-tinta-2">{finalizados.length}</span>}
          {finalizados.length > 0 && (confirmaLimpar ? (
            <span className="ml-auto flex items-center gap-2 font-sans text-base font-normal tracking-normal">
              Limpar a lista? Continua tudo nas Finanças.
              <button onClick={limpar} className="rounded-[10px] bg-jabuticaba px-3 py-2 font-display font-bold text-white">Limpar</button>
              <button onClick={() => setConfirmaLimpar(false)} className="px-2 py-2 font-semibold">Não</button>
            </span>
          ) : (
            <button onClick={() => setConfirmaLimpar(true)}
              className="ml-auto flex items-center gap-2 rounded-[12px] bg-white px-3.5 py-2 font-sans text-base font-semibold tracking-normal transition hover:bg-loucca-2 active:scale-95">
              <RotateCcw className="size-4" /> Limpar lista
            </button>
          ))}
        </h2>
        {finalizados.length === 0 ? (
          <p className="mt-2 text-base text-tinta-2">Os pedidos entregues e cancelados aparecem aqui, 10 por página. O histórico completo fica em Finanças.</p>
        ) : (
          <>
            <ul className="mt-3 space-y-1.5">
              {pag.items.map((o) => (
                <li key={o.id} className="flex items-center gap-4 rounded-[14px] bg-white px-3 py-2.5 text-base">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-[10px] font-display text-lg font-extrabold ${o.status === "cancelado" ? "bg-loucca-2 text-tinta-2" : "bg-jabuticaba text-white"}`}>{o.tableNumber}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.lines.map((l) => `${l.qty}× ${l.name}${l.variant ? ` (${l.variant})` : ""}`).join(", ")}</span>
                    <span className="block text-sm text-tinta-2">
                      Mesa {o.tableNumber} · {minutesAgo(o.createdAt)}
                      {o.status === "cancelado" && o.cancelReason && <span className="font-semibold text-goiabada"> · {o.cancelReason}</span>}
                    </span>
                  </span>
                  <span className={`preco font-bold ${o.status === "cancelado" ? "text-tinta-2 line-through" : ""}`}>{brl(o.totalCents)}</span>
                  <span className={`hidden w-24 rounded-[8px] px-2 py-1 text-center text-sm font-semibold sm:block ${o.status === "cancelado" ? "bg-[#f7dde4] text-goiabada" : "bg-loucca-2 text-jabuticaba"}`}>{STATUS_LABEL[o.status]}</span>
                </li>
              ))}
            </ul>
            <Pagination {...pag} />
          </>
        )}
      </section>}
    </>
  );
}

function Resumo({ icone, titulo, valor, detalhe, cor, texto = false }: { icone: React.ReactNode; titulo: string; valor: string; detalhe: string; cor: string; texto?: boolean }) {
  return (
    <div className="flex items-start gap-4 rounded-[20px] bg-white p-3.5 sm:p-5">
      <span className={`grid size-11 shrink-0 place-items-center rounded-[12px] text-jabuticaba max-sm:hidden ${cor}`}>{icone}</span>
      <div className="min-w-0">
        <p className="text-sm text-tinta-2 sm:text-base">{titulo}</p>
        <p className={`mt-0.5 truncate font-display font-extrabold tracking-[-0.02em] ${texto ? "text-xl sm:text-2xl" : "preco text-3xl sm:text-4xl"}`}>{valor}</p>
        <p className="mt-1 text-xs text-tinta-2 sm:text-sm">{detalhe}</p>
      </div>
    </div>
  );
}

/** A comanda: número da mesa grande, o tempo esperando e o que sai da cozinha. */
function Comanda({ o, barra, comRodizio, onStatus, onImprimir }: { o: Order; barra: string; comRodizio: boolean; onImprimir: (o: Order) => void; onStatus: (id: string, s: OrderStatus, reason?: string) => void }) {
  const origem = origemDoPedido(o.lines);
  const espera = minutosDesde(o.createdAt);
  const atrasado = o.status !== "pronto" && espera >= MIN_ATRASO;
  const itens = o.lines.reduce((n, l) => n + l.qty, 0);
  return (
    <article className="animate-subir overflow-hidden rounded-[18px] bg-white shadow-[0_10px_24px_-18px_rgba(58,18,48,0.5)]">
      <div className={`h-2 ${atrasado ? "bg-goiabada" : barra}`} />
      <div className="p-4">
        <div className="flex items-center gap-3">
          <span className="grid size-14 shrink-0 place-items-center rounded-[14px] bg-jabuticaba font-display text-[1.9rem] font-extrabold leading-none text-white">{o.tableNumber}</span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-extrabold leading-tight">Mesa {o.tableNumber}</p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-tinta-2">{itens} {itens === 1 ? "item" : "itens"}
              {origem === "rodizio" && <span className="rounded-[6px] bg-jabuticaba px-1.5 py-0.5 text-xs font-bold text-white">RODÍZIO</span>}
              {origem === "carta" && comRodizio && <span className="rounded-[6px] bg-manga px-1.5 py-0.5 text-xs font-bold text-jabuticaba">À LA CARTE</span>}
              {origem === "misto" && <span className="rounded-[6px] bg-goiabada px-1.5 py-0.5 text-xs font-bold text-white">RODÍZIO + À LA CARTE</span>}
            </p>
          </div>
          <span className={`flex shrink-0 items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-sm font-bold ${atrasado ? "animate-pulso bg-goiabada text-white" : "bg-loucca-2 text-tinta-2"}`}>
            <Clock className="size-4" /> {minutesAgo(o.createdAt).replace("há ", "")}
          </span>
        </div>
        <ul className="mt-4 space-y-2.5">
          {o.lines.map((l, i) => (
            <li key={i} className="flex gap-3">
              <span className="preco grid h-8 min-w-8 shrink-0 place-items-center rounded-[9px] bg-manga px-1.5 text-base font-extrabold text-jabuticaba">{l.qty}</span>
              <div className="min-w-0 pt-0.5">
                <p className="text-lg font-bold leading-tight">{l.name}{l.variant && <span className="font-semibold text-jabuticaba-3"> · {l.variant}</span>}
                  {origem === "misto" && <span className={`ml-2 inline-block rounded-[6px] px-1.5 py-0.5 align-middle text-xs font-bold ${l.rodizio === "item" ? "bg-jabuticaba text-white" : "bg-manga text-jabuticaba"}`}>{l.rodizio === "item" ? "rodízio" : "à la carte"}</span>}</p>
                {gruposDaLinha(l.extras).map(([g, ns]) => (
                  <p key={g} className="text-base leading-snug"><span className="text-tinta-2">{g}:</span> <b>{ns}</b></p>
                ))}
                {l.note && <p className="mt-1 rounded-[8px] bg-[#f7dde4] px-2 py-1 text-base font-bold text-goiabada">“{l.note}”</p>}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[14px] bg-loucca p-2 pl-3">
          <span className="preco text-lg font-bold">{origem === "rodizio" ? "Rodízio" : brl(o.totalCents)}</span>
          <button onClick={() => onImprimir(o)} aria-label={`Imprimir a comanda da mesa ${o.tableNumber}`}
            className="ml-auto rounded-[12px] p-2.5 text-tinta-2 transition hover:bg-white hover:text-jabuticaba active:scale-90"><Printer className="size-5" /></button>
          <Cancelar onCancelar={(motivo) => onStatus(o.id, "cancelado", motivo)} />
          {/* rodízio: sai rápido e em volume, então é um toque só (direto pra entregue) */}
          {origem === "rodizio" && o.status !== "entregue" && o.status !== "cancelado" ? (
            <button onClick={() => onStatus(o.id, "entregue")}
              className="flex grow items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-jabuticaba px-4 py-2.5 font-display text-base font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">
              <UtensilsCrossed className="size-5" /> Saiu pra mesa
            </button>
          ) : NEXT_STATUS[o.status] && (
            <button onClick={() => onStatus(o.id, NEXT_STATUS[o.status]!)}
              className={`flex grow items-center justify-center gap-2 whitespace-nowrap rounded-[12px] px-4 py-2.5 font-display text-base font-bold transition active:scale-95 ${o.status === "pronto" ? "bg-goiabada text-white hover:brightness-110" : "bg-jabuticaba text-white hover:bg-jabuticaba-2"}`}>
              {o.status === "recebido" && <><ChefHat className="size-5" /> Começar</>}
              {o.status === "preparando" && <><Check className="size-5" strokeWidth={3} /> Ficou pronto</>}
              {o.status === "pronto" && <><UtensilsCrossed className="size-5" /> Entregue</>}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/** Comandas de uma coluna, 6 por página (no rodízio a fila cresce rápido); a mais antiga sempre na primeira página. */
function ListaDaColuna({ list, barra, comRodizio, onStatus, onImprimir }: {
  onImprimir: (o: Order) => void; list: Order[]; barra: string; comRodizio: boolean; onStatus: (id: string, s: OrderStatus, reason?: string) => void;
}) {
  const pag = usePagination(list, 6);
  return (
    <>
      {pag.items.map((o) => <Comanda comRodizio={comRodizio} key={o.id} o={o} barra={barra} onStatus={onStatus} onImprimir={onImprimir} />)}
      {pag.pages > 1 && <div className="rounded-[14px] bg-white/60 px-3 pb-3 pt-0.5"><Pagination {...pag} /></div>}
    </>
  );
}

/** Cancelar com motivo: o cliente vê o motivo na tela da mesa. */
function Cancelar({ onCancelar }: { onCancelar: (motivo: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [outro, setOutro] = useState("");
  return (
    <div className="relative">
      <button onClick={() => setAberto((v) => !v)} aria-expanded={aberto} aria-label="Cancelar pedido"
        className="rounded-[12px] p-2.5 text-tinta-2 transition hover:bg-white hover:text-goiabada active:scale-90">
        <X className="size-5" />
      </button>
      {aberto && createPortal(
        // fora do card (que corta o que passa da borda): janela no meio da tela
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4" onClick={() => setAberto(false)}>
        <div role="dialog" aria-label="Cancelar pedido" onClick={(e) => e.stopPropagation()} className="animate-subir w-full max-w-sm rounded-[16px] bg-jabuticaba p-4 text-white shadow-2xl">
          <p className="px-1 pb-2 font-display text-base font-bold">Cancelar por quê? O cliente vê o motivo.</p>
          <div className="space-y-1">
            {MOTIVOS_CANCELAMENTO.map((m) => (
              <button key={m} onClick={() => { setAberto(false); onCancelar(m); }}
                className="block w-full rounded-[10px] px-3 py-2 text-left text-base transition hover:bg-goiabada">{m}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (!outro.trim()) return; setAberto(false); onCancelar(outro.trim()); }} className="mt-2 flex gap-1.5">
            <input value={outro} onChange={(e) => setOutro(e.target.value.slice(0, 120))} placeholder="Outro motivo"
              className="min-w-0 flex-1 rounded-[10px] bg-jabuticaba-2 px-3 py-2 text-base outline-none placeholder:text-white/50 focus:ring-2 focus:ring-manga" />
            <button className="rounded-[10px] bg-goiabada px-3 font-display font-bold">OK</button>
          </form>
          <button onClick={() => setAberto(false)} className="mt-2 w-full rounded-[10px] py-1.5 text-sm text-white/70 hover:text-white">Não cancelar</button>
        </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
