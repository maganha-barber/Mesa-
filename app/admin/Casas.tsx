"use client";
import { useState } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import type { CasaStats } from "@/lib/adminStats";
import { Pagination, usePagination } from "@/components/Pagination";
import { brl } from "@/lib/types";
import { Busca } from "./Busca";
import { data, Etiqueta, Filtros, nomePeriodo, Numero, Numeros, quando, Vazio, type DadosAdmin } from "./partes";

type Filtro = "todas" | "agora" | "paradas";
const parada = (c: CasaStats) => !c.isDemo && c.pedidos === 0;

/** Casas: quem está usando e quanto. Dinheiro da assinatura fica em Assinaturas. */
export function Casas({ d }: { d: DadosAdmin }) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const q = busca.trim().toLowerCase();
  const casas = d.casas.filter((c) => (filtro === "todas" || (filtro === "agora" ? c.pedidosAgora > 0 : parada(c)))
    && (!q || [c.name, c.slug, ...c.donos].some((x) => x.toLowerCase().includes(q))));
  const pag = usePagination(casas, 10);
  const t = d.totais, p = nomePeriodo(d.dias);
  return (
    <>
      <Numeros>
        <Numero destaque rotulo="Com movimento agora" valor={String(t.agora)} detalhe="Pediram nas últimas 2 horas" />
        <Numero rotulo={`Contas abertas · ${p}`} valor={t.contas.toLocaleString("pt-BR")} detalhe="Mesas que começaram a pedir" />
        <Numero rotulo={`Pedidos · ${p}`} valor={t.pedidos.toLocaleString("pt-BR")} detalhe="Sem contar cancelados" />
        <Numero rotulo={`Vendido · ${p}`} valor={brl(t.faturadoCents)} detalhe="Vai pras casas, não pro Mesaí" />
      </Numeros>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Busca valor={busca} onChange={(v) => { setBusca(v); pag.setPage(1); }} dica="Buscar casa ou dono" />
        <Filtros valor={filtro} onChange={(k) => { setFiltro(k); pag.setPage(1); }} opcoes={[
          { k: "todas", nome: "Todas", n: d.casas.length }, { k: "agora", nome: "Com movimento", n: d.casas.filter((c) => c.pedidosAgora > 0).length }, { k: "paradas", nome: "Sem pedidos", n: d.casas.filter(parada).length },
        ]} />
      </div>
      <section className="mt-4 flex flex-col gap-3">
        {pag.items.map((c) => <Casa key={c.id} c={c} dias={d.dias} />)}
        {casas.length === 0 && <Vazio>Nenhuma casa com esse filtro.</Vazio>}
      </section>
      <Pagination {...pag} />
      <p className="mt-6 text-sm text-tinta-2">Uma conta é contada a cada vez que uma mesa começa a pedir depois de 2 horas sem pedidos.</p>
    </>
  );
}

const Mini = ({ rotulo, valor }: { rotulo: string; valor: string }) => (
  <span className="min-w-16 text-center max-sm:text-left"><b className="preco block text-lg leading-tight">{valor}</b><span className="text-xs text-tinta-2">{rotulo}</span></span>
);

function Casa({ c, dias }: { c: CasaStats; dias: number }) {
  const [aberta, setAberta] = useState(false);
  const mesas = usePagination(c.mesas, 10);
  return (
    <article className="rounded-[18px] bg-white">
      <button onClick={() => setAberta((v) => !v)} aria-expanded={aberta} className="flex w-full flex-wrap items-center gap-x-5 gap-y-3 p-4 text-left">
        <span className="min-w-[200px] flex-1">
          <span className="flex flex-wrap items-center gap-2 font-display text-xl font-bold">
            {c.name}
            {c.isDemo && <span className="rounded-[6px] bg-loucca-2 px-2 text-sm">exemplo</span>}
            {c.pedidosAgora > 0 && <span className="rounded-[6px] bg-[#d5efdf] px-2 text-sm text-[#14532d]">pedindo agora</span>}
          </span>
          <span className="block text-sm text-tinta-2">{c.donos.join(", ") || "sem dono"} · desde {data(c.createdAt)}</span>
        </span>
        {!c.isDemo && <Etiqueta c={c} />}
        <Mini rotulo="contas" valor={String(c.contas)} /><Mini rotulo="pedidos" valor={String(c.pedidos)} /><Mini rotulo="vendido" valor={brl(c.faturadoCents)} />
        <ChevronDown className={`size-5 transition max-sm:ml-auto ${aberta ? "rotate-180" : ""}`} />
      </button>
      {aberta && (
        <div className="border-t-2 border-loucca px-4 pb-5 pt-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a href={`/painel/${c.slug}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-[10px] bg-jabuticaba px-3.5 py-2 font-semibold text-white">Abrir o painel <ExternalLink className="size-4" /></a>
            <p className="text-sm text-tinta-2">Último pedido {quando(c.ultimoPedido)}{c.cancelados > 0 && ` · ${c.cancelados} ${c.cancelados === 1 ? "cancelado" : "cancelados"}`}</p>
          </div>
          <h3 className="mt-5 font-display text-lg font-bold">Mesas · {nomePeriodo(dias)}</h3>
          <div className="relative mt-2 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead className="text-sm text-tinta-2"><tr><th className="py-1.5">Mesa</th><th>Contas</th><th>Pedidos</th><th>Vendido</th><th>Último pedido</th><th><span className="sr-only">Cardápio</span></th></tr></thead>
              <tbody>
                {mesas.items.map((m) => (
                  <tr key={m.id} className="border-t border-loucca">
                    <td className="py-2 font-bold">Mesa {m.number}</td><td>{m.contas}</td><td>{m.pedidos}</td>
                    <td className="preco">{brl(m.faturadoCents)}</td><td>{quando(m.ultimoPedido)}</td>
                    <td className="text-right"><a href={`/m/${m.token}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-goiabada underline">abrir cardápio</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...mesas} />
        </div>
      )}
    </article>
  );
}
