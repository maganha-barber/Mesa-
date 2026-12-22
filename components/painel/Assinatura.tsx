"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CreditCard, ExternalLink, Lock, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/client";
import { proximaCobranca, situacao, type Cobranca, type Situacao } from "@/lib/assinatura";
import { brl, type Restaurant } from "@/lib/types";

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Abre o checkout da InfinitePay pra próxima mensalidade. */
function usePagar(slug: string) {
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  async function pagar() {
    if (indo) return;
    setIndo(true); setErro(null);
    try {
      const { url } = await api<{ url: string }>(`/api/painel/${slug}/assinatura`, { action: "pagar" });
      window.location.href = url;
    } catch (e) {
      setErro((e as Error).message); setIndo(false);
    }
  }
  return { pagar, indo, erro };
}

function BotaoPagar({ slug, valorCents, claro = false }: { slug: string; valorCents: number; claro?: boolean }) {
  const { pagar, indo, erro } = usePagar(slug);
  return (
    <div className="flex flex-col items-start gap-1.5">
      <button onClick={pagar} disabled={indo}
        className={`flex items-center gap-2 rounded-[12px] px-4 py-2.5 font-display font-bold transition active:scale-95 disabled:opacity-60 ${claro ? "bg-white text-jabuticaba hover:bg-loucca" : "bg-manga text-jabuticaba hover:brightness-105"}`}>
        <CreditCard className="size-4" /> {indo ? "Abrindo o pagamento…" : `Pagar ${brl(valorCents)}`}
      </button>
      {erro && <span className="text-sm font-semibold">{erro}</span>}
    </div>
  );
}

const textoDaFaixa = (s: Situacao): string | null => {
  switch (s.tipo) {
    case "teste": return `Teste grátis: ${s.dias === 1 ? "falta 1 dia" : `faltam ${s.dias} dias`} (até ${data(s.ate)}). Se pagar antes, não perde os dias grátis.`;
    case "pendente": return "Ative a assinatura pra continuar usando o Mesaí. Pix ou cartão.";
    case "vencendo": return `Sua mensalidade vence em ${s.dias} ${s.dias === 1 ? "dia" : "dias"} (${data(s.ate)}).`;
    case "atrasada": return `A mensalidade venceu em ${data(s.ate)}. O painel trava em ${s.travaEm} ${s.travaEm === 1 ? "dia" : "dias"}.`;
    default: return null;
  }
};

/**
 * Faixa no topo do painel quando falta pagar, a volta do checkout (?pagamento=...) e a tela de painel travado.
 * Travada, a mesa ainda vê o cardápio, mas não pede: ninguém veria o pedido. O servidor também recusa.
 */
export function FaixaAssinatura({ slug, restaurant, onPago }: { slug: string; restaurant: Restaurant; onPago: () => void }) {
  const [aviso, setAviso] = useState<"conferindo" | "pago" | "nao" | null>(null);
  const feito = useRef(false);

  // Voltou do checkout: a InfinitePay manda os dados da transação na URL
  useEffect(() => {
    if (feito.current) return;
    const q = new URLSearchParams(window.location.search);
    const orderNsu = q.get("pagamento") ?? q.get("order_nsu");
    if (!orderNsu) return;
    feito.current = true;
    const transactionNsu = q.get("transaction_nsu") ?? q.get("transaction_id") ?? "";
    const invoiceSlug = q.get("slug") ?? q.get("invoice_slug") ?? "";
    window.history.replaceState(null, "", window.location.pathname);
    if (!transactionNsu || !invoiceSlug) return;
    void Promise.resolve().then(() => setAviso("conferindo"));
    api<{ pago: boolean }>(`/api/painel/${slug}/assinatura`, { action: "confirmar", orderNsu, transactionNsu, slug: invoiceSlug, receiptUrl: q.get("receipt_url") ?? "" })
      .then(({ pago }) => { setAviso(pago ? "pago" : "nao"); if (pago) onPago(); })
      .catch(() => setAviso("nao"));
  }, [slug, onPago]);

  if (restaurant.isDemo) return null;
  const s = situacao(restaurant);
  const valor = proximaCobranca(restaurant).amountCents;

  if (aviso === "conferindo") return <div className="nao-imprime bg-jabuticaba-2 px-5 py-3 text-center font-semibold text-white">Conferindo o pagamento com a InfinitePay…</div>;
  if (aviso === "pago") return (
    <div className="nao-imprime flex items-center justify-center gap-2 bg-[#1d7a4a] px-5 py-3 text-center font-semibold text-white">
      <CheckCircle2 className="size-5" /> Pagamento confirmado. Obrigado!
    </div>
  );

  if (s.tipo === "bloqueada") return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-jabuticaba p-6 text-white">
      <div className="max-w-md text-center">
        <Lock className="mx-auto size-10 text-manga" />
        <h2 className="mt-4 font-display text-3xl font-extrabold">{s.nuncaPagou ? "Falta só a assinatura" : "Painel travado"}</h2>
        <p className="mt-3 text-lg text-white/85">{s.nuncaPagou ? "Pague a assinatura e o painel abre na hora." : `A mensalidade venceu em ${data(s.ate)}. Pague pra voltar a receber os pedidos.`} {s.nuncaPagou ? "O cardápio e as mesas ficam guardados." : "Nada foi apagado: cardápio, mesas e histórico estão guardados."} Até lá, as mesas veem o cardápio, mas não fazem pedidos.</p>
        <div className="mt-6 flex justify-center"><BotaoPagar slug={slug} valorCents={valor} /></div>
        <Link href="/painel?lista" className="mt-5 inline-block font-semibold underline underline-offset-4">Ver as minhas casas</Link>
        {aviso === "nao" && <p className="mt-4 text-sm">Ainda não recebemos a confirmação. Se você já pagou, ela chega em alguns minutos.</p>}
      </div>
    </div>
  );

  const texto = textoDaFaixa(s);
  if (!texto && aviso !== "nao") return null;
  return (
    <div className={`nao-imprime ${s.tipo === "atrasada" ? "bg-goiabada" : "bg-manga text-jabuticaba"} ${s.tipo === "atrasada" ? "text-white" : ""}`}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
        <p className="flex-1 font-semibold">
          {aviso === "nao" ? "Ainda não recebemos a confirmação do pagamento. Se você já pagou, ela chega em alguns minutos." : texto}
        </p>
        {texto && <BotaoPagar slug={slug} valorCents={valor} claro />}
      </div>
    </div>
  );
}

const METODO: Record<string, string> = { pix: "Pix", credit_card: "Cartão" };

/** Cartão da aba Finanças: situação, próxima cobrança e histórico. */
export function CartaoAssinatura({ slug, restaurant }: { slug: string; restaurant: Restaurant }) {
  const [info, setInfo] = useState<{ ligado: boolean; cobrancas: Cobranca[] } | null>(null);
  useEffect(() => {
    if (restaurant.isDemo) return;
    api<{ ligado: boolean; cobrancas: Cobranca[] }>(`/api/painel/${slug}/assinatura`).then(setInfo).catch(() => setInfo({ ligado: false, cobrancas: [] }));
  }, [slug, restaurant.isDemo, restaurant.paidUntil]);
  if (restaurant.isDemo) return null;
  const s = situacao(restaurant);
  const prox = proximaCobranca(restaurant);
  const pagas = info?.cobrancas.filter((c) => c.status === "paga") ?? [];
  return (
    <section className="mb-6 rounded-[20px] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Plano {restaurant.plan === "salao" ? "Salão" : "Mesa"}, {restaurant.billing}</h2>
          <p className="mt-1 text-lg">
            {s.tipo === "pendente" ? "Ainda não ativada." : s.tipo === "teste" ? `Teste grátis até ${data(s.ate)}.` : s.tipo === "bloqueada" && s.nuncaPagou ? "Ainda não assinada." : s.tipo === "bloqueada" || s.tipo === "atrasada" ? `Venceu em ${data(s.ate)}.` : `Paga até ${data(s.ate)}.`}
            {" "}Próxima: <b>{brl(prox.amountCents)}</b> {prox.months === 12 ? "por 12 meses" : "por 1 mês"}{prox.comDesconto ? " com desconto" : ""}.
          </p>
        </div>
        <BotaoPagar slug={slug} valorCents={prox.amountCents} />
      </div>
      {pagas.length > 0 && (
        <ul className="mt-5 divide-y divide-loucca-3">
          {pagas.map((c) => (
            <li key={c.orderNsu} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span>{data(c.paidAt ?? c.createdAt)} · {c.months === 12 ? "12 meses" : "1 mês"} · {METODO[c.captureMethod ?? ""] ?? "InfinitePay"}</span>
              <span className="flex items-center gap-3 font-semibold">{brl(c.paidAmountCents ?? c.amountCents)}
                {c.receiptUrl && <a href={c.receiptUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm text-goiabada underline">Recibo <ExternalLink className="size-3.5" /></a>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {info && !info.ligado && <p className="mt-4 text-sm text-tinta-2">O pagamento ainda não está ligado neste servidor.</p>}
    </section>
  );
}
