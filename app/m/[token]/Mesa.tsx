"use client";
import Image from "next/image";
import { FotoPrato } from "@/components/FotoPrato";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Minus, Plus, Receipt, Search, ShoppingBag, X } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { Acento } from "@/components/Marca";
import { api, usePolling } from "@/lib/client";
import { brl, contaDaMesa, pct, STATUS_LABEL, type CallType, type MenuItem, type Order, type TableView } from "@/lib/types";

type CartLine = { itemId: string; qty: number; note: string };

const ETAPAS = ["recebido", "preparando", "pronto", "entregue"] as const;

export default function MesaPage() {
  const { token } = useParams<{ token: string }>();
  const { data, error, refresh } = usePolling<TableView>(`/api/mesa/${token}`, 4000);

  const cartKey = `mesai:carrinho:${token}`;
  // O carrinho só aparece depois que o cardápio carrega, então ler o localStorage aqui não dá diferença de hidratação.
  const [cart, setCart] = useState<CartLine[]>(() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(localStorage.getItem(cartKey) ?? "[]"); } catch { return []; }
  });
  useEffect(() => { localStorage.setItem(cartKey, JSON.stringify(cart)); }, [cart, cartKey]);

  const [picking, setPicking] = useState<MenuItem | null>(null);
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

  // Marca no menu de categorias a seção que está na tela.
  const catIds = data?.categories.map((c) => c.id).join(",");
  useEffect(() => {
    if (!catIds) return;
    const ids = catIds.split(",");
    // Ativa = a última seção cujo título já passou de 30% da tela. No fim da lista, a última categoria.
    const calcular = (e?: Event) => {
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
  const cartValid = cart.filter((l) => itemsById.get(l.itemId)?.available);
  const cartCount = cartValid.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cartValid.reduce((s, l) => s + (itemsById.get(l.itemId)?.priceCents ?? 0) * l.qty, 0);
  const conta = contaDaMesa(data?.orders ?? [], data?.restaurant.serviceFeePct ?? 0);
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

  function addToCart(itemId: string, qty: number, note: string) {
    setCart((c) => {
      const same = c.find((l) => l.itemId === itemId && l.note === note);
      if (same) return c.map((l) => (l === same ? { ...l, qty: l.qty + qty } : l));
      return [...c, { itemId, qty, note }];
    });
  }

  async function send() {
    if (sendLock.current || cartValid.length === 0) return;
    sendLock.current = true;
    setSending(true);
    try {
      await api("/api/pedido", { token, lines: cartValid });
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

  if (!data) {
    return (
      <main className="flex flex-1 items-center justify-center p-8 text-center text-lg">
        {error ? <p>{error}. Confira o QR code da mesa.</p> : <p>Abrindo o cardápio…</p>}
      </main>
    );
  }

  const waiterCalled = data.openCalls.some((c) => c.type === "garcom");
  const billCalled = data.openCalls.some((c) => c.type === "conta");
  const r = data.restaurant;
  const categorias = data.categories.filter((c) => data.items.some((i) => i.categoryId === c.id));

  const termo = busca.trim().toLowerCase();
  const visiveis = termo
    ? data.items.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(termo))
    : data.items;
  const catAtiva = activeCat ?? categorias[0]?.id;

  const botaoGarcom = (extra = "") => (
    <button onClick={() => call("garcom")} disabled={waiterCalled}
      className={`flex items-center justify-center gap-2 rounded-[12px] px-3 py-3 font-display text-base font-bold transition active:scale-95 md:px-5 md:text-lg ${waiterCalled ? "bg-goiabada text-white" : "bg-white text-jabuticaba hover:bg-loucca-2"} ${extra}`}>
      <Acento className={`w-6 ${waiterCalled ? "animate-aceno text-manga" : "text-manga-escura"}`} />
      <span className="hidden sm:inline">{waiterCalled ? "Garçom a caminho" : "Chamar garçom"}</span>
      <span className="sm:hidden">{waiterCalled ? "Vindo" : "Garçom"}</span>
    </button>
  );
  const botaoConta = (extra = "") => (
    <button onClick={() => setOrdersOpen(true)} disabled={data.orders.length === 0} aria-label="Ver a conta"
      className={`flex items-center justify-center gap-2 rounded-[12px] px-3 py-3 font-display text-base font-bold transition active:scale-95 disabled:opacity-40 md:px-5 md:text-lg ${billCalled ? "bg-goiabada text-white" : "bg-white text-jabuticaba hover:bg-loucca-2"} ${extra}`}>
      {billCalled ? <Check className="size-5" /> : <Receipt className="size-5" />}
      <span className="hidden sm:inline">{billCalled ? "Conta pedida" : "Ver a conta"}</span>
    </button>
  );
  const botaoPedido = (extra = "") => (
    <button onClick={() => setCartOpen(true)} disabled={cartCount === 0}
      className={`flex items-center justify-between gap-3 rounded-[12px] bg-manga px-4 py-3 font-display font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:bg-jabuticaba-2 disabled:text-white/60 ${extra}`}>
      <span className="flex items-center gap-2 text-base md:text-lg">
        <ShoppingBag className="size-5" />
        {cartCount > 0 ? <>Meu pedido <span className="font-sans font-semibold">· {cartCount}</span></> : "Meu pedido"}
      </span>
      {cartCount > 0 && <span className="preco text-lg md:text-xl">{brl(cartTotal)}</span>}
    </button>
  );

  return (
    <main className="flex-1 pb-32 lg:flex lg:h-svh lg:min-h-0 lg:flex-none lg:flex-col lg:overflow-hidden lg:pb-0">
      {/* Tablet: barra de cima com a casa, a mesa, a busca e as ações */}
      <header className="hidden shrink-0 items-center gap-4 bg-jabuticaba px-5 py-3.5 text-white lg:flex">
        <div className="min-w-0">
          <div className="truncate font-display text-2xl font-extrabold leading-none tracking-[-0.02em]">{r.name}</div>
          {r.tagline && <div className="mt-1 truncate text-sm text-white/75">{r.tagline}</div>}
        </div>
        <span className="flex shrink-0 items-center gap-2 rounded-[12px] bg-manga px-3.5 py-2.5 font-display text-xl font-extrabold text-jabuticaba">
          <Acento className="w-5 text-jabuticaba" /> Mesa {data.table.number}
        </span>
        <label className="ml-2 flex min-w-0 flex-1 items-center gap-2 rounded-[12px] bg-jabuticaba-2 px-4 py-3 focus-within:ring-2 focus-within:ring-manga">
          <Search className="size-5 shrink-0 text-white/70" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar no cardápio"
            className="w-full min-w-0 bg-transparent text-lg text-white outline-none placeholder:text-white/60" />
        </label>
        {botaoGarcom()}
        {botaoConta()}
        {botaoPedido("min-w-[210px]")}
      </header>

      {/* Celular: capa com o nome da casa */}
      <header className="relative h-[34svh] min-h-60 overflow-hidden bg-jabuticaba md:h-[38svh] lg:hidden">
        {r.coverPhoto && <Image src={r.coverPhoto} alt="" fill priority sizes="100vw" className="animate-deriva object-cover opacity-80" />}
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
      <nav aria-label="Categorias" className="sticky top-0 z-10 bg-loucca/95 backdrop-blur lg:hidden">
        <div className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 py-3 md:px-6">
          {categorias.map((c) => (
            <a key={c.id} href={`#cat-${c.id}`}
              className={`flex shrink-0 items-center gap-2 rounded-[12px] px-4 py-2.5 font-display text-lg font-bold transition active:scale-95 ${catAtiva === c.id ? "bg-jabuticaba text-white" : "text-jabuticaba hover:bg-loucca-2"}`}>
              {catAtiva === c.id && <Acento className="w-5 text-manga" />}
              {c.name}
            </a>
          ))}
        </div>
      </nav>

      <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[240px_1fr]">
        {/* Tablet: categorias na lateral */}
        <nav aria-label="Categorias" className="hidden flex-col gap-1.5 overflow-y-auto bg-jabuticaba-2 p-3 lg:flex">
          {categorias.map((c) => (
            <a key={c.id} href={`#cat-${c.id}`} onClick={() => setBusca("")}
              className={`flex items-center gap-3 rounded-[14px] px-4 py-5 font-display text-xl font-bold transition active:scale-[0.97] ${catAtiva === c.id && !termo ? "bg-manga text-jabuticaba" : "text-white hover:bg-jabuticaba-3"}`}>
              <Acento className={`w-6 shrink-0 ${catAtiva === c.id && !termo ? "text-jabuticaba" : "text-white/25"}`} />
              {c.name}
            </a>
          ))}
          {(r.address || r.hours) && <p className="mt-auto px-2 pt-6 text-sm leading-snug text-white/60">{[r.address, r.hours].filter(Boolean).join(" · ")}</p>}
        </nav>

        <div className="lg:min-h-0 lg:overflow-y-auto lg:pb-10">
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
          {data.orders.length > 0 && (
            <div className="mx-auto mt-3 max-w-6xl px-4 md:px-8 lg:mt-5 lg:px-6">
              <button onClick={() => setOrdersOpen(true)}
                className={`flex w-full items-center justify-between gap-4 rounded-[16px] px-5 py-4 text-left transition active:scale-[0.99] ${prontos ? "bg-goiabada text-white" : "bg-white text-jabuticaba hover:bg-loucca-2"}`}>
                <span className="flex items-center gap-3 text-base font-semibold md:text-lg">
                  <Acento className={`w-6 ${prontos ? "animate-aceno text-manga" : "text-manga-escura"}`} />
                  {prontos
                    ? `${prontos} pedido${prontos > 1 ? "s" : ""} pronto${prontos > 1 ? "s" : ""}, já vai pra mesa`
                    : activeOrders.length > 0
                      ? `${activeOrders.length} pedido${activeOrders.length > 1 ? "s" : ""} · ${STATUS_LABEL[activeOrders[0].status].toLowerCase()}`
                      : "Tudo entregue · ver a conta"}
                </span>
                <span className="preco shrink-0 text-lg font-bold">{brl(tableTotal)}</span>
              </button>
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
                          <span className="flex flex-1 flex-col p-3 md:p-4 lg:p-5">
                            <span className="font-display text-lg font-bold leading-tight md:text-xl lg:text-[1.35rem]">{i.name}</span>
                            <span className="mt-1 line-clamp-2 text-sm text-tinta-2 md:text-base lg:line-clamp-3">{i.description}</span>
                            <span className="mt-auto flex items-center justify-between gap-2 pt-3">
                              <span className="preco text-lg font-bold md:text-xl lg:text-2xl">{brl(i.priceCents)}</span>
                              {i.available && (
                                <span className="flex size-10 items-center justify-center rounded-[12px] bg-manga text-jabuticaba transition group-hover:bg-manga-escura group-hover:text-white lg:size-auto lg:gap-1.5 lg:px-4 lg:py-2.5 lg:font-display lg:font-bold">
                                  <Plus className="size-5" strokeWidth={3} /><span className="hidden lg:inline">Adicionar</span>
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
          </div>
        </div>
      </div>

      {/* Celular: barra de baixo com garçom, conta e pedido */}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-loucca/95 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-stretch gap-2 px-3 py-3 md:gap-3 md:px-8">
          {botaoGarcom("ring-2 ring-inset ring-jabuticaba")}
          {botaoConta("ring-2 ring-inset ring-jabuticaba")}
          {botaoPedido("flex-1 disabled:bg-loucca-2 disabled:text-tinta-2")}
        </div>
      </div>

      {toast && (
        <div role="status" className="animate-subir fixed inset-x-0 bottom-24 z-30 lg:bottom-8 mx-auto flex w-fit max-w-[90vw] items-center gap-3 rounded-[12px] bg-jabuticaba px-5 py-3.5 text-base font-semibold text-white shadow-xl">
          <Acento className="w-5 animate-aceno-1 text-manga" />
          {toast}
        </div>
      )}

      <ItemSheet key={picking?.id ?? "nada"} item={picking} onClose={() => setPicking(null)}
        onAdd={(qty, note) => { addToCart(picking!.id, qty, note); setPicking(null); setToast(`${picking!.name} no pedido`); }} />

      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} title={`Pedido da mesa ${data.table.number}`}>
        <ul className="space-y-2">
          {cart.map((l, idx) => {
            const item = itemsById.get(l.itemId);
            if (!item) return null;
            return (
              <li key={idx} className="flex items-center gap-3 rounded-[16px] bg-white p-2 pr-3">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-[12px]">
                  <FotoPrato photo={item.photo} name={item.name} alt="" sizes="64px" tamanho="mini" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-lg font-bold leading-tight">{item.name}</div>
                  {l.note && <div className="text-sm text-tinta-2">“{l.note}”</div>}
                  {!item.available && <div className="text-sm font-semibold text-goiabada">Esgotou, não vai no pedido</div>}
                  <div className="preco text-base font-bold">{brl(item.priceCents * l.qty)}</div>
                </div>
                <Stepper value={l.qty} min={0} onChange={(q) =>
                  setCart((c) => (q === 0 ? c.filter((_, i) => i !== idx) : c.map((x, i) => (i === idx ? { ...x, qty: q } : x))))} />
              </li>
            );
          })}
        </ul>
        <button onClick={send} disabled={sending || cartValid.length === 0}
          className="mt-5 flex w-full items-center justify-between rounded-[12px] bg-manga px-5 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.99] disabled:opacity-60">
          <span>{sending ? "Enviando…" : "Enviar pedido para a cozinha"}</span>
          <span className="preco text-xl">{brl(cartTotal)}</span>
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
                <li key={`${l.name}-${l.priceCents}`} className="flex items-baseline gap-3">
                  <span className="preco w-9 shrink-0 font-bold">{l.qty}×</span>
                  <span className="min-w-0 flex-1">{l.name}<span className="preco ml-2 text-sm text-tinta-2">{brl(l.priceCents)}</span></span>
                  <span className="preco font-bold">{brl(l.totalCents)}</span>
                </li>
              ))}
            </ul>
          )}
          <dl className="mt-4 space-y-1.5 border-t-2 border-dashed border-loucca-3 pt-4 text-lg">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="preco font-bold">{brl(conta.subtotalCents)}</dd></div>
            {conta.taxaPct > 0 && (
              <div className="flex justify-between"><dt>Taxa de serviço ({pct(conta.taxaPct)})</dt><dd className="preco font-bold">{brl(conta.taxaCents)}</dd></div>
            )}
          </dl>
          <div className="mt-3 flex items-center justify-between rounded-[12px] bg-jabuticaba px-4 py-3.5 text-white">
            <span className="font-display text-xl font-bold">Total</span>
            <span className="preco text-3xl font-extrabold">{brl(conta.totalCents)}</span>
          </div>
          {conta.taxaPct > 0 && <p className="mt-2 text-sm text-tinta-2">A taxa de serviço é opcional. Se não quiser pagar, é só avisar o garçom.</p>}
        </section>

        <button onClick={() => call("conta")} disabled={billCalled || conta.linhas.length === 0}
          className={`mt-4 flex w-full items-center justify-center gap-2.5 rounded-[12px] px-5 py-4 font-display text-lg font-bold transition active:scale-[0.99] disabled:cursor-default ${billCalled ? "bg-goiabada text-white" : "bg-manga text-jabuticaba hover:bg-[#ffbd26] disabled:opacity-50"}`}>
          {billCalled ? <><Acento className="w-6 animate-aceno text-manga" /> Conta pedida, o garçom já vem</> : <><Receipt className="size-5" /> Pedir a conta ao garçom</>}
        </button>

        <h3 className="mt-8 font-display text-xl font-extrabold">Pedidos da mesa</h3>
        <ul className="mt-3 space-y-3">
          {data.orders.map((o) => <PedidoCard key={o.id} o={o} />)}
        </ul>
      </Sheet>
    </main>
  );
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function PedidoCard({ o }: { o: Order }) {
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
        {o.lines.map((l, i) => <li key={i}>{l.qty}× {l.name}{l.note && <span className="text-tinta-2"> ({l.note})</span>}</li>)}
      </ul>
      {o.status === "cancelado" && (
        <p className="mt-2 rounded-[10px] bg-[#f7dde4] px-3 py-2 text-base text-goiabada">
          <b>Cancelado pela casa</b>{o.cancelReason ? `: ${o.cancelReason}` : ""}. Não entra na conta.
        </p>
      )}
      <div className={`preco mt-2 text-right text-lg font-bold ${o.status === "cancelado" ? "text-tinta-2 line-through" : ""}`}>{brl(o.totalCents)}</div>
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

function ItemSheet({ item, onClose, onAdd }: { item: MenuItem | null; onClose: () => void; onAdd: (qty: number, note: string) => void }) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  return (
    <Sheet open={!!item} onClose={onClose} title={item?.name ?? ""}
      cover={item && (
        <div className="relative aspect-[4/3] max-h-[40svh] w-full shrink-0">
          <FotoPrato photo={item.photo} name={item.name} sizes="(min-width: 640px) 576px, 100vw" tamanho="grande" />
        </div>
      )}>
      {item && (
        <>
          <p className="text-lg text-tinta-2">{item.description}</p>
          <label className="mt-5 block text-base font-semibold">
            Alguma observação pra cozinha?
            <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 140))} placeholder="Ex.: sem cebola, bem passado"
              className="mt-2 w-full rounded-[12px] border-2 border-loucca-3 bg-white px-4 py-3 text-lg font-normal outline-none placeholder:text-tinta-2/70 focus:border-jabuticaba" />
          </label>
          <div className="mt-6 flex items-center gap-3">
            <Stepper value={qty} onChange={setQty} />
            <button onClick={() => onAdd(qty, note.trim())}
              className="flex flex-1 items-center justify-between rounded-[12px] bg-manga px-5 py-3.5 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98]">
              <span>Adicionar</span><span className="preco">{brl(item.priceCents * qty)}</span>
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
