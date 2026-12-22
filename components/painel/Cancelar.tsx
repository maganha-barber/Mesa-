"use client";
import { useEffect, useState } from "react";
import { CircleCheck } from "lucide-react";
import { DIAS_ARREPENDIMENTO, DIAS_GUARDADOS, MOTIVOS, podeVoltar, prazoDevolucao, type Cancelamento, type Cotacao } from "@/lib/cancelamento";
import { api } from "@/lib/client";
import { brl, type Restaurant } from "@/lib/types";

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

export type InfoCancelamento = { cancelamento: Cancelamento | null; cotacao: Cotacao | null };

/** O que acontece com a casa, em frases curtas. Aparece antes de confirmar. */
function efeitos(c: Cotacao) {
  return [
    c.naHora ? "O painel e os pedidos das mesas param na hora." : `Tudo continua funcionando até ${data(c.ate)}. Depois, o painel e os pedidos das mesas param.`,
    c.tipo === "arrependimento" ? `Você está nos primeiros ${DIAS_ARREPENDIMENTO} dias: devolvemos tudo o que você pagou, ${brl(c.devolverCents)}.`
      : c.devolverCents ? `Devolvemos ${brl(c.devolverCents)}, dos meses que ainda faltam no plano anual.`
      : c.tipo === "teste" ? "Você não pagou nada, então não há o que devolver."
      : c.naHora ? "Não há multa, e você não precisa pagar a mensalidade atrasada." : "Não há multa nem nova cobrança. O período já pago não é devolvido, porque a casa usa até o fim.",
    `O cardápio, as mesas e o histórico ficam guardados por ${DIAS_GUARDADOS} dias depois do fim, caso queira voltar.`,
  ];
}

/** Cancelar a assinatura, ou o comprovante se ela já foi cancelada. */
export function CancelarAssinatura({ slug, restaurant, info, onMudou }: { slug: string; restaurant: Restaurant; info: InfoCancelamento; onMudou: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const c = info.cancelamento, q = info.cotacao;

  async function enviar(corpo: object) {
    if (indo) return;
    setIndo(true); setErro(null);
    try { await api(`/api/painel/${slug}/assinatura`, corpo); setAberto(false); }
    catch (e) { setErro((e as Error).message); }
    onMudou(); // no erro também: o valor pode ter mudado
    setIndo(false);
  }
  const aviso = erro && <p role="alert" className="mt-4 font-semibold text-goiabada">{erro}</p>;

  if (c) return (
    <section className="mb-6 rounded-[20px] bg-white p-5 text-left text-tinta sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold tracking-[-0.02em]"><CircleCheck className="size-6 shrink-0 text-[#1d7a4a]" /> Cancelamento confirmado</h2>
      <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
        <div><dt className="text-tinta-2">Protocolo</dt><dd className="preco font-bold [overflow-wrap:anywhere]">{c.protocolo}</dd></div>
        <div><dt className="text-tinta-2">Pedido feito em</dt><dd className="font-bold">{quando(c.criadoEm)}</dd></div>
        <div><dt className="text-tinta-2">A casa funciona até</dt><dd className="font-bold">{data(c.ate)}</dd></div>
        <div><dt className="text-tinta-2">Devolução</dt><dd className="font-bold">{!c.devolverCents ? "Nada a devolver" : c.devolvidoEm ? `${brl(c.devolverCents)}, feita em ${data(c.devolvidoEm)}` : `${brl(c.devolverCents)} até ${data(prazoDevolucao(c.criadoEm))}`}</dd></div>
      </dl>
      {c.devolverCents > 0 && <p className="mt-4 text-tinta-2">Volta do mesmo jeito que você pagou. No cartão, o prazo pra aparecer na fatura depende do banco.</p>}
      {podeVoltar(c) && (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button onClick={() => enviar({ action: "voltar" })} disabled={indo} className="rounded-[12px] bg-manga px-5 py-3 font-display font-bold text-sobre-manga transition active:scale-[0.98] disabled:opacity-60">{indo ? "Voltando…" : "Voltar atrás"}</button>
          <span className="text-tinta-2">Desfaz o cancelamento, sem cobrar nada agora.</span>
        </div>
      )}
      {aviso}
    </section>
  );
  if (!q) return null;
  return (
    <section className="mb-6 rounded-[20px] bg-white p-5 text-left text-tinta sm:p-6">
      <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Cancelar assinatura</h2>
      {!aberto ? (
        <>
          <p className="mt-1 text-lg text-tinta-2">Sem multa e sem precisar falar com ninguém. Você vê o que acontece antes de confirmar.</p>
          <button onClick={() => setAberto(true)} className="mt-4 rounded-[12px] bg-loucca-3 px-5 py-3 font-display font-bold text-jabuticaba transition active:scale-[0.98]">Ver e cancelar</button>
        </>
      ) : (
        <>
          <p className="mt-3 font-semibold">Cancelando a assinatura da {restaurant.name}:</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-lg">{efeitos(q).map((x) => <li key={x}>{x}</li>)}</ul>
          <label className="mt-5 block max-w-md">
            <span className="font-semibold">Por que você está saindo?</span> <span className="text-tinta-2">(se quiser contar)</span>
            <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className="mt-1.5 w-full rounded-[12px] border-2 border-loucca-3 bg-white px-4 py-3 text-lg">
              <option value="">Prefiro não dizer</option>
              {MOTIVOS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <div className="mt-5 flex flex-wrap gap-3">
            <button onClick={() => enviar({ action: "cancelar", tipo: q.tipo, devolverCents: q.devolverCents, motivo })} disabled={indo} className="rounded-[12px] bg-goiabada px-5 py-3 font-display font-bold text-white transition active:scale-[0.98] disabled:opacity-60">{indo ? "Cancelando…" : "Confirmar cancelamento"}</button>
            <button onClick={() => { setAberto(false); setErro(null); }} disabled={indo} className="rounded-[12px] px-5 py-3 font-display font-bold hover:bg-loucca-2">Voltar</button>
          </div>
        </>
      )}
      {aviso}
    </section>
  );
}

/** Na tela travada a aba Assinatura não aparece: o comprovante e o cancelamento ficam ali mesmo. */
export function CancelarNaTrava({ slug, restaurant, onMudou }: { slug: string; restaurant: Restaurant; onMudou: () => void }) {
  const [info, setInfo] = useState<InfoCancelamento | null>(null);
  const [vez, setVez] = useState(0);
  useEffect(() => { api<InfoCancelamento>(`/api/painel/${slug}/assinatura`).then(setInfo).catch(() => {}); }, [slug, restaurant.cancelaEm, restaurant.paidUntil, vez]);
  if (!info?.cancelamento && !info?.cotacao) return null;
  return <div className="mt-8"><CancelarAssinatura slug={slug} restaurant={restaurant} info={info} onMudou={() => { setVez((v) => v + 1); onMudou(); }} /></div>;
}
