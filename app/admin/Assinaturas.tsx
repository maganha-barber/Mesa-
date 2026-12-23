"use client";
import { useState } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";
import { valorPorMes, type CasaStats } from "@/lib/adminStats";
import { Pagination, usePagination } from "@/components/Pagination";
import { prazoDevolucao, type Cancelamento } from "@/lib/cancelamento";
import { brl } from "@/lib/types";
import { Busca } from "./Busca";
import { ateDa, data, Etiqueta, Filtros, GRUPOS, grupoDa, linkWhats, Numero, Numeros, podeTirar, useAcoes, Vazio, type DadosAdmin, type Grupo } from "./partes";

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
function prazo(c: CasaStats) {
  const s = c.situacao;
  switch (s.tipo) {
    case "teste": return `acaba em ${plural(s.dias, "dia", "dias")} (${data(s.ate)})`;
    case "cancelada": return `funciona até ${data(s.ate)}`;
    case "ativa": return `até ${data(s.ate)}`;
    case "vencendo": return `vence em ${plural(s.dias, "dia", "dias")} (${data(s.ate)})`;
    case "atrasada": return `venceu em ${data(s.ate)} · trava em ${plural(s.travaEm, "dia", "dias")}`;
    case "bloqueada": return s.cancelou ? `encerrada em ${data(s.ate)}` : s.nuncaPagou ? `sem pagar desde ${data(s.ate)}` : `venceu em ${data(s.ate)}`;
    default: return "sem data";
  }
}
function mensagem(c: CasaStats) {
  const oi = `Oi${c.pagador ? `, ${c.pagador.split(" ")[0]}` : ""}! Aqui é do Mesaí. `;
  const s = c.situacao;
  if (grupoDa(c) === "cancelada") return `${oi}Vi que a ${c.name} cancelou a assinatura. Deu tudo certo por aí?`;
  if (s.tipo === "teste") return `${oi}O teste grátis da ${c.name} vai até ${data(s.ate)}. Está precisando de alguma ajuda?`;
  if (s.tipo === "vencendo") return `${oi}A mensalidade da ${c.name} vence em ${data(s.ate)}. Dá pra pagar pelo painel, com Pix ou cartão.`;
  if (s.tipo === "atrasada") return `${oi}A mensalidade da ${c.name} venceu em ${data(s.ate)}. Dá pra pagar pelo painel, com Pix ou cartão. Posso ajudar?`;
  if (s.tipo === "bloqueada") return `${oi}O painel da ${c.name} está pausado, mas o cardápio e o histórico estão guardados. Quer voltar a usar?`;
  return oi;
}

/** Assinaturas: em que pé está cada casa, da mais urgente pra mais tranquila. */
export function Assinaturas({ d, onMudou }: { d: DadosAdmin; onMudou: () => void }) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Grupo | "todas">("todas");
  const acoes = useAcoes(onMudou);
  const reais = d.casas.filter((c) => !c.isDemo);
  const conta = (g: Grupo) => reais.filter((c) => grupoDa(c) === g).length;
  const q = busca.trim().toLowerCase();
  const lista = reais.filter((c) => (filtro === "todas" || grupoDa(c) === filtro) && (!q || [c.name, c.pagador, c.telefone, ...c.donos].some((x) => x.toLowerCase().includes(q))))
    .sort((a, b) => (ateDa(a) ?? "9").localeCompare(ateDa(b) ?? "9"));
  const pag = usePagination(lista, 10);
  return (
    <>
      {acoes.elemento}
      <Numeros>
        <Numero destaque rotulo="Pagantes" valor={String(conta("pagante"))} detalhe={`${brl(d.totais.mrrCents)} por mês`} />
        <Numero rotulo="Em teste grátis" valor={String(conta("teste"))} detalhe="Ainda não pagaram" />
        <Numero rotulo="Cortesia" valor={String(conta("cortesia"))} detalhe="Liberadas sem mensalidade" />
        <Numero rotulo="Atrasadas ou travadas" valor={String(conta("atrasada") + conta("travada"))} detalhe={`${plural(conta("atrasada"), "atrasada", "atrasadas")} · ${plural(conta("travada"), "travada", "travadas")}`} />
      </Numeros>
      {d.devolucoes.length > 0 && <Devolucoes lista={d.devolucoes} casas={d.casas} acoes={acoes} />}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Busca valor={busca} onChange={(v) => { setBusca(v); pag.setPage(1); }} dica="Buscar casa, dono, pagador ou telefone" />
        <Filtros valor={filtro} onChange={(k) => { setFiltro(k); pag.setPage(1); }} opcoes={[{ k: "todas" as const, nome: "Todas", n: reais.length }, ...(Object.keys(GRUPOS) as Grupo[]).map((k) => ({ k, nome: GRUPOS[k].nome, n: conta(k) }))]} />
      </div>
      <section className="mt-4 flex flex-col gap-3">
        {pag.items.map((c) => <Assinatura key={c.id} c={c} acoes={acoes} />)}
        {lista.length === 0 && <Vazio>Nenhuma assinatura com esse filtro.</Vazio>}
      </section>
      <Pagination {...pag} />
      <p className="mt-6 text-sm text-tinta-2">Cortesia é a casa em dia que nunca pagou uma mensalidade: liberada por aqui ou pelo teste de R$ 1. Ela não entra nas mensalidades por mês.</p>
    </>
  );
}

/** Quem cancelou e tem dinheiro a receber de volta. A InfinitePay não devolve pela integração: é no app dela. */
function Devolucoes({ lista, casas, acoes }: { lista: Cancelamento[]; casas: CasaStats[]; acoes: ReturnType<typeof useAcoes> }) {
  return (
    <section className="mt-3 rounded-[18px] bg-manga p-5 text-jabuticaba">
      <h2 className="font-display text-xl font-extrabold">{lista.length === 1 ? "1 devolução a fazer" : `${lista.length} devoluções a fazer`}</h2>
      <ul className="mt-3 space-y-2">
        {lista.map((c) => {
          const casa = casas.find((x) => x.id === c.restaurantId), prazo = prazoDevolucao(c.criadoEm);
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[14px] bg-white p-4 text-tinta">
              <span className="min-w-[200px] flex-1"><b>{c.casa}</b>{casa?.pagador && ` · ${casa.pagador}`}
                <span className="block text-sm text-tinta-2">{c.tipo === "arrependimento" ? "desistiu nos 7 dias" : "cancelou o anual"} em {data(c.criadoEm)} · pagou com {c.metodo === "pix" ? "Pix" : c.metodo === "credit_card" ? "cartão" : "InfinitePay"} · {c.protocolo}</span></span>
              <span className="text-right max-sm:text-left"><b className="preco block text-lg">{brl(c.devolverCents)}</b><span className="text-sm text-tinta-2">até {data(prazo)}</span></span>
              <button disabled={acoes.mudando} onClick={() => acoes.devolvido(c)} className="rounded-[10px] bg-jabuticaba px-3.5 py-2 font-semibold text-white disabled:opacity-50 max-sm:w-full">Já devolvi</button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm">No app da InfinitePay: Seu negócio, Suas vendas, escolha a venda e toque em Cancelar venda. Se for devolver só uma parte, ou se o app não deixar mais cancelar, combine um Pix pro titular da assinatura.</p>
    </section>
  );
}

function Assinatura({ c, acoes }: { c: CasaStats; acoes: ReturnType<typeof useAcoes> }) {
  const [aberta, setAberta] = useState(false);
  const botao = "rounded-[10px] px-3.5 py-2 font-semibold disabled:opacity-50";
  return (
    <article className="rounded-[18px] bg-white p-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="min-w-[200px] flex-1">
          <h3 className="flex flex-wrap items-center gap-2 font-display text-xl font-bold">
            {c.name}
            {c.suspeita ? <span className="rounded-[6px] bg-goiabada px-2 text-sm text-white">cupom suspeito</span> : c.cupomAte && <span className="rounded-[6px] bg-manga/40 px-2 text-sm">cupom</span>}
          </h3>
          <p className="text-sm text-tinta-2">{c.pagador || c.donos.join(", ") || "sem dono"} · {c.plano} {c.billing}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2"><Etiqueta c={c} /><span className="text-sm">{prazo(c)}</span></div>
        <span className="preco text-right font-bold max-sm:text-left">{brl(valorPorMes(c))}<span className="block text-xs font-normal text-tinta-2">por mês</span></span>
        <span className="flex items-center gap-2 max-sm:w-full">
          {c.telefone && <a href={linkWhats(c.telefone, mensagem(c))} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-[10px] bg-jabuticaba px-3.5 py-2 font-semibold text-white"><MessageCircle className="size-4" /> WhatsApp</a>}
          <button onClick={() => setAberta((v) => !v)} aria-expanded={aberta} className="flex items-center gap-1.5 rounded-[10px] bg-loucca-2 px-3.5 py-2 font-semibold">Ações <ChevronDown className={`size-4 transition ${aberta ? "rotate-180" : ""}`} /></button>
        </span>
      </div>
      {aberta && (
        <div className="mt-4 border-t-2 border-loucca pt-4">
          {c.suspeita && <p className="mb-3 rounded-[10px] bg-goiabada/10 px-3 py-2 text-sm font-semibold text-goiabada">{c.suspeita}. Confira se é a mesma casa e, se for, use “Tirar cupom”.</p>}
          <div className="flex flex-wrap gap-2">
            <button disabled={acoes.mudando} onClick={() => acoes.liberar(c, 1)} className={`${botao} bg-manga`}>Liberar 1 mês grátis</button>
            <button disabled={acoes.mudando} onClick={() => acoes.liberar(c, 12)} className={`${botao} bg-loucca-2`}>Liberar 12 meses</button>
            <button disabled={acoes.mudando} onClick={() => acoes.pagarTeste(c)} className={`${botao} bg-loucca-2`}>Testar pagamento de R$ 1</button>
            {c.cupomAte && <button disabled={acoes.mudando} onClick={() => acoes.semCupom(c)} className={`${botao} text-goiabada underline`}>Tirar cupom</button>}
            {podeTirar(c) && <button disabled={acoes.mudando} onClick={() => acoes.liberar(c, 0)} className={`${botao} text-goiabada underline`}>Tirar liberação</button>}
          </div>
          {c.cancelamento && <p className="mt-3 text-sm">Cancelou em <b>{data(c.cancelamento.criadoEm)}</b> · {c.cancelamento.protocolo} · motivo: {c.cancelamento.motivo || "não disse"}{c.cancelamento.devolverCents > 0 && ` · devolução de ${brl(c.cancelamento.devolverCents)} ${c.cancelamento.devolvidoEm ? `feita em ${data(c.cancelamento.devolvidoEm)}` : "pendente"}`}</p>}
          <p className="mt-3 text-sm text-tinta-2">
            Dono: {c.donos.join(", ") || "—"}{c.telefone && ` · ${c.telefone}`} · já pagou {brl(c.recebidoCents)}
            {c.cupomAte && ` · cupom ${c.cupomDescontoCents ? `de ${brl(c.cupomDescontoCents)} por mês` : "de dias grátis"} até ${data(c.cupomAte)}`}
          </p>
        </div>
      )}
    </article>
  );
}
