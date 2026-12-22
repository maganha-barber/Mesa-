"use client";
import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { usePopup } from "@/components/Popup";
import { api } from "@/lib/client";
import { custoDasExtras, limiteDeMesas, periodoPago, proximaCobranca, ultimaPaga, type Cobranca } from "@/lib/assinatura";
import { MAX_MESAS_EXTRAS, MESA_EXTRA_CENTS, MESES_PAGOS_NO_ANO, PLANOS, precoPlano, reais } from "@/lib/planos";
import type { Restaurant } from "@/lib/types";

const plural = (n: number) => `${n} ${n === 1 ? "mesa" : "mesas"}`;
const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * Pôr e tirar mesas. Até o limite do plano não custa nada; no plano Mesa dá pra comprar algumas além dele. Perto do teto,
 * mostra que o Salão compensa. O servidor confere o limite e o valor de novo.
 */
export function GerenciarMesas({ slug, restaurant: r, mesas, cobrancas, gratis = false, onMudou }: {
  slug: string; restaurant: Restaurant; mesas: number; cobrancas: Cobranca[]; gratis?: boolean; onMudou: () => void;
}) {
  const popup = usePopup();
  const [indo, setIndo] = useState(false);
  const [quantas, setQuantas] = useState(1);
  const [feito, setFeito] = useState("");
  useEffect(() => {
    if (!feito) return;
    const t = setTimeout(() => setFeito(""), 5000);
    return () => clearTimeout(t);
  }, [feito]);
  const noMesa = r.plan === "mesa";
  const limite = limiteDeMesas(r), livres = Math.max(0, limite - mesas);
  const compraveis = noMesa ? Math.max(0, MAX_MESAS_EXTRAS - (r.mesasExtras ?? 0)) : 0;
  const maximo = livres + compraveis, n = Math.min(quantas, Math.max(1, maximo));
  const extras = Math.max(0, n - livres), semCusto = n - extras;
  const custo = extras && !gratis ? custoDasExtras(r, cobrancas, extras) : 0;
  const anual = r.billing === "anual", vezes = anual ? MESES_PAGOS_NO_ANO : 1, por = anual ? "ano" : "mês";
  const depois = { ...r, mesasExtras: (r.mesasExtras ?? 0) + extras };
  const novaMensalidade = proximaCobranca(depois).amountCents;
  const totalExtras = depois.mesasExtras, comExtras = precoPlano("mesa", r.billing).cobradoCents + totalExtras * MESA_EXTRA_CENTS * vezes;
  const salao = precoPlano("salao", r.billing).cobradoCents;
  const convidar = noMesa && totalExtras >= 3;
  const ate = periodoPago(r) && ultimaPaga(cobrancas) && r.paidUntil ? data(r.paidUntil) : null;

  async function mandar(corpo: Record<string, unknown>, pronto: string) {
    if (indo) return;
    setIndo(true); setFeito("");
    try {
      const { url } = await api<{ url?: string }>(`/api/painel/${slug}/assinatura`, corpo);
      if (url) return window.location.assign(url);
      setFeito(pronto); setQuantas(1);
    } catch (e) {
      await popup.avisar("Não deu pra mudar as mesas", (e as Error).message);
    }
    setIndo(false);
    onMudou();
  }

  async function adicionar() {
    if (extras && !gratis) {
      const ok = await popup.confirmar(`Comprar ${plural(extras)} a mais?`, custo > 0
        ? { ok: `Pagar ${reais(custo)}`, texto: `Agora você paga ${reais(custo)}, só pelos dias que faltam até ${ate}. As mesas abrem assim que o pagamento cair, por Pix ou cartão. Depois, a mensalidade fica em ${reais(novaMensalidade)}.` }
        : { ok: `Adicionar ${plural(n)}`, texto: `Elas abrem agora e nada é cobrado hoje. A próxima cobrança fica em ${reais(novaMensalidade)}.` });
      if (!ok) return;
    }
    await mandar({ action: "mesas", quantas: n, esperadoCents: custo }, `${n === 1 ? "Mesa criada" : `${n} mesas criadas`}. ${n === 1 ? "A plaquinha está" : "As plaquinhas estão"} em QR e tablet.`);
  }

  async function tirar() {
    const paga = noMesa && mesas > PLANOS.mesa.limiteMesas;
    const ok = await popup.confirmar("Tirar a última mesa?", { ok: "Tirar a mesa", texto: `O QR code dela para de funcionar. As vendas continuam nas Finanças.${paga ? " A próxima mensalidade diminui; se quiser a mesa de volta, ela é cobrada de novo." : ""}` });
    if (ok) await mandar({ action: "tirarMesa" }, "Mesa tirada.");
  }

  return (
    <section className="mb-6 rounded-[20px] bg-white p-5 sm:p-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Gerenciar mesas</h2>
          <p className="mt-1 text-lg">
            {noMesa ? <>Você usa <b>{mesas} de {limite}</b> mesas{r.mesasExtras ? `, com ${r.mesasExtras} ${r.mesasExtras === 1 ? "extra" : "extras"}` : " do plano Mesa"}.</> : <>Você tem <b>{plural(mesas)}</b> no plano Salão.</>}
          </p>
          {noMesa && (
            <div className="mt-3 h-2.5 max-w-sm overflow-hidden rounded-full bg-loucca-2" aria-hidden>
              <div className="h-full rounded-full bg-manga" style={{ width: `${Math.min(100, (mesas / limite) * 100)}%` }} />
            </div>
          )}
          {mesas > limite && <p role="alert" className="mt-3 rounded-[12px] bg-loucca-2 p-3 font-semibold">As mesas acima da {limite} estão sem receber pedidos, porque passam do plano pago. Mude pro Salão pra ligar todas de novo.</p>}
          <p className="mt-3 text-tinta-2">
            {livres > 0 ? `Você ainda pode pôr ${plural(livres)} sem pagar nada.` : noMesa ? "As mesas do seu plano já estão todas em uso." : ""}
            {noMesa && compraveis > 0 && ` Mesa extra: ${reais(MESA_EXTRA_CENTS * vezes)} por ${por} cada, até ${PLANOS.mesa.limiteMesas + MAX_MESAS_EXTRAS} mesas.`}
          </p>
          {mesas > 1 && <button disabled={indo} onClick={tirar} className="mt-3 font-semibold underline underline-offset-4 disabled:opacity-60">Tirar a última mesa</button>}
        </div>

        {maximo > 0 && (
          <div className="rounded-[16px] bg-loucca p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display text-lg font-bold">Quantas a mais?</span>
              <div className="flex items-center rounded-[12px] bg-white">
                <button aria-label="Menos mesas" disabled={n <= 1} onClick={() => setQuantas(n - 1)} className="rounded-[12px] p-3.5 transition hover:bg-loucca-2 active:scale-90 disabled:opacity-30"><Minus className="size-4" strokeWidth={3} /></button>
                <span className="preco w-10 text-center text-xl font-bold" aria-live="polite">{n}</span>
                <button aria-label="Mais mesas" disabled={n >= maximo} onClick={() => setQuantas(n + 1)} className="rounded-[12px] p-3.5 transition hover:bg-loucca-2 active:scale-90 disabled:opacity-30"><Plus className="size-4" strokeWidth={3} /></button>
              </div>
            </div>
            {extras > 0 && (
              <dl className="mt-4 space-y-1.5">
                {semCusto > 0 && <div className="flex justify-between gap-3"><dt>{plural(semCusto)} do seu plano</dt><dd className="preco">{reais(0)}</dd></div>}
                <div className="flex justify-between gap-3"><dt>{extras} {extras === 1 ? "extra" : "extras"}, por {por}</dt><dd className="preco">{reais(extras * MESA_EXTRA_CENTS * vezes)}</dd></div>
                <div className="flex justify-between gap-3 font-bold"><dt>{ate ? `Agora, só até ${ate}` : "Pra pagar agora"}</dt><dd className="preco">{reais(custo)}</dd></div>
              </dl>
            )}
            <button disabled={indo} onClick={adicionar} className={`mt-4 w-full rounded-[12px] px-4 py-3 font-display font-bold transition active:scale-[0.98] disabled:opacity-60 ${custo > 0 && !convidar ? "bg-manga text-sobre-manga hover:bg-manga-hover" : "bg-jabuticaba text-white hover:bg-jabuticaba-2"}`}>
              {indo ? "Um instante…" : custo > 0 ? `Pagar ${reais(custo)} e abrir ${plural(n)}` : `Adicionar ${plural(n)}${extras ? "" : ", sem custo"}`}
            </button>
            {custo > 0 && <p className="mt-2 text-sm text-tinta-2">Pix ou cartão, pela InfinitePay. As mesas abrem quando o pagamento cair.</p>}
          </div>
        )}
      </div>

      {convidar && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[16px] bg-jabuticaba p-5 text-white">
          <div className="min-w-0 flex-1 basis-72">
            <h3 className="font-display text-xl font-extrabold">Que tal mudar para o plano Salão?</h3>
            <p className="mt-1 text-white/85">Com {totalExtras} extras, a casa paga {reais(comExtras)} por {por}. Por mais {reais(salao - comExtras)}, o Salão vem com mesas sem limite.</p>
          </div>
          <a href="#assinatura" className="rounded-[12px] bg-manga px-5 py-3 font-display font-bold text-sobre-manga transition hover:bg-manga-hover active:scale-95">Ver o plano Salão</a>
        </div>
      )}
      {feito && <p role="status" className="animate-subir fixed inset-x-0 bottom-6 z-40 mx-auto w-fit max-w-[90vw] rounded-[12px] bg-jabuticaba px-5 py-3.5 font-semibold text-white shadow-xl">{feito}</p>}
      {popup.elemento}
    </section>
  );
}

/** Na aba Mesas: busca os pagamentos só quando a pessoa abre. */
export function MesasDaCasa(p: { slug: string; restaurant: Restaurant; mesas: number; onMudou: () => void }) {
  const [info, setInfo] = useState<{ cobrancas: Cobranca[]; gratis?: boolean } | null>(null);
  const [erro, setErro] = useState("");
  const { slug, restaurant } = p;
  useEffect(() => {
    api<{ cobrancas: Cobranca[]; gratis?: boolean }>(`/api/painel/${slug}/assinatura`).then(setInfo).catch((e) => setErro((e as Error).message));
  }, [slug, restaurant.paidUntil]);
  if (!info) return <p className="mb-6 rounded-[20px] bg-white p-6 text-lg text-tinta-2" role="status">{erro || "Abrindo…"}</p>;
  return <GerenciarMesas {...p} cobrancas={info.cobrancas} gratis={info.gratis} />;
}
