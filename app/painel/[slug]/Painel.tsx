"use client";
import { useTelaFixa } from "@/lib/useTelaFixa";
import { useTempoMinimo } from "@/lib/useTempoMinimo";
import { useTemaDaCasa } from "@/lib/useTema";
import { Carregando } from "@/components/Carregando";
import { CardapioEditor, comprimir } from "@/components/painel/CardapioEditor";
import { Financas } from "@/components/painel/Financas";
import { Estoque } from "@/components/painel/Estoque";
import { CartaoAssinatura, FaixaAssinatura } from "@/components/painel/Assinatura";
import { CoresCardapio } from "@/components/painel/CoresCardapio";
import { BoasVindas } from "@/components/BoasVindas";
import { BOAS_VINDAS_PADRAO, type TextosBoasVindas } from "@/lib/boasVindas";
import { origemDoPedido, RODIZIO_PADRAO, type Rodizio } from "@/lib/rodizio";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { Settings, ShieldCheck, RotateCcw, Armchair, ArrowLeft, BellRing, Check, ChefHat, Clock, Flame, Lock, Trophy, LogOut, ExternalLink, Printer, Receipt, UtensilsCrossed, Volume2, VolumeX, X } from "lucide-react";
import { api, somChamado, somPedido, usePolling } from "@/lib/client";
import type { ExtraLinha } from "@/lib/opcoes";
import { situacao } from "@/lib/estoque";

/** Escolhas da linha agrupadas pra comanda: [["Proteína", "Salmão, 2× Frango"], …] */
function gruposDaLinha(extras: ExtraLinha[] | undefined): [string, string][] {
  const m = new Map<string, string[]>();
  for (const e of extras ?? []) m.set(e.group, [...(m.get(e.group) ?? []), `${e.qty > 1 ? `${e.qty}× ` : ""}${e.name}`]);
  return [...m].map(([g, ns]) => [g, ns.join(", ")]);
}
import { supabaseBrowser, supabaseLigado } from "@/lib/supabaseBrowser";
import { Pagination, usePagination } from "@/components/Pagination";
import { Acento, Logo } from "@/components/Marca";
import { brl, contaDaMesa, couvertDaMesa, mesasOcupadas, MOTIVOS_CANCELAMENTO, NEXT_STATUS, pct, STATUS_LABEL, type Order, type OrderStatus, type PanelView, type Restaurant, type Table } from "@/lib/types";

type Tab = "pedidos" | "mesas" | "cardapio" | "estoque" | "visual" | "financas";

export default function PainelPage() {
  useTelaFixa();
  const { slug } = useParams<{ slug: string }>();
  const url = `/api/painel/${slug}`;
  const viuFrigideira = useTempoMinimo();
  const router = useRouter();
  async function sair() {
    if (supabaseLigado) await supabaseBrowser().auth.signOut();
    router.replace("/entrar");
  }
  const { data, error, status, refresh } = usePolling<PanelView>(url, 3000);
  // o painel veste as mesmas cores do cardápio da casa
  useTemaDaCasa(data?.restaurant.tema);

  // Sem login: manda pra tela de entrar e volta pra cá depois.
  useEffect(() => {
    if (status === 401) router.replace(`/entrar?volta=${encodeURIComponent(`/painel/${slug}`)}`);
  }, [status, router, slug]);
  const [tab, setTab] = useState<Tab>("pedidos");
  // os donos do Mesaí veem o atalho do admin no topo
  const [souAdmin, setSouAdmin] = useState(false);
  const ehDemo = data?.restaurant.isDemo;
  useEffect(() => {
    if (ehDemo !== false) return;
    api<{ admin?: boolean }>("/api/casas").then((r) => setSouAdmin(!!r.admin)).catch(() => {});
  }, [ehDemo]);
  const [sound, setSound] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Pedido novo toca o sino da cozinha; garçom ou conta toca a campainha (dá pra saber sem olhar).
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!data) return;
    const ids = new Set([...data.orders.map((o) => o.id), ...data.openCalls.map((c) => c.id)]);
    if (seen.current && sound) {
      const novo = (id: string) => !seen.current!.has(id);
      const chamado = data.openCalls.some((c) => novo(c.id));
      const pedido = data.orders.some((o) => novo(o.id));
      if (chamado) somChamado();
      if (pedido) setTimeout(somPedido, chamado ? 2400 : 0);
    }
    seen.current = ids;
  }, [data, sound]);

  async function act(body: Record<string, unknown>) {
    try {
      setErr(null);
      await api(url, body);
      refresh();
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    }
  }

  if (!data || (!viuFrigideira && !error)) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-5 bg-jabuticaba p-8 text-center text-white">
        {error && status !== 401 ? (
          <><Logo className="text-5xl" /><p className="text-lg">{error}</p></>
        ) : <Carregando texto={status === 401 ? "Levando pra tela de entrar…" : "Abrindo o painel…"} />}
        {status === 403 && (
          <Link href="/painel" className="rounded-[12px] bg-manga px-5 py-3 font-display font-bold text-jabuticaba">Ver as minhas casas</Link>
        )}
      </main>
    );
  }

  const ativos = data.orders.filter((o) => o.status === "recebido" || o.status === "preparando" || o.status === "pronto");

  return (
    <main className="flex flex-1 flex-col">
      <link rel="manifest" href={`/painel/${encodeURIComponent(slug)}/manifest.webmanifest`} />
      <header className="nao-imprime bg-jabuticaba text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-5 py-3.5">
          <Link href="/painel" aria-label="Minhas casas"><Logo className="text-[1.9rem]" /></Link>
          <span className="hidden text-white/70 sm:inline">{data.restaurant.name}</span>
          <nav className="order-last grid w-full grid-cols-3 gap-1 min-[480px]:grid-cols-6 sm:order-none sm:ml-auto sm:flex sm:w-auto">
            {([
              ["pedidos", "Pedidos", ativos.length, "Pedidos"],
              ["mesas", "Mesas e QR", 0, "Mesas"],
              ["cardapio", "Cardápio", 0, "Cardápio"],
              ["estoque", "Estoque", data.ingredientes.filter((i) => situacao(i) !== "ok").length, "Estoque"],
              ["visual", "Visual", 0, "Visual"],
              ["financas", "Finanças", 0, "Finanças"],
            ] as const).map(([k, label, n, curto]) => (
              <button key={k} onClick={() => setTab(k)}
                className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] px-2 py-2.5 font-display text-base font-bold transition active:scale-95 sm:gap-2 sm:px-4 sm:py-2 ${tab === k ? "bg-white text-jabuticaba" : "text-white hover:bg-jabuticaba-2"}`}>
                {tab === k && <Acento className="w-4 text-manga-escura max-sm:hidden sm:w-5" />}
                <span className="sm:hidden">{curto}</span><span className="max-sm:hidden">{label}</span>
                {n > 0 && <span className="rounded-[8px] bg-manga px-1.5 text-sm text-jabuticaba">{n}</span>}
              </button>
            ))}
          </nav>
          <button onClick={() => { setSound((s) => !s); if (!sound) somPedido(); }}
            className={`ml-auto flex items-center gap-2 rounded-[12px] px-3.5 py-2 text-base font-semibold transition active:scale-95 sm:ml-0 ${sound ? "bg-jabuticaba-2 text-white" : "bg-manga text-jabuticaba"}`}>
            {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />} {sound ? "Som ligado" : "Ligar som"}
          </button>
          {data.restaurant.isDemo ? (
            <Link href="/entrar" aria-label="Voltar ao login" className="flex items-center gap-2 rounded-[12px] px-3.5 py-2 text-base font-semibold transition hover:bg-jabuticaba-2 active:scale-95">
              <ArrowLeft className="size-4" /> <span className="hidden sm:inline">Voltar ao login</span>
            </Link>
          ) : (
            <>
              {souAdmin && (
                <Link href="/admin" className="flex items-center gap-2 rounded-[12px] bg-jabuticaba-2 px-3.5 py-2 text-base font-semibold transition hover:bg-white hover:text-jabuticaba active:scale-95">
                  <ShieldCheck className="size-4" /> <span className="hidden sm:inline">Admin</span>
                </Link>
              )}
              <Link href="/conta" aria-label="Configurações da conta" className="flex items-center gap-2 rounded-[12px] px-3.5 py-2 text-base font-semibold transition hover:bg-jabuticaba-2 active:scale-95">
                <Settings className="size-4" /> <span className="hidden lg:inline">Conta</span>
              </Link>
              <Link href="/painel?lista=1" className="hidden items-center gap-2 rounded-[12px] px-3.5 py-2 text-base font-semibold transition hover:bg-jabuticaba-2 active:scale-95 md:flex">
                <ArrowLeft className="size-4" /> Minhas casas
              </Link>
              <button onClick={sair} aria-label="Sair" className="flex items-center gap-2 rounded-[12px] px-3.5 py-2 text-base font-semibold transition hover:bg-jabuticaba-2 active:scale-95">
                <LogOut className="size-4" /> <span className="hidden sm:inline">Sair</span>
              </button>
            </>
          )}
        </div>
      </header>

      <FaixaAssinatura slug={slug} restaurant={data.restaurant} onPago={refresh} />
      {err && <div className="bg-goiabada px-5 py-2.5 text-center font-semibold text-white">{err}</div>}

      <div className="mx-auto w-full max-w-7xl flex-1 px-5 py-6">
        {data.openCalls.length > 0 && (
          <section className="nao-imprime mb-6 flex flex-wrap gap-3" aria-label="Chamados">
            {data.openCalls.map((c) => (
              <div key={c.id} className="animate-pulso flex items-center gap-4 rounded-[16px] bg-goiabada py-3 pl-4 pr-3 text-white">
                {c.type === "conta" ? <Receipt className="size-6" /> : <Acento className="w-8 animate-aceno text-manga" />}
                <div>
                  <div className="font-display text-xl font-bold leading-tight">Mesa {c.tableNumber}</div>
                  <div className="text-base">{c.type === "conta" ? "pediu a conta" : "chamou o garçom"} · {minutesAgo(c.createdAt)}</div>
                  {c.type === "conta" && (() => {
                    const conta = contaDaMesa(data.orders.filter((o) => o.tableId === c.tableId), data.restaurant.serviceFeePct, couvertDaMesa(data.restaurant, data.tables.find((t) => t.id === c.tableId)));
                    return <div className="preco mt-0.5 text-lg font-bold">{brl(conta.totalCents)}{(conta.taxaCents > 0 || conta.couvertCents > 0) && <span className="ml-1 font-sans text-sm font-normal">com {[conta.taxaCents > 0 && `${pct(conta.taxaPct)} de serviço`, conta.couvertCents > 0 && `couvert de ${conta.pessoas}`].filter(Boolean).join(" e ")}</span>}</div>;
                  })()}
                </div>
                <button onClick={() => act({ action: "resolveCall", callId: c.id })}
                  className="flex items-center gap-1.5 rounded-[12px] bg-white px-3.5 py-2 font-display font-bold text-goiabada transition hover:bg-loucca active:scale-95">
                  <Check className="size-4" strokeWidth={3} /> Atendido
                </button>
              </div>
            ))}
          </section>
        )}

        {tab === "pedidos" && <Pedidos slug={slug} orders={data.orders} tables={data.tables} comRodizio={!!data.restaurant.rodizio?.on} onStatus={(orderId, status, reason) => act({ action: "orderStatus", orderId, status, reason })} />}
        {tab === "financas" && <><CartaoAssinatura slug={slug} restaurant={data.restaurant} /><Financas slug={slug} irPara={setTab} /></>}
        {tab === "estoque" && <Estoque data={data} slug={slug} refresh={refresh} />}
        {tab === "mesas" && <Mesas restaurant={data.restaurant} tables={data.tables} orders={data.orders} act={act} />}
        {tab === "visual" && <>
          {/* boas-vindas primeiro: é a primeira coisa que o cliente vê ao sentar */}
          <BoasVindasCard key={JSON.stringify([data.restaurant.name, data.restaurant.coverPhoto, data.restaurant.tagline, data.restaurant.address, data.restaurant.hours, data.restaurant.boasVindas])}
            slug={slug} restaurant={data.restaurant} onSalvar={(info) => act({ action: "casaInfo", info })} />
          <CoresCardapio key={`${data.restaurant.tema?.principal}${data.restaurant.tema?.destaque}`} tema={data.restaurant.tema ?? null} nome={data.restaurant.name}
            itens={data.items} isDemo={data.restaurant.isDemo} onSalvar={(tema) => act({ action: "tema", tema })} />
        </>}
        {tab === "cardapio" && <>
          {!data.restaurant.isDemo && (
            <div className="mb-6 grid gap-4 lg:grid-cols-2">
              <TaxaServico key={data.restaurant.serviceFeePct} atual={data.restaurant.serviceFeePct} onSalvar={(value) => act({ action: "serviceFee", value })} />
              <Couvert key={`${data.restaurant.couvertCents}-${data.restaurant.couvertOn}`} cents={data.restaurant.couvertCents} on={data.restaurant.couvertOn}
                onSalvar={(cents, on) => act({ action: "couvert", cents, on })} />
            </div>
          )}
          {!data.restaurant.isDemo && (
            <RodizioCard key={JSON.stringify(data.restaurant.rodizio)} rodizio={data.restaurant.rodizio}
              incluidos={data.items.filter((i) => i.rodizio !== "nao").length}
              onSalvar={(rodizio) => act({ action: "rodizio", rodizio })} />
          )}
          <CardapioEditor data={data} slug={slug} refresh={refresh} onToggle={(itemId, available) => act({ action: "itemAvailable", itemId, available })} />
        </>}
      </div>
    </main>
  );
}

function minutesAgo(iso: string) {
  const m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60), resto = m % 60;
  return h >= 24 ? `há ${Math.floor(h / 24)} d` : resto && h < 3 ? `há ${h} h ${resto} min` : `há ${h} h`;
}

const COLUNAS: { status: OrderStatus; titulo: string; fundo: string; marca: string; barra: string; vazio: string; Icone: typeof ChefHat }[] = [
  { status: "recebido", titulo: "Novos", fundo: "bg-[#fff3d6]", marca: "text-manga-escura", barra: "bg-manga", Icone: BellRing,
    vazio: "Quando uma mesa pedir, o pedido cai aqui com um apito." },
  { status: "preparando", titulo: "No fogo", fundo: "bg-loucca-2", marca: "text-jabuticaba-3", barra: "bg-jabuticaba", Icone: Flame,
    vazio: "Aperte “Começar” num pedido novo e ele vem pra cá." },
  { status: "pronto", titulo: "Prontos pra levar", fundo: "bg-[#f7dde4]", marca: "text-goiabada", barra: "bg-goiabada", Icone: UtensilsCrossed,
    vazio: "Nenhum prato esperando garçom." },
];

/** Depois disso o pedido parado na fila fica vermelho. */
const MIN_ATRASO = 15;
const minutosDesde = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 60000);

function Pedidos({ slug, orders, tables, comRodizio, onStatus }: { slug: string; orders: Order[]; tables: Table[]; comRodizio: boolean; onStatus: (id: string, s: OrderStatus, reason?: string) => void }) {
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
      <section aria-label="Resumo do dia" className="mb-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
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
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {COLUNAS.map((col) => {
          const list = orders.filter((o) => o.status === col.status).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return (
            <section key={col.status} className={`rounded-[22px] p-3 ${col.fundo}`}>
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
                <ListaDaColuna list={list} barra={col.barra} comRodizio={comRodizio} onStatus={onStatus} />
              </div>
            </section>
          );
        })}
      </div>

      <section className="mt-10">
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
      </section>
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
function Comanda({ o, barra, comRodizio, onStatus }: { o: Order; barra: string; comRodizio: boolean; onStatus: (id: string, s: OrderStatus, reason?: string) => void }) {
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
        <div className="mt-4 flex items-center gap-2 rounded-[14px] bg-loucca p-2 pl-3">
          <span className="preco text-lg font-bold">{origem === "rodizio" ? "Rodízio" : brl(o.totalCents)}</span>
          <Cancelar onCancelar={(motivo) => onStatus(o.id, "cancelado", motivo)} />
          {/* rodízio: sai rápido e em volume, então é um toque só (direto pra entregue) */}
          {origem === "rodizio" && o.status !== "entregue" && o.status !== "cancelado" ? (
            <button onClick={() => onStatus(o.id, "entregue")}
              className="flex items-center gap-2 rounded-[12px] bg-jabuticaba px-4 py-2.5 font-display text-base font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">
              <UtensilsCrossed className="size-5" /> Saiu pra mesa
            </button>
          ) : NEXT_STATUS[o.status] && (
            <button onClick={() => onStatus(o.id, NEXT_STATUS[o.status]!)}
              className={`flex items-center gap-2 rounded-[12px] px-4 py-2.5 font-display text-base font-bold transition active:scale-95 ${o.status === "pronto" ? "bg-goiabada text-white hover:brightness-110" : "bg-jabuticaba text-white hover:bg-jabuticaba-2"}`}>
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

function Mesas({ restaurant, tables, orders, act }: { restaurant: Restaurant; tables: Table[]; orders: Order[]; act: (b: Record<string, unknown>) => Promise<boolean> }) {
  const pag = usePagination(tables, 12);
  const ocupadas = mesasOcupadas(tables, orders);
  const livres = tables.filter((t) => !ocupadas.has(t.id));
  return (
    <>
      <div className="nao-imprime mb-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col justify-between gap-4 rounded-[20px] bg-white p-5">
          <p className="text-lg">Imprima e ponha uma plaquinha em cada mesa: o cliente aponta a câmera do celular e o cardápio abre já sabendo a mesa. Ou abra o link num tablet fixo.</p>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => window.print()} className="flex items-center gap-2 rounded-[12px] bg-jabuticaba px-4 py-2.5 font-display font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">
              <Printer className="size-5" /> Imprimir plaquinhas
            </button>
            <span className="text-base text-tinta-2">{ocupadas.size} com conta aberta · {livres.length} livres</span>
          </div>
        </div>
        {restaurant.isDemo ? (
          <div className="flex flex-col gap-2 rounded-[20px] bg-jabuticaba p-5 text-white">
            <div className="flex items-center gap-2 font-display text-xl font-bold"><Lock className="size-5 text-manga" /> Senha do tablet</div>
            <p className="text-base text-white/80">Na sua casa você cria a sua. No exemplo é <b className="preco text-manga">1234</b>: abra uma mesa, toque em “Garçom · trocar de mesa” lá embaixo e teste.</p>
          </div>
        ) : <SenhaTablet tem={restaurant.hasStaffPin} onSalvar={(pin) => act({ action: "staffPin", pin })} />}
      </div>
      <TabletTravado />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {pag.items.map((t) => (
          <Plaquinha key={t.id} restaurant={restaurant} table={t} conta={ocupadas.get(t.id)} livres={livres}
            onFechar={() => act({ action: "tableClose", tableId: t.id })}
            onTrocar={(to) => act({ action: "tableMove", from: t.id, to })} />
        ))}
      </div>
      <div className="nao-imprime"><Pagination {...pag} /></div>
    </>
  );
}

/** Senha que o garçom digita no tablet pra trocar de mesa, fechar a conta ou sair do cardápio. */
function SenhaTablet({ tem, onSalvar }: { tem: boolean; onSalvar: (pin: string) => Promise<boolean> }) {
  const [pin, setPin] = useState("");
  const [salvo, setSalvo] = useState(false);
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await onSalvar(pin)) { setPin(""); setSalvo(true); } }}
      className="flex flex-col gap-3 rounded-[20px] bg-jabuticaba p-5 text-white">
      <div className="flex items-center gap-2 font-display text-xl font-bold"><Lock className="size-5 text-manga" /> Senha do tablet</div>
      <p className="text-base text-white/80">
        {tem ? "Já tem senha. Pra trocar, digite outra." : "Crie uma senha de 4 a 8 números. O garçom usa no tablet pra trocar a mesa ou fechar a conta, e o cliente não consegue mexer."}
      </p>
      <div className="flex gap-2">
        <input value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 8)); setSalvo(false); }} inputMode="numeric" type="password"
          autoComplete="new-password" placeholder="••••" aria-label="Nova senha do tablet"
          className="preco min-w-0 flex-1 rounded-[12px] bg-jabuticaba-2 px-4 py-2.5 text-xl tracking-[0.3em] outline-none placeholder:text-white/40 focus:ring-2 focus:ring-manga" />
        <button disabled={pin.length < 4} className="rounded-[12px] bg-manga px-4 font-display font-bold text-jabuticaba transition active:scale-95 disabled:opacity-40">
          {salvo ? "Salva" : tem ? "Trocar" : "Criar"}
        </button>
      </div>
    </form>
  );
}

/** A plaquinha de mesa: o que vai impresso. Embaixo (fora da impressão), a conta aberta. */
function Plaquinha({ restaurant, table, conta, livres, onFechar, onTrocar }: {
  restaurant: Restaurant; table: Table; conta?: { pedidos: Order[]; totalCents: number }; livres: Table[];
  onFechar: () => Promise<boolean>; onTrocar: (to: string) => Promise<boolean>;
}) {
  const [src, setSrc] = useState("");
  const [modo, setModo] = useState<"nada" | "fechar" | "trocar">("nada");
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/m/${table.token}`;
  useEffect(() => {
    if (link) QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: "#3a1230", light: "#ffffff" } }).then(setSrc);
  }, [link]);
  const naCozinha = conta?.pedidos.filter((o) => o.status !== "entregue").length ?? 0;
  return (
    <div className="flex break-inside-avoid flex-col overflow-hidden rounded-[20px] bg-jabuticaba text-white">
      <div className="flex items-center justify-between px-4 pt-4">
        <Logo className="text-2xl" />
        <span className="font-display text-xl font-bold">Mesa {table.number}</span>
      </div>
      <div className="mx-4 mt-4 rounded-[14px] bg-white p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt={`QR code da mesa ${table.number}`} className="aspect-square w-full" />
          : <div className="aspect-square w-full bg-loucca" />}
      </div>
      <p className="px-4 pt-3 font-display text-lg font-bold leading-tight">Aponte a câmera e peça daí mesmo.</p>
      <p className="px-4 pb-4 text-sm text-white/70">{restaurant.name}</p>
      <div className={`nao-imprime mt-auto px-4 py-2.5 text-sm ${conta ? "bg-manga text-jabuticaba" : "bg-jabuticaba-2"}`}>
        <div className="flex items-center justify-between gap-2">
          {conta
            ? <span className="font-semibold">Conta aberta · <b className="preco">{brl(conta.totalCents)}</b></span>
            : <span className="text-white/60">Livre</span>}
          <a href={link} target="_blank" className="flex items-center gap-1 font-semibold hover:underline">
            Abrir <ExternalLink className="size-3.5" />
          </a>
        </div>
        {conta && modo === "nada" && (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button onClick={() => setModo("fechar")} className="rounded-[10px] bg-jabuticaba px-2 py-2 font-display font-bold text-white active:scale-95">Fechar conta</button>
            <button onClick={() => setModo("trocar")} disabled={livres.length === 0} className="rounded-[10px] bg-white/60 px-2 py-2 font-display font-bold active:scale-95 disabled:opacity-40">Trocar mesa</button>
          </div>
        )}
        {conta && modo === "fechar" && (
          <div className="mt-2 rounded-[10px] bg-white p-2.5 text-tinta">
            <p className="font-semibold">{naCozinha ? `Ainda tem ${naCozinha} pedido${naCozinha > 1 ? "s" : ""} sem entregar. Fechar mesmo assim?` : "A conta foi paga? A mesa volta zerada pro próximo cliente."}</p>
            <div className="mt-2 flex gap-1.5">
              <button onClick={async () => { await onFechar(); setModo("nada"); }} className="flex-1 rounded-[8px] bg-jabuticaba py-1.5 font-bold text-white">Fechar</button>
              <button onClick={() => setModo("nada")} className="flex-1 rounded-[8px] bg-loucca-2 py-1.5 font-bold">Voltar</button>
            </div>
          </div>
        )}
        {conta && modo === "trocar" && (
          <div className="mt-2 rounded-[10px] bg-white p-2.5 text-tinta">
            <p className="font-semibold">Levar a conta pra qual mesa?</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {livres.map((l) => (
                <button key={l.id} onClick={async () => { await onTrocar(l.id); setModo("nada"); }}
                  className="preco min-w-10 rounded-[8px] bg-loucca-2 px-2 py-1.5 font-bold hover:bg-manga">{l.number}</button>
              ))}
            </div>
            <button onClick={() => setModo("nada")} className="mt-2 w-full rounded-[8px] py-1 text-tinta-2">Voltar</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Cancelar com motivo: o cliente vê o motivo na tela da mesa. */
function Cancelar({ onCancelar }: { onCancelar: (motivo: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [outro, setOutro] = useState("");
  return (
    <div className="relative ml-auto">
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

/** Taxa de serviço da casa: entra na conta que o cliente vê. */
function TaxaServico({ atual, onSalvar }: { atual: number; onSalvar: (v: string) => void }) {
  const [valor, setValor] = useState(String(atual).replace(".", ","));
  const mudou = Number(valor.replace(",", ".")) !== atual;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSalvar(valor); }}
      className="flex flex-wrap items-center gap-4 rounded-[20px] bg-white p-5">
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Taxa de serviço</h2>
        <p className="text-base text-tinta-2">Aparece separada na conta do cliente. Coloque 0 se a casa não cobra.</p>
      </div>
      <label className="flex items-center gap-2 rounded-[12px] bg-loucca px-4 py-2.5">
        <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value.replace(/[^0-9,.]/g, "").slice(0, 5))}
          aria-label="Taxa de serviço em porcentagem" className="preco w-16 bg-transparent text-right text-2xl font-bold outline-none" />
        <span className="preco text-2xl font-bold">%</span>
      </label>
      <button disabled={!mudou} className="rounded-[12px] bg-jabuticaba px-5 py-3 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95 disabled:opacity-40">
        Salvar
      </button>
    </form>
  );
}

/** Couvert artístico: valor por pessoa e o botão de ligar nas noites de música. */
function Couvert({ cents, on, onSalvar }: { cents: number; on: boolean; onSalvar: (cents: number, on: boolean) => void }) {
  const [valor, setValor] = useState(cents ? (cents / 100).toFixed(2).replace(".", ",") : "");
  const novo = Math.round(Number(valor.replace(/\./g, "").replace(",", ".") || 0) * 100);
  const mudou = novo !== cents;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSalvar(novo, on && novo > 0); }} className="flex flex-wrap items-center gap-4 rounded-[20px] bg-white p-5">
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Couvert artístico</h2>
        <p className="text-base text-tinta-2">Por pessoa, só nas noites com música. O cliente vê na conta e diz quantos são na mesa.</p>
      </div>
      <label className="flex items-center gap-2 rounded-[12px] bg-loucca px-4 py-2.5">
        <span className="preco text-xl font-bold text-tinta-2">R$</span>
        <input inputMode="decimal" value={valor} placeholder="0,00" onChange={(e) => setValor(e.target.value.replace(/[^0-9,.]/g, "").slice(0, 7))}
          aria-label="Couvert por pessoa em reais" className="preco w-20 bg-transparent text-right text-2xl font-bold outline-none" />
      </label>
      {mudou ? (
        <button className="rounded-[12px] bg-jabuticaba px-5 py-3 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">Salvar</button>
      ) : (
        <button type="button" role="switch" aria-checked={on} disabled={!cents} onClick={() => onSalvar(cents, !on)}
          className={`flex items-center gap-2.5 rounded-[12px] px-4 py-3 font-display text-base font-bold transition active:scale-95 disabled:opacity-40 ${on ? "bg-manga text-jabuticaba" : "bg-loucca-2"}`}>
          <span className={`relative h-6 w-10 rounded-full transition ${on ? "bg-jabuticaba" : "bg-loucca-3"}`}>
            <span className={`absolute top-1 size-4 rounded-full bg-white transition-all ${on ? "left-5" : "left-1"}`} />
          </span>
          {on ? "Cobrando hoje" : "Desligado"}
        </button>
      )}
    </form>
  );
}

/** Rodízio da casa: preço por pessoa, o que aparece pro cliente e limite por rodada. */
function RodizioCard({ rodizio, incluidos, onSalvar }: { rodizio: Rodizio | null; incluidos: number; onSalvar: (r: Rodizio) => Promise<boolean> | void }) {
  const r = rodizio ?? RODIZIO_PADRAO;
  const [preco, setPreco] = useState(r.precoCents ? (r.precoCents / 100).toFixed(2).replace(".", ",") : "");
  const [nome, setNome] = useState(r.nome);
  const [detalhe, setDetalhe] = useState(r.detalhe);
  const [limite, setLimite] = useState(r.limite);
  const precoCents = Math.round(Number(preco.replace(/\./g, "").replace(",", ".") || 0) * 100);
  const novo: Rodizio = { on: r.on && precoCents > 0, precoCents, nome: nome.trim() || "Rodízio", detalhe: detalhe.trim(), limite };
  const mudou = JSON.stringify(novo) !== JSON.stringify({ ...r, on: r.on && r.precoCents > 0 });
  const campo = "mt-1.5 w-full rounded-[12px] bg-loucca px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-jabuticaba";
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSalvar(novo); }} className="mb-6 rounded-[20px] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Rodízio</h2>
          <p className="text-base text-tinta-2">
            A mesa escolhe entre rodízio e à la carte logo na boas-vindas (dá pra misturar na mesma mesa). Em cada prato, diga em qual cardápio ele aparece: só à la carte, nos dois ou só no rodízio. Os pedidos chegam na cozinha marcados.
            {" "}{incluidos ? `${incluidos} prato${incluidos > 1 ? "s" : ""} no rodízio hoje.` : "Nenhum prato marcado ainda: marque em cada prato, logo abaixo."}
          </p>
        </div>
        <button type="button" role="switch" aria-checked={r.on} disabled={!r.precoCents || mudou} onClick={() => onSalvar({ ...r, on: !r.on })}
          title={mudou ? "Salve antes de ligar" : !r.precoCents ? "Coloque o preço por pessoa" : undefined}
          className={`flex shrink-0 items-center gap-2.5 rounded-[12px] px-4 py-3 font-display text-base font-bold transition active:scale-95 disabled:opacity-40 ${r.on ? "bg-manga text-jabuticaba" : "bg-loucca-2"}`}>
          <span className={`relative h-6 w-10 rounded-full transition ${r.on ? "bg-jabuticaba" : "bg-loucca-3"}`}>
            <span className={`absolute top-1 size-4 rounded-full bg-white transition-all ${r.on ? "left-5" : "left-1"}`} />
          </span>
          {r.on ? "Rodízio ligado" : "Desligado"}
        </button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_180px_180px]">
        <label className="block font-display text-base font-bold">Nome que o cliente vê
          <input value={nome} maxLength={40} onChange={(e) => setNome(e.target.value)} placeholder="Rodízio" className={`${campo} font-sans font-normal`} />
        </label>
        <label className="block font-display text-base font-bold">Preço por pessoa
          <span className="mt-1.5 flex items-center rounded-[12px] bg-loucca px-4 focus-within:ring-2 focus-within:ring-jabuticaba">
            <span className="preco text-lg text-tinta-2">R$</span>
            <input inputMode="decimal" value={preco} placeholder="0,00" onChange={(e) => setPreco(e.target.value.replace(/[^0-9,.]/g, "").slice(0, 8))}
              className="preco w-full bg-transparent px-2 py-3 text-lg font-bold outline-none" />
          </span>
        </label>
        <label className="block font-display text-base font-bold">Itens por rodada
          <select value={limite} onChange={(e) => setLimite(Number(e.target.value))} className={`${campo} font-sans font-normal`}>
            <option value={0}>Sem limite</option>
            {[4, 6, 8, 10, 12, 15, 20].map((n) => <option key={n} value={n}>Até {n}</option>)}
          </select>
        </label>
        <label className="block font-display text-base font-bold sm:col-span-2 lg:col-span-3">O que vem no rodízio <span className="font-sans text-sm font-normal text-tinta-2">(aparece no convite)</span>
          <input value={detalhe} maxLength={200} onChange={(e) => setDetalhe(e.target.value)} placeholder="Ex.: sushis, sashimis, temakis, pratos quentes e sobremesa" className={`${campo} font-sans font-normal`} />
        </label>
      </div>
      {mudou && (
        <button className="mt-4 rounded-[12px] bg-jabuticaba px-5 py-3 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">Salvar rodízio</button>
      )}
    </form>
  );
}

/** Passo a passo pra deixar o tablet só no cardápio: app na tela de início + trava do próprio sistema. */
function TabletTravado() {
  const [sistema, setSistema] = useState<"ipad" | "android">("ipad");
  const passos = sistema === "ipad" ? [
    ["Abra a mesa no Safari", "Toque em “Abrir” na plaquinha da mesa, neste tablet."],
    ["Ponha na tela de início", "Botão de compartilhar (quadrado com seta) → “Adicionar à Tela de Início”. O ícone abre o cardápio sem a barra do Safari."],
    ["Ligue o Acesso Guiado uma vez", "Ajustes → Acessibilidade → Acesso Guiado → ligue e crie um código (pode ser a mesma senha do tablet)."],
    ["Trave no cardápio", "Abra o ícone do cardápio e aperte 3 vezes o botão de cima (ou o Home) → Iniciar. Ninguém sai do app até digitar o código."],
  ] : [
    ["Abra a mesa no Chrome", "Toque em “Abrir” na plaquinha da mesa, neste tablet."],
    ["Instale na tela inicial", "Menu ⋮ → “Adicionar à tela inicial” → Instalar. O ícone abre o cardápio em tela cheia, sem endereço."],
    ["Ligue a fixação de apps uma vez", "Configurações → Segurança → Fixar app (ou “Fixação de tela”) → ligue e marque pedir PIN pra soltar."],
    ["Trave no cardápio", "Abra o cardápio, toque no botão de apps recentes, no ícone do cardápio → Fixar. Só sai com o PIN do tablet."],
  ];
  return (
    <section className="nao-imprime mb-6 rounded-[20px] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Tablet travado no cardápio</h2>
          <p className="text-base text-tinta-2">Sem barra do navegador e sem o cliente sair pra outro app. Faz uma vez em cada tablet. O tablet da cozinha é igual: abra este painel nele e adicione à tela de início. No próprio tablet, o garçom também pode tocar em “Garçom” → “Deixar este tablet fixo na mesa”.</p>
        </div>
        <div role="tablist" className="flex shrink-0 gap-1 rounded-[12px] bg-loucca-2 p-1">
          {(["ipad", "android"] as const).map((v) => (
            <button key={v} role="tab" aria-selected={sistema === v} onClick={() => setSistema(v)}
              className={`rounded-[9px] px-4 py-2 font-display font-bold transition ${sistema === v ? "bg-jabuticaba text-white" : "hover:bg-loucca-3"}`}>
              {v === "ipad" ? "iPad" : "Android"}
            </button>
          ))}
        </div>
      </div>
      <ol className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {passos.map(([t, d], i) => (
          <li key={t} className="flex gap-3 rounded-[14px] bg-loucca p-4">
            <span className="preco grid size-8 shrink-0 place-items-center rounded-[9px] bg-manga font-extrabold text-jabuticaba">{i + 1}</span>
            <span className="min-w-0"><b className="block font-display text-lg leading-tight">{t}</b><span className="text-base text-tinta-2">{d}</span></span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A primeira tela que o cliente vê na mesa: tudo editável (foto, textos, botão, QR), com a tela de verdade ao lado em miniatura. */
function BoasVindasCard({ slug, restaurant, onSalvar }: {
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

/** Comandas de uma coluna, 6 por página (no rodízio a fila cresce rápido); a mais antiga sempre na primeira página. */
function ListaDaColuna({ list, barra, comRodizio, onStatus }: {
  list: Order[]; barra: string; comRodizio: boolean; onStatus: (id: string, s: OrderStatus, reason?: string) => void;
}) {
  const pag = usePagination(list, 6);
  return (
    <>
      {pag.items.map((o) => <Comanda comRodizio={comRodizio} key={o.id} o={o} barra={barra} onStatus={onStatus} />)}
      {pag.pages > 1 && <div className="rounded-[14px] bg-white/60 px-3 pb-3 pt-0.5"><Pagination {...pag} /></div>}
    </>
  );
}
