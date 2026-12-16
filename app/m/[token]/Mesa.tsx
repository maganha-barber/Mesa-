"use client";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Minus, Plus, Receipt } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { Acento } from "@/components/Marca";
import { api, usePolling } from "@/lib/client";
import { brl, STATUS_LABEL, type CallType, type MenuItem, type Order, type TableView } from "@/lib/types";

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

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  // Marca no menu de categorias a seção que está na tela.
  const catIds = data?.categories.map((c) => c.id).join(",");
  useEffect(() => {
    if (!catIds) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActiveCat(vis.target.id.replace("cat-", ""));
      },
      { rootMargin: "-25% 0px -65% 0px" },
    );
    catIds.split(",").forEach((id) => { const el = document.getElementById(`cat-${id}`); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [catIds]);

  const itemsById = useMemo(() => new Map(data?.items.map((i) => [i.id, i]) ?? []), [data]);
  const cartValid = cart.filter((l) => itemsById.get(l.itemId)?.available);
  const cartCount = cartValid.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cartValid.reduce((s, l) => s + (itemsById.get(l.itemId)?.priceCents ?? 0) * l.qty, 0);
  const tableTotal = data?.orders.filter((o) => o.status !== "cancelado").reduce((s, o) => s + o.totalCents, 0) ?? 0;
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

  return (
    <main className="flex-1 pb-32">
      {/* Capa com o nome da casa */}
      <header className="relative h-[34svh] min-h-60 overflow-hidden bg-jabuticaba md:h-[38svh]">
        <Image src={r.coverPhoto} alt={`Salão do ${r.name}`} fill priority sizes="100vw" className="animate-deriva object-cover opacity-80" />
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

      {/* Categorias: a aberta ganha o acento */}
      <nav aria-label="Categorias" className="sticky top-0 z-10 bg-loucca/95 backdrop-blur">
        <div className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 py-3 md:px-6">
          {categorias.map((c) => {
            const on = (activeCat ?? categorias[0]?.id) === c.id;
            return (
              <a key={c.id} href={`#cat-${c.id}`}
                className={`flex shrink-0 items-center gap-2 rounded-[12px] px-4 py-2.5 font-display text-lg font-bold transition active:scale-95 ${on ? "bg-jabuticaba text-white" : "text-jabuticaba hover:bg-loucca-2"}`}>
                {on && <Acento className="w-5 text-manga" />}
                {c.name}
              </a>
            );
          })}
        </div>
      </nav>

      {data.orders.length > 0 && (
        <div className="mx-auto mt-3 max-w-6xl px-4 md:px-8">
          <button onClick={() => setOrdersOpen(true)}
            className={`flex w-full items-center justify-between gap-4 rounded-[16px] px-5 py-4 text-left transition active:scale-[0.99] ${prontos ? "bg-goiabada text-white" : "bg-white text-jabuticaba hover:bg-loucca-2"}`}>
            <span className="flex items-center gap-3 text-base font-semibold md:text-lg">
              <Acento className={`w-6 ${prontos ? "animate-aceno text-manga" : "text-manga-escura"}`} />
              {prontos
                ? `${prontos} pedido${prontos > 1 ? "s" : ""} pronto${prontos > 1 ? "s" : ""}, já vai pra mesa`
                : activeOrders.length > 0
                  ? `${activeOrders.length} pedido${activeOrders.length > 1 ? "s" : ""} · ${STATUS_LABEL[activeOrders[0].status].toLowerCase()}`
                  : "Tudo entregue · ver pedidos"}
            </span>
            <span className="preco shrink-0 text-lg font-bold">{brl(tableTotal)}</span>
          </button>
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4 md:px-8">
        {data.categories.map((c) => {
          const items = data.items.filter((i) => i.categoryId === c.id);
          if (items.length === 0) return null;
          return (
            <section key={c.id} id={`cat-${c.id}`} className="scroll-mt-20 pt-8">
              <h2 className="font-display text-[1.9rem] font-extrabold tracking-[-0.02em]">{c.name}</h2>
              <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
                {items.map((i) => (
                  <li key={i.id}>
                    <button disabled={!i.available} onClick={() => setPicking(i)}
                      className="group flex h-full w-full flex-col overflow-hidden rounded-[16px] bg-white text-left transition hover:-translate-y-0.5 active:scale-[0.98] disabled:cursor-not-allowed disabled:hover:translate-y-0">
                      <span className="relative aspect-[4/3] w-full overflow-hidden bg-loucca-2">
                        <Image src={i.photo} alt={i.name} fill sizes="(min-width: 768px) 33vw, 50vw"
                          className={`object-cover transition duration-500 group-hover:scale-105 ${i.available ? "" : "opacity-60 grayscale"}`} />
                        {!i.available && (
                          <span className="absolute left-2 top-2 rounded-[8px] bg-jabuticaba px-2.5 py-1 text-sm font-semibold text-white">Esgotado hoje</span>
                        )}
                      </span>
                      <span className="flex flex-1 flex-col p-3 md:p-4">
                        <span className="font-display text-lg font-bold leading-tight md:text-xl">{i.name}</span>
                        <span className="mt-1 line-clamp-2 text-sm text-tinta-2 md:text-base">{i.description}</span>
                        <span className="mt-auto flex items-center justify-between gap-2 pt-3">
                          <span className="preco text-lg font-bold md:text-xl">{brl(i.priceCents)}</span>
                          {i.available && (
                            <span className="flex size-10 items-center justify-center rounded-[12px] bg-manga text-jabuticaba transition group-hover:bg-manga-escura group-hover:text-white">
                              <Plus className="size-5" strokeWidth={3} />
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
            <p className="mt-2 text-lg text-tinta-2">Enquanto isso, chame o garçom pelo botão aqui embaixo.</p>
          </div>
        )}
        {(r.address || r.hours) && <p className="mt-12 text-base text-tinta-2">{[r.address, r.hours].filter(Boolean).join(" · ")}</p>}
      </div>

      {/* Barra de baixo: chamar garçom, conta e pedido */}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-loucca/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-stretch gap-2 px-3 py-3 md:gap-3 md:px-8">
          <button onClick={() => call("garcom")} disabled={waiterCalled}
            className={`flex items-center justify-center gap-2 rounded-[12px] border-2 px-3 py-3 font-display text-base font-bold transition active:scale-95 md:px-5 md:text-lg ${waiterCalled ? "border-goiabada bg-goiabada text-white" : "border-jabuticaba bg-white text-jabuticaba hover:bg-loucca-2"}`}>
            {waiterCalled ? <Acento className="w-6 animate-aceno text-manga" /> : <Acento className="w-6 text-manga-escura" />}
            <span className="hidden sm:inline">{waiterCalled ? "Garçom a caminho" : "Chamar garçom"}</span>
            <span className="sm:hidden">{waiterCalled ? "Vindo" : "Garçom"}</span>
          </button>
          <button onClick={() => call("conta")} disabled={billCalled || data.orders.length === 0} aria-label="Pedir a conta"
            className={`flex items-center justify-center gap-2 rounded-[12px] border-2 px-3 py-3 font-display text-base font-bold transition active:scale-95 disabled:opacity-40 md:px-5 md:text-lg ${billCalled ? "border-goiabada bg-goiabada text-white" : "border-jabuticaba bg-white text-jabuticaba hover:bg-loucca-2"}`}>
            {billCalled ? <Check className="size-5" /> : <Receipt className="size-5" />}
            <span className="hidden sm:inline">{billCalled ? "Conta pedida" : "Pedir a conta"}</span>
          </button>
          <button onClick={() => setCartOpen(true)} disabled={cartCount === 0}
            className="flex flex-1 items-center justify-between gap-3 rounded-[12px] bg-manga px-4 py-3 font-display font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:bg-loucca-2 disabled:text-tinta-2">
            <span className="text-base md:text-lg">
              {cartCount > 0 ? <>Ver pedido <span className="font-sans font-semibold">· {cartCount}</span></> : "Escolha um prato"}
            </span>
            {cartCount > 0 && <span className="preco text-lg md:text-xl">{brl(cartTotal)}</span>}
          </button>
        </div>
      </div>

      {toast && (
        <div role="status" className="animate-subir fixed inset-x-0 bottom-24 z-30 mx-auto flex w-fit max-w-[90vw] items-center gap-3 rounded-[12px] bg-jabuticaba px-5 py-3.5 text-base font-semibold text-white shadow-xl">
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
                  <Image src={item.photo} alt="" fill sizes="64px" className="object-cover" />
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

      <Sheet open={ordersOpen} onClose={() => setOrdersOpen(false)} title={`Mesa ${data.table.number}`}>
        <ul className="space-y-3">
          {data.orders.map((o) => <PedidoCard key={o.id} o={o} />)}
        </ul>
        <div className="mt-4 flex items-center justify-between rounded-[16px] bg-jabuticaba px-5 py-4 text-white">
          <span className="font-display text-lg font-bold">Total da mesa</span>
          <span className="preco text-2xl font-bold">{brl(tableTotal)}</span>
        </div>
      </Sheet>
    </main>
  );
}

function PedidoCard({ o }: { o: Order }) {
  const step = ETAPAS.indexOf(o.status as (typeof ETAPAS)[number]);
  const pronto = o.status === "pronto";
  return (
    <li className="rounded-[16px] bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-tinta-2">
          Pedido das {new Date(o.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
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
      <div className="preco mt-2 text-right text-lg font-bold">{brl(o.totalCents)}</div>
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
          <Image src={item.photo} alt={item.name} fill sizes="(min-width: 640px) 576px, 100vw" className="object-cover" />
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
