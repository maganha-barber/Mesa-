"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { usePopup } from "@/components/Popup";
import { api } from "@/lib/client";
import { custoDaSubida, diasPagos, periodoPago, ultimaPaga, type Cobranca } from "@/lib/assinatura";
import { DESCONTO_ANUAL_PCT, MESA_EXTRA_CENTS, MESES_PAGOS_NO_ANO, PLANOS, precoPlano, reais, type Periodo, type PlanoId } from "@/lib/planos";
import type { Restaurant } from "@/lib/types";

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * Trocar de plano. As regras são as dos Termos: subir vale na hora, pagando só a diferença dos dias que faltam; descer vale
 * na próxima mensalidade. O servidor confere tudo de novo.
 */
export function TrocarPlano({ slug, restaurant: r, mesas, cobrancas, gratis = false, onMudou }: {
  slug: string; restaurant: Restaurant; mesas: number; cobrancas: Cobranca[]; gratis?: boolean; onMudou: () => void;
}) {
  const popup = usePopup();
  const [indo, setIndo] = useState(false);
  const [feito, setFeito] = useState("");
  useEffect(() => {
    if (!feito) return;
    const t = setTimeout(() => setFeito(""), 5000);
    return () => clearTimeout(t);
  }, [feito]);
  const pago = !gratis && periodoPago(r) && ultimaPaga(cobrancas) && r.paidUntil ? data(r.paidUntil) : null;
  const custo = r.plan === "mesa" && !gratis ? custoDaSubida(r, cobrancas) : 0;
  const dias = diasPagos(r), faltam = `${dias === 1 ? "falta 1 dia" : `faltam ${dias} dias`}`;
  const novoPreco = (p: PlanoId) => `${reais(precoPlano(p, r.billing).cobradoCents)} por ${r.billing === "anual" ? "ano" : "mês"}`;

  async function mandar(corpo: Record<string, unknown>, pronto: string) {
    if (indo) return;
    setIndo(true); setFeito("");
    try {
      const { url } = await api<{ url?: string }>(`/api/painel/${slug}/assinatura`, corpo);
      if (url) return window.location.assign(url);
      setFeito(pronto);
    } catch (e) {
      await popup.avisar("Não deu pra mudar", (e as Error).message);
    }
    setIndo(false);
    onMudou();
  }

  async function trocar(plano: PlanoId) {
    if (plano === "salao") {
      if (r.plan === "salao") return mandar({ action: "plano", plano }, "Tudo certo: a casa continua no Salão.");
      const ok = await popup.confirmar("Mudar pro plano Salão?", custo > 0
        ? { ok: `Pagar ${reais(custo)}`, texto: `No plano Mesa que você já pagou, ${faltam} (até ${pago}). Você paga só a diferença desses dias: ${reais(custo)}. O Salão começa assim que o pagamento cair. Os ${novoPreco("salao")} só entram na próxima mensalidade, depois de ${pago}.` }
        : { ok: "Mudar pro Salão", texto: `Vale agora, sem cobrar nada hoje. A próxima mensalidade já vem no preço do Salão: ${novoPreco("salao")}.` });
      return ok ? mandar({ action: "plano", plano, esperadoCents: custo }, "Pronto: a casa está no Salão.") : undefined;
    }
    const ok = await popup.confirmar("Mudar pro plano Mesa?", { ok: "Mudar pro Mesa", texto: `${pago ? `O Salão continua até ${pago}, que já está pago. A partir daí` : "Vale agora. A próxima mensalidade"} ${pago ? "passa a ser" : "fica em"} ${novoPreco("mesa")}, com até ${PLANOS.mesa.limiteMesas} mesas.` });
    if (ok) await mandar({ action: "plano", plano }, pago ? `Marcado: o plano Mesa começa depois de ${pago}.` : "Pronto: a casa está no plano Mesa.");
  }

  async function trocarPeriodo(periodo: Periodo) {
    if (periodo === r.billing) return;
    if (periodo === "anual" && r.coupon && !(await popup.confirmar("Passar pro anual?", { ok: "Passar pro anual", texto: `O desconto do cupom ${r.coupon.codigo} só vale no mensal e acaba aqui. Ele não volta se você voltar pro mensal.` }))) return;
    await mandar({ action: "periodo", periodo }, `Pronto: a próxima cobrança é ${periodo === "anual" ? "do ano todo" : "mensal"}.`);
  }

  return (
    <>
      <section className="mb-6 rounded-[20px] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Trocar de plano</h2>
          <div role="group" aria-label="Forma de pagar" className="flex gap-1 rounded-[12px] bg-loucca-2 p-1">
            {(["mensal", "anual"] as const).map((p) => (
              <button key={p} aria-pressed={r.billing === p} disabled={indo} onClick={() => trocarPeriodo(p)}
                className={`rounded-[9px] px-4 py-2 font-display font-bold transition ${r.billing === p ? "bg-jabuticaba text-white" : "hover:bg-loucca-3"}`}>
                {p === "mensal" ? "Mensal" : `Anual, ${DESCONTO_ANUAL_PCT}% menos`}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {(["mesa", "salao"] as const).map((id) => {
            const p = PLANOS[id], preco = precoPlano(id, r.billing), atual = r.plan === id, marcado = r.proximoPlano === id && !atual;
            const naoCabe = mesas > p.limiteMesas;
            return (
              <div key={id} className={`flex flex-col rounded-[16px] p-5 ${atual ? "bg-loucca ring-2 ring-inset ring-jabuticaba" : "bg-loucca"}`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-xl font-bold">{p.nome}</h3>
                  {(atual || marcado) && <span className={`rounded-[8px] px-2.5 py-1 text-sm font-semibold ${atual ? "bg-jabuticaba text-white" : "bg-manga text-sobre-manga"}`}>{atual ? "Seu plano" : `Começa depois de ${pago ?? "pagar"}`}</span>}
                </div>
                <p className="mt-2"><span className="preco text-3xl font-extrabold">{reais(preco.porMesCents)}</span> <span className="text-tinta-2">por mês{r.billing === "anual" ? `, ${reais(preco.cobradoCents)} no ano` : ""}</span></p>
                {id === "mesa" && atual && !!r.mesasExtras && <p className="mt-1">Mais {r.mesasExtras} {r.mesasExtras === 1 ? "mesa extra" : "mesas extras"}: <b>{reais(r.mesasExtras * MESA_EXTRA_CENTS * (r.billing === "anual" ? MESES_PAGOS_NO_ANO : 1))}</b> por {r.billing === "anual" ? "ano" : "mês"}.</p>}
                <ul className="mb-5 mt-4 space-y-1.5">
                  {[p.resumo, ...p.itens].map((x) => <li key={x} className="flex gap-2"><Check className="mt-1 size-4 shrink-0 text-goiabada" strokeWidth={3} />{x}</li>)}
                </ul>
                <div className="mt-auto">
                  {atual && r.proximoPlano && r.proximoPlano !== id ? (
                    <button disabled={indo} onClick={() => trocar(id)} className="w-full rounded-[12px] bg-manga px-4 py-3 font-display font-bold text-sobre-manga transition active:scale-[0.98] disabled:opacity-60">Continuar no {p.nome}</button>
                  ) : atual || marcado ? null : naoCabe ? (
                    <p className="text-tinta-2">Vai até {p.limiteMesas} mesas e a casa tem {mesas}.</p>
                  ) : (
                    <>
                    {id === "salao" && custo > 0 && <p className="mb-3">Do seu plano Mesa {faltam}. Você paga só a diferença desses dias: <b>{reais(custo)}</b>.</p>}
                    <button disabled={indo} onClick={() => trocar(id)} className={`w-full rounded-[12px] px-4 py-3 font-display font-bold transition active:scale-[0.98] disabled:opacity-60 ${id === "salao" ? "bg-manga text-sobre-manga hover:bg-manga-hover" : "bg-loucca-3 text-jabuticaba"}`}>
                      Mudar pro {p.nome}{id === "salao" && custo > 0 ? `, ${reais(custo)} agora` : ""}
                    </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-tinta-2">{pago ? `Mensal ou anual: a troca vale na próxima cobrança, depois de ${pago}.` : gratis ? "Conta de admin: troque quantas vezes quiser, vale na hora e não cobra." : "Trocar agora não cobra nada: a próxima mensalidade já vem no plano escolhido."}</p>
      </section>
      {feito && <p role="status" className="animate-subir fixed inset-x-0 bottom-6 z-40 mx-auto w-fit max-w-[90vw] rounded-[12px] bg-jabuticaba px-5 py-3.5 font-semibold text-white shadow-xl">{feito}</p>}
      {popup.elemento}
    </>
  );
}
