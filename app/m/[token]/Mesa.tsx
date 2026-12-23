"use client";
import { useTelaFixa } from "@/lib/useTelaFixa";
import { useTempoMinimo } from "@/lib/useTempoMinimo";
import { useTemaDaCasa } from "@/lib/useTema";
import { DividirConta } from "@/components/DividirConta";
import { Carregando } from "@/components/Carregando";
import Image from "next/image";
import { FotoPrato } from "@/components/FotoPrato";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Delete, Lock, Minus, Plus, Receipt, Search, ShoppingBag, X } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { BoasVindas } from "@/components/BoasVindas";
import { Acento } from "@/components/Marca";
import { api, usePolling } from "@/lib/client";
import { contar } from "@/lib/medicao";
import { calcular, descreverEscolhas, limiteDoGrupo, precoInicial, temOpcoes, variaPreco, type Escolha } from "@/lib/opcoes";
import { gratisNoRodizio, origemDoPedido, mesaNoRodizio, noCardapio, pessoasNoRodizio, type Cardapio, type Rodizio } from "@/lib/rodizio";
import { brl, contaDaMesa, couvertDaMesa, pct, STATUS_LABEL, type CallType, type MenuItem, type Order, type TableView } from "@/lib/types";

/** rodizio: pedido pelo cardápio do rodízio (sai de graça); sem ele, à la carte. */
type CartLine = { itemId: string; qty: number; note: string; variantId?: string | null; choices?: Escolha[]; rodizio?: boolean };

/** Preço de uma linha do carrinho pelo cardápio atual. null = o prato mudou e a escolha não vale mais. */
function precoLinha(item: MenuItem | undefined, l: CartLine, emRodizio = false) {
  if (!item || !item.available) return null;
  const r = calcular(item, l.variantId ?? null, l.choices ?? []);
  if (!r.ok) return null;
  return gratisNoRodizio(item, emRodizio && !!l.rodizio) ? { ...r, unitCents: 0 } : r;
}

const ETAPAS = ["recebido", "preparando", "pronto", "entregue"] as const;

export default function MesaPage() {
  useTelaFixa();
  const { token } = useParams<{ token: string }>();
  // a cada 15s; quando alguém toca na tela, confere na hora (no máximo 1 vez a cada 5s)
  const { data, error, refresh } = usePolling<TableView>(`/api/mesa/${token}`, 15000);
  useEffect(() => {
    let ultimo = Date.now();
    const toque = () => { if (Date.now() - ultimo > 5000) { ultimo = Date.now(); void refresh(); } };
    window.addEventListener("pointerdown", toque, { passive: true });
    return () => window.removeEventListener("pointerdown", toque);
  }, [refresh]);
  const viuFrigideira = useTempoMinimo();
  useTemaDaCasa(data?.restaurant.tema);

  const cartKey = `mesai:carrinho:${token}`;
  // O carrinho só aparece depois que o cardápio carrega, então ler o localStorage aqui não dá diferença de hidratação.
  const [cart, setCart] = useState<CartLine[]>(() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(localStorage.getItem(cartKey) ?? "[]"); } catch { return []; }
  });
  useEffect(() => { localStorage.setItem(cartKey, JSON.stringify(cart)); }, [cart, cartKey]);

  const [picking, setPicking] = useState<MenuItem | null>(null);
  const [equipeAberta, setEquipeAberta] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const sendLock = useRef(false);
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  // O menu de categorias acompanha: a categoria aberta fica sempre à vista, no meio do menu.
  const menuLateral = useRef<HTMLElement>(null);
  const menuCelular = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!activeCat) return;
    const lat = menuLateral.current, cel = menuCelular.current;
    const a = lat?.querySelector<HTMLElement>(`[data-cat="${activeCat}"]`);
    if (lat && a && lat.offsetParent) lat.scrollTo({ top: a.offsetTop - lat.clientHeight / 2 + a.offsetHeight / 2, behavior: "smooth" });
    const b = cel?.querySelector<HTMLElement>(`[data-cat="${activeCat}"]`);
    if (cel && b && cel.offsetParent) cel.scrollTo({ left: b.offsetLeft - cel.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" });
  }, [activeCat]);

  // Marca no menu de categorias a seção que está na tela.
  const catIds = data?.categories.map((c) => c.id).join(",");
  useEffect(() => {
    if (!catIds) return;
    const ids = catIds.split(",");
    // Ativa = a última seção cujo título já passou de 30% da tela. No fim da lista, a última categoria.
    const calcular = (e?: Event) => {
      if (e?.target instanceof HTMLElement && e.target.closest("[data-menu-categorias]")) return; // rolar o menu não muda a categoria
      const box = e?.target instanceof HTMLElement ? e.target : document.scrollingElement;
      if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 24) return setActiveCat(ids[ids.length - 1]);
      const linha = window.innerHeight * 0.3;
      let atual = ids[0];
      for (const id of ids) {
        const el = document.getElementById(`cat-${id}`);
        if (el && el.getBoundingClientRect().top <= linha) atual = id;
      }
      setActiveCat(atual);
    };
    document.addEventListener("scroll", calcular, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", calcular, { capture: true });
  }, [catIds]);

  const itemsById = useMemo(() => new Map(data?.items.map((i) => [i.id, i]) ?? []), [data]);
  const rodizio = data?.restaurant.rodizio?.on ? data.restaurant.rodizio : null;
  const emRodizio = !!rodizio && mesaNoRodizio(data?.orders ?? []);
  const [rodizioAberto, setRodizioAberto] = useState(false);
  // de qual cardápio a mesa está pedindo agora (mesa mista troca entre os dois)
  const [escolhido, setEscolhido] = useState<Cardapio | null>(null);
  // Boas-vindas: uma vez por conta da mesa (guarda o "abriu em" da conta que já viu; conta nova = mostra de novo)
  const chaveBV = `mesai:boas-vindas:${token}`;
  const [bvVista, setBvVista] = useState<string | null>(() => (typeof window === "undefined" ? null : localStorage.getItem(chaveBV)));
  const contaAtual = data?.table.openedAt ?? "-";
  const mostrarBV = !!data && data.orders.length === 0 && bvVista !== contaAtual;
  function fecharBV() { localStorage.setItem(chaveBV, contaAtual); setBvVista(contaAtual); }
  const cardapio: Cardapio = emRodizio ? (escolhido ?? "rodizio") : "carta";
  const pelaRodizio = cardapio === "rodizio";
  // "só no rodízio" some do carrinho de quem está na carta
  const cartValid = cart.filter((l) => {
    const it = itemsById.get(l.itemId);
    return it && (it.rodizio !== "so" || (emRodizio && l.rodizio)) && precoLinha(it, l, emRodizio);
  });
  const cartCount = cartValid.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cartValid.reduce((s, l) => s + (precoLinha(itemsById.get(l.itemId), l, emRodizio)?.unitCents ?? 0) * l.qty, 0);
  const naRodada = cartValid.filter((l) => { const it = itemsById.get(l.itemId); return it && gratisNoRodizio(it, emRodizio && !!l.rodizio); }).reduce((s, l) => s + l.qty, 0);
  const conta = contaDaMesa(data?.orders ?? [], data?.restaurant.serviceFeePct ?? 0, data ? couvertDaMesa(data.restaurant, data.table) : null);
  const tableTotal = conta.totalCents;

  // Pedido cancelado pela casa: avisa até o cliente apertar "Entendi" (guardado no aparelho).
  const vistosKey = `mesai:cancelados-vistos:${token}`;
  const [vistos, setVistos] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(localStorage.getItem(vistosKey) ?? "[]"); } catch { return []; }
  });
  const canceladosNovos = conta.cancelados.filter((o) => !vistos.includes(o.id));
  function entendi() {
    const ids = [...vistos, ...canceladosNovos.map((o) => o.id)].slice(-50);
    setVistos(ids);
    localStorage.setItem(vistosKey, JSON.stringify(ids));
  }
  const activeOrders = data?.orders.filter((o) => o.status !== "entregue" && o.status !== "cancelado") ?? [];
  const prontos = activeOrders.filter((o) => o.status === "pronto").length;
  // pedidos só do rodízio numerados por rodada, do mais antigo pro mais novo
  const rodadas = new Map<string, number>();
  [...(data?.orders ?? [])].filter((o) => o.status !== "cancelado" && origemDoPedido(o.lines) === "rodizio")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt)).forEach((o, i) => rodadas.set(o.id, i + 1));

  function addToCart(nova: CartLine) {
    const chave = (l: CartLine) => JSON.stringify([l.itemId, l.note, !!l.rodizio, l.variantId ?? null, [...(l.choices ?? [])].sort((a, b) => (a.groupId + a.optionId).localeCompare(b.groupId + b.optionId))]);
    setCart((c) => {
      const same = c.find((l) => chave(l) === chave(nova));
      if (same) return c.map((l) => (l === same ? { ...l, qty: Math.min(30, l.qty + nova.qty) } : l));
      return [...c, nova];
    });
  }

  async function send() {
    if (sendLock.current || cartValid.length === 0) return;
    sendLock.current = true;
    setSending(true);
    try {
      await api("/api/pedido", { token, lines: cartValid });
      if (data?.restaurant.isDemo) contar("teste");
      setCart([]);
      setCartOpen(false);
      setToast("Pedido enviado. Já está na cozinha.");
      refresh();
    } catch (e) {
      setToast((e as Error).message);
      refresh();
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }

  async function call(type: CallType) {
    try {
      await api("/api/chamar", { token, type });
      setToast(type === "conta" ? "Conta pedida. O garçom já traz." : "Garçom chamado. Já vem.");
      refresh();
    } catch (e) {
      setToast((e as Error).message);
    }
  }

  if (!data || (!viuFrigideira && !error)) {
    return (
      <main className="flex flex-1 items-center justify-center p-8 text-center text-lg">
        {error ? <p>{error}. Confira o QR code da mesa.</p> : <Carregando texto="Abrindo o cardápio…" className="text-jabuticaba" />}
      </main>
    );
  }

  const waiterCalled = data.openCalls.some((c) => c.type === "garcom");
  async function pessoas(n: number) {
    try { await api(`/api/mesa/${token}`, { action: "pessoas", people: n }); refresh(); }
    catch (e) { setToast((e as Error).message); }
  }
  const billCalled = data.openCalls.some((c) => c.type === "conta");
  const r = data.restaurant;
  const categorias = data.categories.filter((c) => data.items.some((i) => i.categoryId === c.id && noCardapio(i, cardapio)));

  const termo = busca.trim().toLowerCase();
  const doModo = data.items.filter((i) => noCardapio(i, cardapio));
  const visiveis = termo
    ? doModo.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(termo))
    : doModo;
  const catAtiva = activeCat ?? categorias[0]?.id;

  const botaoGarcom = (extra = "") => (
    <button onClick={() => call("garcom")} disabled={waiterCalled}
      className={`flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] px-3 py-3 font-display text-base font-bold transition active:scale-95 md:px-5 md:text-lg ${waiterCalled ? "bg-goiabada text-white" : "bg-white text-jabuticaba hover:bg-loucca-2"} ${extra}`}>
      <Acento className={`w-6 ${waiterCalled ? "animate-aceno text-manga" : "text-manga-escura"}`} />
      <span className="hidden sm:inline">{waiterCalled ? "Garçom a caminho" : "Chamar garçom"}</span>
      <span className="sm:hidden">{waiterCalled ? "Vindo" : "Garçom"}</span>
    </button>
  );
  const botaoConta = (extra = "") => (
    <button onClick={() => setOrdersOpen(true)} disabled={data.orders.length === 0} aria-label="Ver a conta"
      className={`flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] px-3 py-3 font-display text-base font-bold transition active:scale-95 disabled:opacity-40 md:px-5 md:text-lg ${billCalled ? "bg-goiabada text-white" : "bg-white text-jabuticaba hover:bg-loucca-2"} ${extra}`}>
      {billCalled ? <Check className="size-5" /> : <Receipt className="size-5" />}
      <span className="hidden sm:inline">{billCalled ? "Conta pedida" : "Ver a conta"}</span>
    </button>
  );
  const botaoPedido = (extra = "") => (
    <button onClick={() => setCartOpen(true)} disabled={cartCount === 0}
      className={`flex items-center justify-between gap-3 whitespace-nowrap rounded-[12px] bg-manga px-4 py-3 font-display font-bold text-sobre-manga transition hover:bg-manga-hover active:scale-[0.98] disabled:bg-jabuticaba-2 disabled:text-white/60 ${extra}`}>
      <span className="flex items-center gap-2 text-base md:text-lg">
        <ShoppingBag className="size-5" />
        {/* celular estreito: "Pedido", pra caber o total sem cortar */}
        <span className="max-[420px]:hidden">Meu pedido</span><span className="min-[421px]:hidden">Pedido</span>
        {cartCount > 0 && <span className="font-sans font-semibold">· {cartCount}</span>}
      </span>
      {cartCount > 0 && <span className="preco text-lg md:text-xl">{cartTotal === 0 && emRodizio ? "Rodízio" : brl(cartTotal)}</span>}
    </button>
  );

  return (
    <main className="flex-1 pb-32 lg:flex lg:h-svh lg:min-h-0 lg:flex-none lg:flex-col lg:overflow-hidden lg:pb-0">
      {/* Tablet: barra de cima com a casa, a mesa, a busca e as ações */}
      <header className="hidden shrink-0 items-center gap-3 bg-jabuticaba px-4 xl:gap-4 xl:px-5 py-3.5 text-white lg:flex">
        <div className="min-w-0">
          <div className="truncate font-display text-2xl font-extrabold leading-none tracking-[-0.02em]">{r.name}</div>
          {r.tagline && <div className="mt-1 truncate text-sm text-white/75">{r.tagline}</div>}
        </div>
        <span className="flex shrink-0 items-center gap-2 rounded-[12px] bg-manga px-3.5 py-2.5 font-display text-xl font-extrabold text-sobre-manga">
          <Acento className="w-5 text-jabuticaba" /> Mesa {data.table.number}
        </span>
        <label className="ml-2 flex min-w-36 flex-1 items-center gap-2 rounded-[12px] bg-jabuticaba-2 px-4 py-3 focus-within:ring-2 focus-within:ring-manga">
          <Search className="size-5 shrink-0 text-white/70" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar no cardápio"
            className="w-full min-w-0 bg-transparent text-lg text-white outline-none placeholder:text-white/60" />
        </label>
        {botaoGarcom()}
        {botaoConta()}
        {botaoPedido("shrink-0 xl:min-w-[210px]")}
      </header>

      {/* Celular: capa com o nome da casa */}
      <header className="relative h-[34svh] min-h-60 overflow-hidden bg-jabuticaba md:h-[38svh] lg:hidden">
        {r.coverPhoto && <Image src={r.coverPhoto} alt="" fill priority sizes="100vw" className="object-cover opacity-80" />}
        <div className="absolute inset-0 bg-gradient-to-t from-jabuticaba via-jabuticaba/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-6xl items-end justify-between gap-4 px-5 pb-5 text-white md:px-8">
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(2rem,7vw,3.5rem)] font-extrabold leading-[0.95] tracking-[-0.03em]">{r.name}</h1>
            <p className="mt-2 text-base text-white/85 md:text-lg">{r.tagline}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-[12px] bg-white px-3.5 py-2.5 text-jabuticaba">
            <Acento className="w-6 text-manga-escura" />
            <span className="font-display text-xl font-bold">Mesa {data.table.number}</span>
          </div>
        </div>
      </header>

      {/* Celular: categorias em linha */}
      <nav aria-label="Categorias" className="sticky top-0 z-10 bg-loucca lg:hidden">
        <div ref={menuCelular} data-menu-categorias className="no-scrollbar relative mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 py-3 md:px-6">
          {categorias.map((c) => (
            <a key={c.id} data-cat={c.id} href={`#cat-${c.id}`}
              className={`flex shrink-0 items-center gap-2 rounded-[12px] px-4 py-2.5 font-display text-lg font-bold transition active:scale-95 ${catAtiva === c.id ? "bg-jabuticaba text-white" : "text-jabuticaba hover:bg-loucca-2"}`}>
              {catAtiva === c.id && <Acento className="w-5 text-manga" />}
              {c.name}
            </a>
          ))}
        </div>
      </nav>

      <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[240px_1fr]">
        {/* Tablet: categorias na lateral */}
        <nav ref={menuLateral} data-menu-categorias aria-label="Categorias" className="no-scrollbar relative hidden flex-col gap-1.5 overflow-y-auto overscroll-contain bg-jabuticaba-2 p-3 lg:flex">
          {categorias.map((c) => (
            <a key={c.id} data-cat={c.id} href={`#cat-${c.id}`} onClick={() => setBusca("")}
              className={`flex items-center gap-3 rounded-[14px] px-4 py-5 font-display text-xl font-bold transition active:scale-[0.97] ${catAtiva === c.id && !termo ? "bg-manga text-sobre-manga" : "text-white hover:bg-jabuticaba-3"}`}>
              <Acento className={`w-6 shrink-0 ${catAtiva === c.id && !termo ? "text-jabuticaba" : "text-white/25"}`} />
              {c.name}
            </a>
          ))}
          <div className="mt-auto px-2 pt-6">
            {(r.address || r.hours) && <p className="text-sm leading-snug text-white/60">{[r.address, r.hours].filter(Boolean).join(" · ")}</p>}
            <button onClick={() => setEquipeAberta(true)} className="mt-3 flex items-center gap-1.5 rounded-[10px] py-1.5 text-sm font-semibold text-white/50 transition hover:text-white">
              <Lock className="size-3.5" /> Garçom · trocar de mesa
            </button>
          </div>
        </nav>

        <div className="no-scrollbar lg:min-h-0 lg:overflow-y-auto lg:pb-10">
          {canceladosNovos.length > 0 && (
            <div role="alert" className="mx-auto mt-3 max-w-6xl px-4 md:px-8 lg:mt-5 lg:px-6">
              <div className="flex flex-wrap items-center gap-4 rounded-[16px] bg-goiabada px-5 py-4 text-white">
                <X className="size-7 shrink-0 rounded-full bg-white/20 p-1" strokeWidth={3} />
                <div className="min-w-0 flex-1">
                  {canceladosNovos.map((o) => (
                    <p key={o.id} className="text-base md:text-lg">
                      <b className="font-display">Pedido das {hora(o.createdAt)} cancelado pela casa</b>
                      {o.cancelReason ? `: ${o.cancelReason}.` : "."} {o.lines.map((l) => `${l.qty}× ${l.name}`).join(", ")} não entra na conta.
                    </p>
                  ))}
                </div>
                <button onClick={entendi} className="rounded-[12px] bg-white px-4 py-2.5 font-display font-bold text-goiabada transition hover:bg-loucca active:scale-95">Entendi</button>
              </div>
            </div>
          )}
          {/* só enquanto tem pedido andando; com tudo entregue, a conta fica no botão "Ver a conta" lá em cima */}
          {(activeOrders.length > 0 || prontos > 0) && (
            <div className="mx-auto mt-3 max-w-6xl px-4 md:px-8 lg:mt-5 lg:px-6">
              <button onClick={() => setOrdersOpen(true)}
                className={`flex w-full items-center justify-between gap-4 rounded-[16px] px-5 py-4 text-left transition active:scale-[0.99] ${prontos ? "bg-goiabada text-white" : "bg-white text-jabuticaba hover:bg-loucca-2"}`}>
                <span className="flex items-center gap-3 text-base font-semibold md:text-lg">
                  <Acento className={`w-6 ${prontos ? "animate-aceno text-manga" : "text-manga-escura"}`} />
                  {prontos
                    ? `${prontos} pedido${prontos > 1 ? "s" : ""} pronto${prontos > 1 ? "s" : ""}, já vai pra mesa`
                    : rodadas.has(activeOrders[0].id) && activeOrders.length === 1
                      ? `Rodada ${rodadas.get(activeOrders[0].id)} · a cozinha já recebeu`
                      : `${activeOrders.length} pedido${activeOrders.length > 1 ? "s" : ""} · ${STATUS_LABEL[activeOrders[0].status].toLowerCase()}`}
                </span>
                <span className="preco shrink-0 text-lg font-bold">{brl(tableTotal)}</span>
              </button>
            </div>
          )}

          {rodizio && (
            <div className="mx-auto mt-3 max-w-6xl px-4 md:px-8 lg:mt-5 lg:px-6">
              <FaixaRodizio rodizio={rodizio} pessoas={pessoasNoRodizio(data.orders)} cardapio={cardapio} onTrocar={setEscolhido} onAbrir={() => setRodizioAberto(true)} />
            </div>
          )}

          <div className="mx-auto max-w-6xl px-4 md:px-8 lg:px-6">
            {termo && (
              <p className="pt-6 font-display text-2xl font-bold">
                {visiveis.length ? `${visiveis.length} resultado${visiveis.length > 1 ? "s" : ""} pra “${busca.trim()}”` : `Nada com “${busca.trim()}” no cardápio`}
              </p>
            )}
            {categorias.map((c) => {
              const items = visiveis.filter((i) => i.categoryId === c.id);
              if (items.length === 0) return null;
              return (
                <section key={c.id} id={`cat-${c.id}`} className="scroll-mt-20 pt-8 lg:scroll-mt-4 lg:pt-6">
                  <h2 className="font-display text-[1.9rem] font-extrabold tracking-[-0.02em]">{c.name}</h2>
                  <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-2">
                    {items.map((i) => (
                      <li key={i.id}>
                        <button disabled={!i.available} onClick={() => setPicking(i)}
                          className="group flex h-full w-full flex-col overflow-hidden rounded-[16px] bg-white text-left transition hover:-translate-y-0.5 active:scale-[0.98] disabled:cursor-not-allowed disabled:hover:translate-y-0 lg:min-h-44 lg:flex-row">
                          <span className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-loucca-2 lg:aspect-auto lg:w-[42%]">
                            <FotoPrato photo={i.photo} name={i.name} sizes="(min-width: 1024px) 22vw, (min-width: 768px) 33vw, 50vw"
                              className={`transition duration-500 group-hover:scale-105 ${i.available ? "" : "opacity-60 grayscale"}`} />
                            {!i.available && (
                              <span className="absolute left-2 top-2 rounded-[8px] bg-jabuticaba px-2.5 py-1 text-sm font-semibold text-white">Esgotado hoje</span>
                            )}
                          </span>
                          <span className="@container flex min-w-0 flex-1 flex-col p-3 md:p-4 lg:p-5">
                            <span className="font-display text-lg font-bold leading-tight md:text-xl lg:text-[1.35rem]">{i.name}</span>
                            <span className="mt-1 line-clamp-2 text-sm text-tinta-2 md:text-base lg:line-clamp-3">{i.description}</span>
                            {/* preço embaixo à esquerda, botão embaixo à direita: a mesma linha de base em todos os cartões */}
                            <span className="mt-auto flex items-end justify-between gap-2 pt-3">
                              {gratisNoRodizio(i, pelaRodizio) ? (
                                <span className="flex min-w-0 flex-col leading-none">
                                  <span className="mb-1 text-xs font-semibold text-tinta-2 md:text-sm">incluso</span>
                                  <span className="whitespace-nowrap font-display text-lg font-extrabold md:text-xl lg:text-2xl">No rodízio</span>
                                </span>
                              ) : (
                                <span className="preco flex min-w-0 flex-col leading-none">
                                  {variaPreco(i) && <span className="mb-1 font-sans text-xs font-semibold text-tinta-2 md:text-sm">a partir de</span>}
                                  <span className="whitespace-nowrap text-lg font-bold md:text-xl lg:text-2xl">{brl(precoInicial(i))}</span>
                                </span>
                              )}
                              {i.available && (
                                <span className="flex size-10 shrink-0 items-center justify-center gap-1.5 rounded-[12px] bg-manga text-sobre-manga transition group-hover:bg-manga-escura group-hover:text-white @[15rem]:w-auto @[15rem]:px-4 @[15rem]:font-display @[15rem]:font-bold">
                                  <Plus className="size-5" strokeWidth={3} /><span className="hidden whitespace-nowrap @[15rem]:inline">Adicionar</span>
                                </span>
                              )}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            {categorias.length === 0 && (
              <div className="mt-10 rounded-[16px] bg-white p-6">
                <p className="font-display text-2xl font-bold">O cardápio ainda está sendo montado.</p>
                <p className="mt-2 text-lg text-tinta-2">Enquanto isso, chame o garçom pelo botão {"“Chamar garçom”"}.</p>
              </div>
            )}
            {(r.address || r.hours) && <p className="mt-12 text-base text-tinta-2 lg:hidden">{[r.address, r.hours].filter(Boolean).join(" · ")}</p>}
            <button onClick={() => setEquipeAberta(true)} className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-tinta-2/70 lg:hidden">
              <Lock className="size-3.5" /> Garçom · trocar de mesa
            </button>
          </div>
        </div>
      </div>

      {/* Celular: barra de baixo com garçom, conta e pedido */}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-loucca lg:hidden">
        <div className="mx-auto flex max-w-6xl items-stretch gap-2 px-3 py-3 md:gap-3 md:px-8">
          {botaoGarcom("ring-2 ring-inset ring-jabuticaba")}
          {botaoConta("ring-2 ring-inset ring-jabuticaba")}
          {botaoPedido("min-w-0 flex-1 disabled:bg-loucca-2 disabled:text-tinta-2")}
        </div>
      </div>

      {toast && (
        <div role="status" className="animate-subir fixed inset-x-0 bottom-24 z-30 lg:bottom-8 mx-auto flex w-fit max-w-[90vw] items-center gap-3 rounded-[12px] bg-jabuticaba px-5 py-3.5 text-base font-semibold text-white shadow-xl">
          <Acento className="w-5 animate-aceno-1 text-manga" />
          {toast}
        </div>
      )}

      {equipeAberta && <MenuGarcom token={token} mesa={data.table.number} demo={data.restaurant.isDemo} onClose={() => setEquipeAberta(false)}
        onLiberada={() => { setCart([]); refresh(); setToast("Mesa liberada pro próximo cliente"); }} onTrocada={() => refresh()} />}

      {/* "Adicionar à tela de início" abre esta mesa em tela cheia */}
      <link rel="manifest" href={`/m/${encodeURIComponent(token)}/manifest.webmanifest`} />

      {mostrarBV && !rodizioAberto && (
        <BoasVindas nome={r.name} tagline={r.tagline} capa={r.coverPhoto} endereco={r.address} horario={r.hours} mesa={data.table.number}
          rodizio={rodizio} textos={r.boasVindas} onCarta={() => { setEscolhido("carta"); fecharBV(); }} onRodizio={() => setRodizioAberto(true)} />
      )}

      {rodizioAberto && rodizio && (
        <EntrarRodizio rodizio={rodizio} jaSao={pessoasNoRodizio(data.orders)} onClose={() => setRodizioAberto(false)}
          onConfirmar={async (n) => {
            try {
              await api(`/api/mesa/${token}`, { action: "rodizio", people: n });
              setRodizioAberto(false);
              setEscolhido("rodizio");
              fecharBV();
              setToast(`${rodizio.nome} aberto pra ${n} ${n > 1 ? "pessoas" : "pessoa"}. Bom apetite!`);
              refresh();
            } catch (e) { setToast((e as Error).message); }
          }} />
      )}

      <ItemSheet key={picking?.id ?? "nada"} item={picking} gratis={!!picking && gratisNoRodizio(picking, pelaRodizio)} onClose={() => setPicking(null)}
        onAdd={(linha) => { addToCart({ ...linha, ...(picking && gratisNoRodizio(picking, pelaRodizio) ? { rodizio: true } : {}) }); setPicking(null); setToast(`${picking!.name} no pedido`); }} />

      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} title={`Pedido da mesa ${data.table.number}`}>
        <ul className="space-y-2">
          {cart.map((l, idx) => {
            const item = itemsById.get(l.itemId);
            if (!item) return null;
            const preco = precoLinha(item, l, emRodizio);
            return (
              <li key={idx} className="flex items-center gap-3 rounded-[16px] bg-white p-2 pr-3">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-[12px]">
                  <FotoPrato photo={item.photo} name={item.name} alt="" sizes="64px" tamanho="mini" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-lg font-bold leading-tight">{item.name}</div>
                  {preco && (preco.variant || preco.extras.length > 0) && <div className="text-sm text-tinta-2">{descreverEscolhas(preco.variant?.name, preco.extras)}</div>}
                  {l.note && <div className="text-sm text-tinta-2">“{l.note}”</div>}
                  {!preco && <div className="text-sm font-semibold text-goiabada">{item.available ? "O prato mudou, escolha de novo" : "Esgotou, não vai no pedido"}</div>}
                  {preco && (gratisNoRodizio(item, emRodizio && !!l.rodizio)
                    ? <div className="text-sm font-bold text-manga-escura">No rodízio</div>
                    : <div className="preco text-base font-bold">{brl(preco.unitCents * l.qty)}</div>)}
                </div>
                <Stepper value={l.qty} min={0} onChange={(q) =>
                  setCart((c) => (q === 0 ? c.filter((_, i) => i !== idx) : c.map((x, i) => (i === idx ? { ...x, qty: q } : x))))} />
              </li>
            );
          })}
        </ul>
        {rodizio && emRodizio && rodizio.limite > 0 && (
          <p className={`mt-4 rounded-[12px] px-4 py-3 text-base font-semibold ${naRodada > rodizio.limite ? "bg-goiabada text-white" : "bg-white"}`}>
            {naRodada > rodizio.limite
              ? `No rodízio vão até ${rodizio.limite} itens por rodada. Tire ${naRodada - rodizio.limite} e mande o resto depois.`
              : `${naRodada} de ${rodizio.limite} itens do rodízio nesta rodada.`}
          </p>
        )}
        <button onClick={send} disabled={sending || cartValid.length === 0 || (!!rodizio && emRodizio && rodizio.limite > 0 && naRodada > rodizio.limite)}
          className="mt-5 flex w-full items-center justify-between rounded-[12px] bg-manga px-5 py-4 font-display text-lg font-bold text-sobre-manga transition hover:bg-manga-hover active:scale-[0.99] disabled:opacity-60">
          <span>{sending ? "Enviando…" : "Enviar pedido para a cozinha"}</span>
          <span className="preco text-xl">{cartTotal === 0 && emRodizio ? "Rodízio" : brl(cartTotal)}</span>
        </button>
      </Sheet>

      <Sheet open={ordersOpen} onClose={() => setOrdersOpen(false)} title={`Conta da mesa ${data.table.number}`}>
        {/* a conta: tudo que foi pedido, somado, com a taxa à parte */}
        <section className="rounded-[16px] bg-white p-5">
          {conta.linhas.length === 0 ? (
            <p className="text-lg text-tinta-2">Nada na conta ainda.</p>
          ) : (
            <ul className="space-y-2 text-lg">
              {conta.linhas.map((l) => (
                <li key={`${l.name}-${l.priceCents}-${l.detalhe}`} className="flex items-baseline gap-3">
                  <span className="preco w-9 shrink-0 font-bold">{l.qty}×</span>
                  <span className="min-w-0 flex-1">{l.name}{l.qty > 1 && " "}{l.qty > 1 && <span className="preco whitespace-nowrap text-sm text-tinta-2">{brl(l.priceCents)} cada</span>}
                    {l.detalhe && <span className="block text-sm text-tinta-2">{l.detalhe}</span>}</span>
                  <span className="preco font-bold">{l.totalCents === 0 && emRodizio ? <span className="font-sans text-sm font-semibold text-tinta-2">no rodízio</span> : brl(l.totalCents)}</span>
                </li>
              ))}
            </ul>
          )}
          <dl className="mt-4 space-y-1.5 border-t-2 border-dashed border-loucca-3 pt-4 text-lg">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="preco font-bold">{brl(conta.subtotalCents)}</dd></div>
            {conta.taxaPct > 0 && (
              <div className="flex justify-between"><dt>Taxa de serviço ({pct(conta.taxaPct)})</dt><dd className="preco font-bold">{brl(conta.taxaCents)}</dd></div>
            )}
            {conta.couvertCents > 0 && (
              <div>
                <div className="flex justify-between"><dt>Couvert artístico</dt><dd className="preco font-bold">{brl(conta.couvertCents)}</dd></div>
                <div className="mt-1.5 flex items-center justify-between gap-3 text-base text-tinta-2">
                  <span>{brl(conta.couvertPorPessoaCents)} por pessoa</span>
                  <span className="flex items-center rounded-[10px] bg-loucca-2 text-jabuticaba" aria-label="Pessoas na mesa">
                    <button type="button" aria-label="Menos uma pessoa" disabled={conta.pessoas <= 1} onClick={() => pessoas(conta.pessoas - 1)}
                      className="grid size-9 place-items-center rounded-[10px] transition hover:bg-loucca-3 active:scale-90 disabled:opacity-30"><Minus className="size-4" /></button>
                    <span className="preco min-w-24 text-center font-bold">{conta.pessoas} {conta.pessoas === 1 ? "pessoa" : "pessoas"}</span>
                    <button type="button" aria-label="Mais uma pessoa" disabled={conta.pessoas >= 30} onClick={() => pessoas(conta.pessoas + 1)}
                      className="grid size-9 place-items-center rounded-[10px] transition hover:bg-loucca-3 active:scale-90 disabled:opacity-30"><Plus className="size-4" /></button>
                  </span>
                </div>
              </div>
            )}
          </dl>
          <div className="mt-3 flex items-center justify-between rounded-[12px] bg-jabuticaba px-4 py-3.5 text-white">
            <span className="font-display text-xl font-bold">Total</span>
            <span className="preco text-3xl font-extrabold">{brl(conta.totalCents)}</span>
          </div>
          {conta.taxaPct > 0 && <p className="mt-2 text-sm text-tinta-2">A taxa de serviço é opcional. Se não quiser pagar, é só avisar o garçom.</p>}
          {conta.couvertCents > 0 && <p className="mt-1 text-sm text-tinta-2">Hoje tem música ao vivo: o couvert é por pessoa. Ajuste quantas pessoas estão na mesa.</p>}
        </section>
        {conta.totalCents > 0 && <DividirConta totalCents={conta.totalCents} pessoas={data.table.people} />}

        <button onClick={() => call("conta")} disabled={billCalled || conta.linhas.length === 0}
          className={`mt-4 flex w-full items-center justify-center gap-2.5 rounded-[12px] px-5 py-4 font-display text-lg font-bold transition active:scale-[0.99] disabled:cursor-default ${billCalled ? "bg-goiabada text-white" : "bg-manga text-sobre-manga hover:bg-manga-hover disabled:opacity-50"}`}>
          {billCalled ? <><Acento className="w-6 animate-aceno text-manga" /> Conta pedida, o garçom já vem</> : <><Receipt className="size-5" /> Pedir a conta ao garçom</>}
        </button>

        <h3 className="mt-8 font-display text-xl font-extrabold">Pedidos da mesa</h3>
        <ul className="mt-3 space-y-3">
          {data.orders.map((o) => <PedidoCard key={o.id} o={o} rodada={rodadas.get(o.id) ?? null} />)}
        </ul>
      </Sheet>
    </main>
  );
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/**
 * Pedido só do rodízio vira "Rodada N": sem as etapas (a cozinha só marca "saiu"), porque no rodízio sai tudo rápido.
 * A entrada no rodízio (N pessoas) também não tem etapas.
 */
function PedidoCard({ o, rodada }: { o: Order; rodada: number | null }) {
  const entrada = o.lines.some((l) => l.rodizio === "pessoa");
  if ((rodada || entrada) && o.status !== "cancelado") {
    const saiu = o.status === "entregue";
    return (
      <li className="rounded-[16px] bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-display text-lg font-extrabold">{entrada ? "Entrada no rodízio" : `Rodada ${rodada}`}
            <span className="ml-2 font-sans text-sm font-normal text-tinta-2">{hora(o.createdAt)}</span></span>
          {!entrada && (
            <span className={`flex items-center gap-1.5 rounded-[10px] px-2.5 py-1 font-display text-sm font-bold ${saiu ? "bg-loucca-2 text-jabuticaba" : "bg-manga text-sobre-manga"}`}>
              {saiu ? <><Check className="size-4" strokeWidth={3} /> Saiu pra mesa</> : <><Acento className="w-4 text-jabuticaba" /> A cozinha já recebeu</>}
            </span>
          )}
        </div>
        <ul className="mt-2 text-base">
          {o.lines.map((l, i) => (
            <li key={i}>{l.qty}× {l.name}{l.note && <span className="text-tinta-2"> ({l.note})</span>}
              {(l.variant || l.extras?.length) && <span className="block text-sm text-tinta-2">{descreverEscolhas(l.variant, l.extras)}</span>}
            </li>
          ))}
        </ul>
        {entrada && <div className="preco mt-2 text-right text-lg font-bold">{brl(o.totalCents)}</div>}
      </li>
    );
  }
  const step = ETAPAS.indexOf(o.status as (typeof ETAPAS)[number]);
  const pronto = o.status === "pronto";
  return (
    <li className="rounded-[16px] bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-tinta-2">
          Pedido das {hora(o.createdAt)}
        </span>
        <span className={`flex items-center gap-1.5 font-display text-base font-bold ${o.status === "cancelado" ? "text-tinta-2 line-through" : pronto ? "text-goiabada" : "text-jabuticaba"}`}>
          {pronto && <Acento className="w-5 animate-aceno text-manga" />}
          {STATUS_LABEL[o.status]}
        </span>
      </div>
      {o.status !== "cancelado" && (
        <div className="mt-3 grid grid-cols-4 gap-1" aria-hidden>
          {ETAPAS.map((e, i) => <span key={e} className={`h-1.5 rounded-full ${i <= step ? "bg-manga" : "bg-loucca-2"}`} />)}
        </div>
      )}
      <ul className="mt-3 text-base">
        {o.lines.map((l, i) => (
          <li key={i}>{l.qty}× {l.name}{l.note && <span className="text-tinta-2"> ({l.note})</span>}
            {(l.variant || l.extras?.length) && <span className="block text-sm text-tinta-2">{descreverEscolhas(l.variant, l.extras)}</span>}
          </li>
        ))}
      </ul>
      {o.status === "cancelado" && (
        <p className="mt-2 rounded-[10px] bg-[#f7dde4] px-3 py-2 text-base text-goiabada">
          <b>Cancelado pela casa</b>{o.cancelReason ? `: ${o.cancelReason}` : ""}. Não entra na conta.
        </p>
      )}
      <div className={`preco mt-2 text-right text-lg font-bold ${o.status === "cancelado" ? "text-tinta-2 line-through" : ""}`}>{o.totalCents === 0 && o.lines.some((l) => l.rodizio) ? "Rodízio" : brl(o.totalCents)}</div>
    </li>
  );
}

function Stepper({ value, onChange, min = 1 }: { value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="flex items-center rounded-[12px] bg-loucca-2">
      <button aria-label="Menos" onClick={() => onChange(Math.max(min, value - 1))} className="rounded-[12px] p-2.5 transition hover:bg-loucca-3 active:scale-90">
        <Minus className="size-4" strokeWidth={3} />
      </button>
      <span className="preco w-7 text-center text-lg font-bold">{value}</span>
      <button aria-label="Mais" onClick={() => onChange(Math.min(30, value + 1))} className="rounded-[12px] p-2.5 transition hover:bg-loucca-3 active:scale-90">
        <Plus className="size-4" strokeWidth={3} />
      </button>
    </div>
  );
}

function ItemSheet({ item, gratis, onClose, onAdd }: { item: MenuItem | null; gratis: boolean; onClose: () => void; onAdd: (l: CartLine) => void }) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  // Uma variação só já vem marcada; com várias, o cliente escolhe (tamanho errado é prato voltando).
  const disponiveis = item?.variants.filter((v) => v.available) ?? [];
  const [variantId, setVariantId] = useState<string | null>(disponiveis.length === 1 ? disponiveis[0].id : null);
  const [choices, setChoices] = useState<Escolha[]>([]);
  const [tentou, setTentou] = useState(false);
  if (!item) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;

  const res = calcular(item, variantId, choices);
  const qtdDe = (gid: string, oid: string) => choices.find((c) => c.groupId === gid && c.optionId === oid)?.qty ?? 0;
  const noGrupo = (gid: string) => choices.filter((c) => c.groupId === gid).reduce((s, c) => s + c.qty, 0);

  function trocarVariacao(id: string) {
    setVariantId(id);
    // corta o que passou do novo limite (ex.: G → M deixa 1 proteína)
    setChoices((cs) => {
      const out: Escolha[] = [];
      for (const g of item!.groups) {
        let resta = limiteDoGrupo(g, id).max;
        for (const c of cs.filter((x) => x.groupId === g.id)) {
          const q = Math.min(c.qty, resta);
          if (q > 0) out.push({ ...c, qty: q });
          resta -= q;
        }
      }
      return out;
    });
  }
  function mudar(gid: string, oid: string, q: number, unico: boolean) {
    setChoices((cs) => {
      const resto = unico ? cs.filter((c) => c.groupId !== gid) : cs.filter((c) => !(c.groupId === gid && c.optionId === oid));
      return q > 0 ? [...resto, { groupId: gid, optionId: oid, qty: q }] : resto;
    });
  }

  const chip = (min: number, max: number) =>
    min === 0 ? `Opcional · até ${max}` : min === max ? `Escolha ${min}` : `Escolha de ${min} a ${max}`;
  const opcaoCls = (on: boolean, off: boolean) =>
    `flex w-full items-center gap-3 rounded-[12px] px-4 py-3 text-left text-lg transition active:scale-[0.99] ${on ? "bg-jabuticaba text-white" : off ? "bg-white text-tinta-2/50" : "bg-white hover:bg-loucca-2"}`;

  return (
    <Sheet open onClose={onClose} title={item.name}
      cover={
        <div className="relative aspect-[4/3] max-h-[34svh] w-full shrink-0">
          <FotoPrato photo={item.photo} name={item.name} sizes="(min-width: 640px) 576px, 100vw" tamanho="grande" />
        </div>
      }>
      {gratis && (
        <p className="mb-3 flex items-center gap-2 rounded-[12px] bg-manga px-4 py-2.5 font-display text-base font-bold text-sobre-manga">
          <Acento className="w-5" /> Incluso no seu rodízio
        </p>
      )}
      {item.description && <p className="text-lg text-tinta-2">{item.description}</p>}

      {item.variants.length > 0 && (
        <fieldset className="mt-5">
          <legend className="flex w-full items-center justify-between font-display text-xl font-bold">
            {item.variantLabel || "Opção"}
            <span className={`rounded-[8px] px-2 py-0.5 font-sans text-sm font-semibold ${tentou && !variantId ? "bg-goiabada text-white" : "bg-loucca-2 text-tinta-2"}`}>Obrigatório</span>
          </legend>
          <div className="mt-2 space-y-1.5">
            {item.variants.map((v) => (
              <button key={v.id} type="button" disabled={!v.available} onClick={() => trocarVariacao(v.id)} aria-pressed={variantId === v.id}
                className={opcaoCls(variantId === v.id, !v.available)}>
                <span className={`grid size-6 shrink-0 place-items-center rounded-full ${variantId === v.id ? "bg-manga text-sobre-manga" : "ring-2 ring-loucca-3"}`}>
                  {variantId === v.id && <Check className="size-4" strokeWidth={3} />}
                </span>
                <span className="flex-1 font-semibold">{v.name}{!v.available && " · acabou"}</span>
                {!gratis && <span className="preco font-bold">{brl(v.priceCents)}</span>}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {item.groups.map((g) => {
        const lim = limiteDoGrupo(g, variantId);
        if (lim.max === 0) return null;
        const n = noGrupo(g.id);
        const unico = lim.max === 1 && !g.repetir;
        const falta = tentou && n < lim.min;
        return (
          <fieldset key={g.id} className="mt-6">
            <legend className="flex w-full items-center justify-between gap-3 font-display text-xl font-bold">
              {g.name}
              <span className={`shrink-0 rounded-[8px] px-2 py-0.5 font-sans text-sm font-semibold ${falta ? "bg-goiabada text-white" : n >= lim.max ? "bg-manga text-sobre-manga" : "bg-loucca-2 text-tinta-2"}`}>
                {lim.max > 1 && n > 0 ? `${n} de ${lim.max}` : chip(lim.min, lim.max)}
              </span>
            </legend>
            {g.gratis > 0 && <p className="text-sm text-tinta-2">{g.gratis === 1 ? "A primeira é grátis" : `As ${g.gratis} primeiras são grátis`}</p>}
            <div className="mt-2 space-y-1.5">
              {g.options.map((o) => {
                const q = qtdDe(g.id, o.id);
                const cheio = n >= lim.max && q === 0 && !unico;
                const off = !o.available || cheio;
                const preco = !gratis && o.priceCents > 0 && <span className="preco font-bold">+ {brl(o.priceCents)}</span>;
                if (g.repetir) {
                  return (
                    <div key={o.id} className={`${opcaoCls(q > 0, !o.available)} cursor-default`}>
                      <span className="flex-1 font-semibold">{o.name}{!o.available && " · acabou"}</span>
                      {preco}
                      {o.available && (
                        <span className="flex items-center rounded-[10px] bg-loucca-2 text-jabuticaba">
                          <button type="button" aria-label={`Menos ${o.name}`} disabled={q === 0} onClick={() => mudar(g.id, o.id, q - 1, false)} className="px-3 py-1.5 disabled:opacity-30"><Minus className="size-4" strokeWidth={3} /></button>
                          <span className="preco w-5 text-center font-bold">{q}</span>
                          <button type="button" aria-label={`Mais ${o.name}`} disabled={n >= lim.max} onClick={() => mudar(g.id, o.id, q + 1, false)} className="px-3 py-1.5 disabled:opacity-30"><Plus className="size-4" strokeWidth={3} /></button>
                        </span>
                      )}
                    </div>
                  );
                }
                return (
                  <button key={o.id} type="button" disabled={off} aria-pressed={q > 0} onClick={() => mudar(g.id, o.id, q ? 0 : 1, unico)} className={opcaoCls(q > 0, off)}>
                    <span className={`grid size-6 shrink-0 place-items-center ${unico ? "rounded-full" : "rounded-[7px]"} ${q > 0 ? "bg-manga text-sobre-manga" : "ring-2 ring-loucca-3"}`}>
                      {q > 0 && <Check className="size-4" strokeWidth={3} />}
                    </span>
                    <span className="flex-1 font-semibold">{o.name}{!o.available && " · acabou"}</span>
                    {preco}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <label className="mt-6 block text-base font-semibold">
        Alguma observação pra cozinha?
        <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 140))} placeholder="Ex.: sem cebola, bem passado"
          className="mt-2 w-full rounded-[12px] border-2 border-loucca-3 bg-white px-4 py-3 text-lg font-normal outline-none placeholder:text-tinta-2/70 focus:border-jabuticaba" />
      </label>
      <div className="sticky bottom-0 -mx-6 mt-6 flex items-center gap-3 bg-loucca px-6 pb-1 pt-3">
        <Stepper value={qty} onChange={setQty} />
        <button onClick={() => {
          if (!res.ok) return setTentou(true);
          onAdd({ itemId: item.id, qty, note: note.trim(), ...(temOpcoes(item) ? { variantId, choices } : {}) });
        }}
          className={`flex flex-1 items-center justify-between gap-3 rounded-[12px] px-5 py-3.5 font-display text-lg font-bold transition active:scale-[0.98] ${res.ok ? "bg-manga text-sobre-manga hover:bg-manga-hover" : "bg-loucca-3 text-jabuticaba"}`}>
          <span className="truncate">{res.ok ? "Adicionar" : res.erro}</span>
          {res.ok && <span className="preco shrink-0">{gratis ? "No rodízio" : brl(res.unitCents * qty)}</span>}
        </button>
      </div>
    </Sheet>
  );
}

type MesaStatus = { id: string; number: number; token: string; ocupada: boolean };

/** Menu do garçom: senha da casa, depois trocar a mesa, fechar a conta ou abrir o painel. */
function MenuGarcom({ token, mesa, demo, onClose, onLiberada, onTrocada }: {
  token: string; mesa: number; demo: boolean;
  onClose: () => void; onLiberada: () => void; onTrocada: () => void;
}) {
  const [pin, setPin] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [menu, setMenu] = useState<{ slug: string; mesas: MesaStatus[] } | null>(null);
  const [tela, setTela] = useState<"menu" | "trocar" | "fechar" | "naoPagou">("menu");
  const [motivo, setMotivo] = useState("");
  const [levada, setLevada] = useState<{ token: string; number: number } | null>(null);
  const url = `/api/mesa/${token}/equipe`;
  const router = useRouter();

  async function chamar<T>(body: Record<string, unknown>) {
    setErro(null);
    setCarregando(true);
    try { return await api<T>(url, { pin, ...body }); }
    catch (e) { setErro((e as Error).message); return null; }
    finally { setCarregando(false); }
  }
  async function entrar(p = pin) {
    if (p.length < 4) return;
    const r = await api<{ slug: string; mesas: MesaStatus[] }>(url, { pin: p, action: "entrar" }).catch((e: Error) => { setErro(e.message); setPin(""); return null; });
    if (r) setMenu(r);
  }
  const digito = (d: string) => { setErro(null); setPin((p) => (p.length < 8 ? p + d : p)); };

  const titulo = !menu ? "Área do garçom" : levada ? "Conta trocada" : tela === "trocar" ? `Levar a mesa ${mesa} pra…` : tela === "fechar" ? "Cliente pagou" : tela === "naoPagou" ? "Cliente não pagou" : `Mesa ${mesa}`;
  const btn = "flex w-full items-center justify-between rounded-[14px] px-5 py-4 text-left font-display text-lg font-bold transition active:scale-[0.99]";
  return (
    <Sheet open onClose={onClose} title={titulo}>
      {!menu ? (
        <form onSubmit={(e) => { e.preventDefault(); entrar(); }}>
          <p className="text-base text-tinta-2">Só pra equipe da casa. Digite a senha do tablet.{demo && <> No exemplo, a senha é <b className="preco text-jabuticaba">1234</b>.</>}</p>
          <div className="mt-4 flex justify-center gap-2.5" aria-live="polite" aria-label={`${pin.length} números digitados`}>
            {Array.from({ length: Math.max(4, pin.length) }, (_, k) => (
              <span key={k} className={`size-4 rounded-full ${k < pin.length ? "bg-jabuticaba" : "bg-loucca-3"}`} />
            ))}
          </div>
          {erro && <p role="alert" className="mt-3 text-center text-base font-semibold text-goiabada">{erro}</p>}
          <div className="mx-auto mt-5 grid max-w-xs grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button type="button" key={d} onClick={() => digito(d)} className="preco rounded-[14px] bg-white py-4 text-2xl font-bold transition active:scale-95 active:bg-loucca-2">{d}</button>
            ))}
            <button type="button" aria-label="Apagar" onClick={() => setPin((p) => p.slice(0, -1))} className="grid place-items-center rounded-[14px] py-4 text-tinta-2 active:scale-95"><Delete className="size-6" /></button>
            <button type="button" onClick={() => digito("0")} className="preco rounded-[14px] bg-white py-4 text-2xl font-bold transition active:scale-95 active:bg-loucca-2">0</button>
            <button disabled={pin.length < 4} className="rounded-[14px] bg-manga py-4 font-display text-lg font-bold text-sobre-manga transition active:scale-95 disabled:opacity-40">OK</button>
          </div>
        </form>
      ) : levada ? (
        <div>
          <p className="text-lg">Os pedidos e a conta agora estão na <b>mesa {levada.number}</b>. A mesa {mesa} ficou livre.</p>
          <div className="mt-5 space-y-2">
            <button onClick={() => router.push(`/m/${levada.token}`)} className={`${btn} bg-manga text-sobre-manga`}>Levar este aparelho pra mesa {levada.number}</button>
            <button onClick={() => { onTrocada(); onClose(); }} className={`${btn} bg-white`}>Este tablet fica na mesa {mesa}</button>
          </div>
          <p className="mt-3 text-sm text-tinta-2">Celular do cliente (QR): leve junto. Tablet fixo na mesa: deixe onde está.</p>
        </div>
      ) : tela === "trocar" ? (
        <div>
          <p className="text-base text-tinta-2">Mesas livres. A conta da mesa {mesa} vai inteira pra que você tocar.</p>
          <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-5">
            {menu.mesas.map((m) => {
              const atual = m.number === mesa;
              return (
                <button key={m.id} disabled={atual || m.ocupada || carregando}
                  onClick={async () => { const r = await chamar<{ token: string; number: number }>({ action: "trocar", to: m.id }); if (r) setLevada(r); }}
                  className={`preco flex aspect-square flex-col items-center justify-center rounded-[14px] text-2xl font-extrabold transition active:scale-95 ${atual ? "bg-jabuticaba text-white" : m.ocupada ? "bg-loucca-2 text-tinta-2/40" : "bg-white hover:bg-manga"}`}>
                  {m.number}
                  <span className="font-sans text-xs font-semibold">{atual ? "esta" : m.ocupada ? "ocupada" : "livre"}</span>
                </button>
              );
            })}
          </div>
          {erro && <p role="alert" className="mt-3 text-base font-semibold text-goiabada">{erro}</p>}
          <button onClick={() => setTela("menu")} className="mt-4 text-base font-semibold text-tinta-2">← Voltar</button>
        </div>
      ) : tela === "fechar" ? (
        <div>
          <p className="text-lg">Fechar a conta da mesa {mesa} como paga? A mesa volta zerada: o próximo cliente não vê nada da conta anterior.</p>
          {erro && <p role="alert" className="mt-3 text-base font-semibold text-goiabada">{erro}</p>}
          <div className="mt-5 space-y-2">
            <button disabled={carregando} onClick={async () => { if (await chamar({ action: "liberar" })) { onLiberada(); onClose(); } }}
              className={`${btn} bg-jabuticaba text-white disabled:opacity-60`}>{carregando ? "Fechando…" : "Fechar a conta e liberar a mesa"}</button>
            <button onClick={() => setTela("menu")} className={`${btn} bg-white`}>Voltar</button>
          </div>
        </div>
      ) : tela === "naoPagou" ? (
        <div>
          <p className="text-lg">O que aconteceu? Fica guardado nas Finanças do painel, junto com os cancelados, e a mesa {mesa} volta zerada.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {["Saiu sem pagar", "Cartão recusado", "Vai pagar depois", "Cortesia da casa"].map((m) => (
              <button key={m} onClick={() => setMotivo(m)}
                className={`rounded-full px-4 py-2 text-base font-semibold transition active:scale-95 ${motivo === m ? "bg-jabuticaba text-white" : "bg-white hover:bg-loucca-2"}`}>{m}</button>
            ))}
          </div>
          <textarea value={motivo} onChange={(e) => setMotivo(e.target.value.slice(0, 200))} rows={3} placeholder="Ou escreva o que foi"
            className="mt-3 w-full resize-none rounded-[14px] border-2 border-loucca-3 bg-white px-4 py-3 text-lg outline-none focus:border-jabuticaba" />
          {erro && <p role="alert" className="mt-3 text-base font-semibold text-goiabada">{erro}</p>}
          <div className="mt-4 space-y-2">
            <button disabled={carregando || motivo.trim().length < 3}
              onClick={async () => { if (await chamar({ action: "liberar", naoPagou: motivo.trim() })) { onLiberada(); onClose(); } }}
              className={`${btn} justify-center bg-goiabada text-white disabled:opacity-50`}>{carregando ? "Fechando…" : "Enviar e fechar a conta"}</button>
            <button onClick={() => setTela("menu")} className={`${btn} bg-white`}>Voltar</button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <button onClick={() => setTela("trocar")} className={`${btn} bg-white`}>Trocar de mesa <span className="font-sans text-sm font-semibold text-tinta-2">leva os pedidos junto</span></button>
          <button onClick={() => setTela("fechar")} className={`${btn} bg-white`}>Cliente pagou <span className="font-sans text-sm font-semibold text-tinta-2">fechar a conta</span></button>
          <button onClick={() => { setMotivo(""); setTela("naoPagou"); }} className={`${btn} bg-white`}>Cliente não pagou <span className="font-sans text-sm font-semibold text-tinta-2">fechar a conta e dizer o motivo</span></button>
          <button onClick={() => router.push(`/painel/${menu.slug}`)} className={`${btn} bg-white`}>Abrir o painel da casa <span className="font-sans text-sm font-semibold text-tinta-2">pede o login</span></button>
          <button onClick={onClose} className={`${btn} justify-center bg-manga text-sobre-manga`}>Voltar pro cardápio</button>
        </div>
      )}
    </Sheet>
  );
}

/**
 * Faixa no alto do cardápio. Antes: convite pro rodízio. Depois: quantas pessoas e o que vale.
 * A folha pergunta quantas pessoas; o servidor lança "Rodízio × N" na conta.
 */
function FaixaRodizio({ rodizio, pessoas, cardapio, onTrocar, onAbrir }: {
  rodizio: Rodizio; pessoas: number; cardapio: Cardapio; onTrocar: (c: Cardapio) => void; onAbrir: () => void;
}) {
  if (pessoas > 0) {
    // mesa no rodízio: duas abas grandes. Quem está na carta pede pela outra, na mesma conta.
    const aba = (c: Cardapio, titulo: string, sub: string) => (
      <button role="tab" aria-selected={cardapio === c} onClick={() => onTrocar(c)}
        className={`flex min-w-0 flex-1 items-center gap-3 rounded-[12px] px-4 py-3 text-left transition active:scale-[0.98] ${cardapio === c ? "bg-manga text-sobre-manga" : "text-white hover:bg-white/10"}`}>
        <Acento className={`w-6 shrink-0 ${cardapio === c ? "text-jabuticaba" : "text-white/30"}`} />
        <span className="min-w-0"><span className="block font-display text-lg font-extrabold leading-tight md:text-xl">{titulo}</span>
          <span className={`block truncate text-sm ${cardapio === c ? "" : "text-white/70"}`}>{sub}</span></span>
      </button>
    );
    return (
      <div className="rounded-[16px] bg-jabuticaba p-2 text-white">
        <div role="tablist" aria-label="Cardápio" className="flex gap-2">
          {aba("rodizio", rodizio.nome, `${pessoas} ${pessoas > 1 ? "pessoas" : "pessoa"} · à vontade`)}
          {aba("carta", "À la carte", "bebidas e quem não está no rodízio")}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 pb-1 pt-2.5">
          <p className="text-sm text-white/80">
            {cardapio === "rodizio"
              ? `Peça à vontade.${rodizio.limite > 0 ? ` Até ${rodizio.limite} itens por rodada.` : ""} Bebidas ficam no À la carte.`
              : "Pedidos à la carte são cobrados à parte, na mesma conta da mesa."}
          </p>
          <button onClick={onAbrir} className="text-sm font-bold text-manga hover:underline">Chegou mais gente pro rodízio?</button>
        </div>
      </div>
    );
  }
  return (
    <button onClick={onAbrir} className="group flex w-full flex-wrap items-center gap-x-4 gap-y-3 rounded-[16px] bg-jabuticaba px-5 py-4 text-left text-white transition active:scale-[0.99]">
      <Acento className="w-8 shrink-0 text-manga" />
      {/* basis: no celular o preço e o botão descem pra linha de baixo, em vez de espremer o nome uma palavra por linha */}
      <span className="min-w-0 flex-1 basis-[12rem]">
        <span className="block font-display text-xl font-extrabold leading-tight md:text-2xl">{rodizio.nome} à vontade</span>
        <span className="block text-base text-white/80">{rodizio.detalhe || "Ou peça à la carte, item por item."}</span>
      </span>
      <span className="flex shrink-0 items-center gap-3">
        <span className="preco text-right leading-none"><span className="block text-2xl font-extrabold">{brl(rodizio.precoCents)}</span><span className="text-sm text-white/70">por pessoa</span></span>
        <span className="rounded-[12px] bg-manga px-4 py-3 font-display font-bold text-sobre-manga transition group-hover:bg-manga-hover">Quero rodízio</span>
      </span>
    </button>
  );
}

function EntrarRodizio({ rodizio, jaSao, onClose, onConfirmar }: { rodizio: Rodizio; jaSao: number; onClose: () => void; onConfirmar: (n: number) => Promise<void> }) {
  const [n, setN] = useState(jaSao ? 1 : 2);
  const [indo, setIndo] = useState(false);
  const max = 30 - jaSao;
  return (
    <Sheet open onClose={onClose} title={jaSao ? "Chegou mais gente?" : `${rodizio.nome} à vontade`}>
      <p className="text-lg text-tinta-2">
        {jaSao
          ? `A mesa já tem ${jaSao} no ${rodizio.nome.toLowerCase()}. Quantas pessoas entram agora?`
          : "Quantas pessoas vão comer no rodízio? O valor entra na conta e os pratos marcados “No rodízio” passam a sair sem custo."}
      </p>
      {rodizio.detalhe && !jaSao && <p className="mt-3 rounded-[12px] bg-white px-4 py-3 text-base">{rodizio.detalhe}</p>}
      <div className="mt-6 flex items-center justify-between gap-4 rounded-[16px] bg-white p-4">
        <span className="font-display text-xl font-bold">{n} {n > 1 ? "pessoas" : "pessoa"}</span>
        <Stepper value={n} onChange={(v) => setN(Math.min(max, Math.max(1, v)))} />
      </div>
      <dl className="mt-4 flex items-baseline justify-between px-1 text-lg">
        <dt>{n} × {brl(rodizio.precoCents)}</dt>
        <dd className="preco text-2xl font-extrabold">{brl(n * rodizio.precoCents)}</dd>
      </dl>
      <p className="mt-1 px-1 text-sm text-tinta-2">Bebidas e o que não estiver marcado “No rodízio” são cobrados à parte. Quem não for no rodízio pede à la carte normalmente.</p>
      <button disabled={indo || max < 1} onClick={async () => { setIndo(true); await onConfirmar(n); setIndo(false); }}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-[12px] bg-manga px-5 py-4 font-display text-lg font-bold text-sobre-manga transition hover:bg-manga-hover active:scale-[0.99] disabled:opacity-60">
        {indo ? "Abrindo o rodízio…" : jaSao ? `Pôr mais ${n} no rodízio` : `Começar o rodízio`}
      </button>
    </Sheet>
  );
}
