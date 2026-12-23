"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChefHat, CreditCard, Landmark, LayoutGrid, LogOut, Maximize, Minimize, Package, Palette, Percent, QrCode, Receipt, Settings, ShieldCheck, Store, UtensilsCrossed, Volume2, VolumeX, X } from "lucide-react";
import { Carregando } from "@/components/Carregando";
import { Acento, Logo } from "@/components/Marca";
import { MenuLateral, type AcaoMenu, type ItemMenu } from "@/components/MenuLateral";
import { CartaoAssinatura, FaixaAssinatura } from "@/components/painel/Assinatura";
import { BoasVindasCard } from "@/components/painel/BoasVindasCard";
import { CardapioEditor } from "@/components/painel/CardapioEditor";
import { CoresCardapio } from "@/components/painel/CoresCardapio";
import { Estoque } from "@/components/painel/Estoque";
import { Financas } from "@/components/painel/Financas";
import { Impressao } from "@/components/painel/Impressao";
import { Pedidos } from "@/components/painel/Pedidos";
import { PrimeirosPassos } from "@/components/painel/PrimeirosPassos";
import { QrTablet } from "@/components/painel/QrTablet";
import { Couvert, RodizioCard, TaxaServico } from "@/components/painel/Regras";
import { Salao } from "@/components/painel/Salao";
import { minutesAgo } from "@/components/painel/tempo";
import { lerImpressao, salvarImpressao, type AjusteImpressao } from "@/lib/comanda";
import { api, somChamado, somPedido, usePolling } from "@/lib/client";
import { situacao } from "@/lib/estoque";
import { supabaseBrowser, supabaseLigado } from "@/lib/supabaseBrowser";
import { brl, contaAberta, pct, type PanelView } from "@/lib/types";
import { useSecao } from "@/lib/useSecao";
import { useTelaFixa } from "@/lib/useTelaFixa";
import { useTemaDaCasa } from "@/lib/useTema";
import { useTempoMinimo } from "@/lib/useTempoMinimo";

const ABAS = ["pedidos", "mesas", "cardapio", "estoque", "visual", "qr", "taxas", "financas", "assinatura"] as const;
type Tab = (typeof ABAS)[number];
const TITULO: Record<Tab, [string, string]> = {
  pedidos: ["Pedidos", "O que chegou das mesas e em que pé está."],
  mesas: ["Mesas", "O salão ao vivo. Toque numa mesa pra ver a conta."],
  cardapio: ["Cardápio", "Pratos, preços, fotos e o que está em falta."],
  estoque: ["Estoque", "Quando a cozinha marca Pronto, a receita sai daqui. Sem ingrediente, o prato some das mesas até você repor."],
  visual: ["Visual", "Como a casa aparece pra quem senta na mesa."],
  qr: ["QR e tablet", "Plaquinhas pra imprimir e o tablet fixo na mesa."],
  taxas: ["Taxas e rodízio", "O que entra na conta do cliente além dos pratos."],
  financas: ["Finanças", "Quanto a casa vendeu e o que mais sai."],
  assinatura: ["Assinatura", "Seu plano, suas mesas e a mensalidade do Mesaí."],
};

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
  // impressão ligada neste aparelho: o painel continua buscando pedidos mesmo minimizado
  const [impressao, setImpressao] = useState<AjusteImpressao>({ ligada: false, contas: false, papel: 80 });
  useEffect(() => { void Promise.resolve().then(() => setImpressao(lerImpressao(slug))); }, [slug]);
  const { data, error, status, refresh } = usePolling<PanelView>(url, 3000, impressao.ligada || impressao.contas);
  // o painel veste as mesmas cores do cardápio da casa
  useTemaDaCasa(data?.restaurant.tema);

  // Sem login: manda pra tela de entrar e volta pra cá depois.
  useEffect(() => {
    if (status === 401) router.replace(`/entrar?volta=${encodeURIComponent(`/painel/${slug}`)}`);
  }, [status, router, slug]);
  const [aba, setTab] = useSecao(ABAS);
  // tela da cozinha: só as comandas, sem menu nem resumo
  const [cozinha, setCozinha] = useState(false);
  useEffect(() => {
    const mudou = () => { if (!document.fullscreenElement) setCozinha(false); };
    document.addEventListener("fullscreenchange", mudou);
    return () => document.removeEventListener("fullscreenchange", mudou);
  }, []);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [aba, cozinha]);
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

  const casa = data.restaurant;
  // o exemplo não tem cobrança nem assinatura pra mexer
  const tab: Tab = casa.isDemo && (aba === "taxas" || aba === "assinatura") ? "pedidos" : aba;
  const ativos = data.orders.filter((o) => o.status === "recebido" || o.status === "preparando" || o.status === "pronto").length;
  const faltando = data.ingredientes.filter((i) => situacao(i) !== "ok").length;
  const soComandas = cozinha && tab === "pedidos";
  function alternarSom() { setSound((v) => !v); if (!sound) somPedido(); }
  function telaCheia(liga: boolean) {
    setCozinha(liga);
    // iPhone não tem tela cheia de verdade: lá só o menu some
    if (liga) void document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }
  const grupos: { nome: string; itens: ItemMenu<Tab>[] }[] = [
    { nome: "Agora", itens: [
      { k: "pedidos", nome: "Pedidos", Icone: ChefHat, n: ativos },
      { k: "mesas", nome: "Mesas", Icone: LayoutGrid, n: data.openCalls.length },
    ] },
    { nome: "Cardápio", itens: [
      { k: "cardapio", nome: "Cardápio", Icone: UtensilsCrossed },
      { k: "estoque", nome: "Estoque", Icone: Package, n: faltando },
      { k: "visual", nome: "Visual", Icone: Palette },
    ] },
    { nome: "Casa", itens: [
      { k: "qr", nome: "QR e tablet", Icone: QrCode },
      ...(casa.isDemo ? [] : [{ k: "taxas", nome: "Taxas e rodízio", Icone: Percent } as const]),
      { k: "financas", nome: "Finanças", Icone: Landmark },
      ...(casa.isDemo ? [] : [{ k: "assinatura", nome: "Assinatura", Icone: CreditCard } as const]),
    ] },
  ];
  const acoes: AcaoMenu[] = [
    { nome: sound ? "Som ligado" : "Ligar som", Icone: sound ? Volume2 : VolumeX, onClick: alternarSom, destaque: !sound },
    ...(casa.isDemo ? [{ nome: "Voltar ao login", Icone: ArrowLeft, href: "/entrar" }] : [
      ...(souAdmin ? [{ nome: "Admin", Icone: ShieldCheck, href: "/admin" }] : []),
      { nome: "Minhas casas", curto: "Casas", Icone: Store, href: "/painel?lista=1" },
      { nome: "Conta", Icone: Settings, href: "/conta" },
      { nome: "Sair", Icone: LogOut, onClick: sair },
    ]),
  ];
  const botaoTopo = "flex items-center gap-2 rounded-[12px] bg-white px-4 py-2.5 font-display font-bold transition hover:bg-loucca-2 active:scale-95";

  return (
    <div className="flex min-h-svh flex-1 flex-col lg:flex-row">
      <link rel="manifest" href={`/painel/${encodeURIComponent(slug)}/manifest.webmanifest`} />
      {!soComandas && <MenuLateral titulo={casa.name} inicio={casa.isDemo ? "/" : "/painel"} grupos={grupos} ativo={tab} onIr={setTab} acoes={acoes} />}
      <main className="min-w-0 flex-1">
      <FaixaAssinatura slug={slug} restaurant={casa} onPago={refresh} />
      {err && (
        <div role="alert" className="nao-imprime fixed inset-x-4 bottom-4 z-[95] mx-auto flex max-w-xl items-center gap-3 rounded-[14px] bg-goiabada py-3 pl-5 pr-3 font-semibold text-white shadow-2xl">
          <span className="flex-1">{err}</span>
          <button onClick={() => setErr(null)} aria-label="Fechar aviso" className="rounded-[10px] p-2 hover:bg-white/15"><X className="size-5" /></button>
        </div>
      )}

      <div className={`mx-auto w-full px-4 py-5 sm:px-6 lg:py-7 ${soComandas ? "" : "max-w-7xl"}`}>
        <header className="nao-imprime mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-extrabold tracking-[-0.02em]">{TITULO[tab][0]}</h1>
            {!soComandas && <p className="max-w-2xl text-lg text-tinta-2">{TITULO[tab][1]}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Impressao slug={slug} data={data} ajuste={impressao} onAjuste={(a) => { salvarImpressao(slug, a); setImpressao(a); }} visivel={tab === "pedidos"} className={botaoTopo} />
            {tab === "pedidos" && <>
              {soComandas && <button onClick={alternarSom} className={sound ? botaoTopo : `${botaoTopo} bg-manga! text-sobre-manga`}>{sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />} {sound ? "Som ligado" : "Ligar som"}</button>}
              <button onClick={() => telaCheia(!soComandas)} className={botaoTopo}>{soComandas ? <><Minimize className="size-5" /> Sair da tela cheia</> : <><Maximize className="size-5" /> Tela cheia</>}</button>
            </>}
          </div>
        </header>
        {/* em Mesas o chamado já aparece na própria mesa */}
        {data.openCalls.length > 0 && tab !== "mesas" && (
          <section className="nao-imprime mb-6 flex flex-wrap gap-3" aria-label="Chamados">
            {data.openCalls.map((c) => (
              <div key={c.id} className="animate-pulso flex items-center gap-4 rounded-[16px] bg-goiabada py-3 pl-4 pr-3 text-white">
                {c.type === "conta" ? <Receipt className="size-6" /> : <Acento className="w-8 animate-aceno text-manga" />}
                <div>
                  <div className="font-display text-xl font-bold leading-tight">Mesa {c.tableNumber}</div>
                  <div className="text-base">{c.type === "conta" ? "pediu a conta" : "chamou o garçom"} · {minutesAgo(c.createdAt)}</div>
                  {c.type === "conta" && (() => {
                    const conta = contaAberta(data, c.tableId);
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

        {tab === "pedidos" && <>
          {!soComandas && <PrimeirosPassos data={data} slug={slug} irPara={setTab} />}
          <Pedidos slug={slug} orders={data.orders} tables={data.tables} comRodizio={!!casa.rodizio?.on} onStatus={(orderId, status, reason) => act({ action: "orderStatus", orderId, status, reason })} />
        </>}
        {tab === "mesas" && <Salao data={data} act={act} slug={slug} refresh={refresh} />}
        {tab === "financas" && <Financas slug={slug} irPara={setTab} />}
        {tab === "assinatura" && <CartaoAssinatura slug={slug} restaurant={casa} mesas={data.tables.length} onMudou={refresh} />}
        {tab === "estoque" && <Estoque data={data} slug={slug} refresh={refresh} />}
        {tab === "qr" && <QrTablet restaurant={casa} tables={data.tables} act={act} />}
        {tab === "taxas" && <>
          <div className="mb-6 grid gap-4 xl:grid-cols-2">
            <TaxaServico key={casa.serviceFeePct} atual={casa.serviceFeePct} onSalvar={(value) => act({ action: "serviceFee", value })} />
            <Couvert key={`${casa.couvertCents}-${casa.couvertOn}`} cents={casa.couvertCents} on={casa.couvertOn} onSalvar={(cents, on) => act({ action: "couvert", cents, on })} />
          </div>
          <RodizioCard key={JSON.stringify(casa.rodizio)} rodizio={casa.rodizio} incluidos={data.items.filter((i) => i.rodizio !== "nao").length} onSalvar={(rodizio) => act({ action: "rodizio", rodizio })} />
        </>}
        {tab === "visual" && <>
          {/* boas-vindas primeiro: é a primeira coisa que o cliente vê ao sentar */}
          <BoasVindasCard key={JSON.stringify([data.restaurant.name, data.restaurant.coverPhoto, data.restaurant.tagline, data.restaurant.address, data.restaurant.hours, data.restaurant.boasVindas])}
            slug={slug} restaurant={data.restaurant} onSalvar={(info) => act({ action: "casaInfo", info })} />
          <CoresCardapio key={`${data.restaurant.tema?.principal}${data.restaurant.tema?.destaque}`} tema={data.restaurant.tema ?? null} nome={data.restaurant.name}
            itens={data.items} isDemo={data.restaurant.isDemo} onSalvar={(tema) => act({ action: "tema", tema })} />
        </>}
        {tab === "cardapio" && <CardapioEditor data={data} slug={slug} refresh={refresh} onToggle={(itemId, available) => act({ action: "itemAvailable", itemId, available })} />}
      </div>
      </main>
    </div>
  );
}
