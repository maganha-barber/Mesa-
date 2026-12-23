"use client";
import { useState } from "react";
import { Pagination, usePagination } from "@/components/Pagination";
import { valorPorMes } from "@/lib/adminStats";
import { brl } from "@/lib/types";
import { ateDa, Barras, Cartao, data, Filtros, nomePeriodo, Numero, Numeros, quando, type DadosAdmin } from "./partes";

const METODO: Record<string, string> = { pix: "Pix", credit_card: "Cartão" };
const nomeMes = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" }).replace(" de ", " ").replace(".", "");

/** Finanças: o dinheiro que entrou e o que deve entrar pro Mesaí. */
export function Financas({ d }: { d: DadosAdmin }) {
  const [filtro, setFiltro] = useState<"pagas" | "abertas">("pagas");
  const pagas = d.pagamentos.filter((p) => p.paga), abertas = d.pagamentos.filter((p) => !p.paga);
  const pag = usePagination(filtro === "pagas" ? pagas : abertas, 10);
  const [agora] = useState(() => Date.now());
  // quem já paga e vence nos próximos 30 dias; no anual, a renovação é de 10 mensalidades
  const proximas = d.casas.filter((c) => !c.isDemo && c.jaPagou && !c.cancelamento && ateDa(c) && Date.parse(ateDa(c)!) > agora && Date.parse(ateDa(c)!) < agora + 30 * 86_400_000)
    .map((c) => ({ id: c.id, nome: c.name, ate: ateDa(c)!, cents: valorPorMes(c) * (c.billing === "anual" ? 12 : 1) })).sort((a, b) => a.ate.localeCompare(b.ate));
  const previsto = proximas.reduce((s, p) => s + p.cents, 0);
  return (
    <>
      <Numeros>
        <Numero destaque rotulo={`Recebido · ${nomePeriodo(d.dias)}`} valor={brl(d.totais.recebidoPeriodoCents)} detalhe="Já com os testes de R$ 1" />
        <Numero rotulo="Mensalidades por mês" valor={brl(d.totais.mrrCents)} detalhe={`${d.totais.pagantes} ${d.totais.pagantes === 1 ? "casa pagante" : "casas pagantes"}`} />
        <Numero rotulo="A receber em 30 dias" valor={brl(previsto)} detalhe={`${proximas.length} ${proximas.length === 1 ? "renovação" : "renovações"}`} />
        <Numero rotulo="Recebido no total" valor={brl(d.totais.recebidoCents)} detalhe="Desde o começo, já sem o que foi devolvido" />
      </Numeros>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Cartao titulo="Recebido por mês"><Barras linhas={d.porMes.map((m) => ({ nome: nomeMes(m.mes), n: m.cents, texto: brl(m.cents) }))} /></Cartao>
        <Cartao titulo="Próximas renovações">
          {proximas.length === 0 ? <p className="text-tinta-2">Nenhuma casa pagante vence nos próximos 30 dias.</p> : (
            <ul className="divide-y divide-loucca-2">
              {proximas.slice(0, 6).map((p) => <li key={p.id} className="flex justify-between gap-3 py-2.5"><span className="min-w-0 truncate"><b>{p.nome}</b> · {data(p.ate)}</span><span className="preco font-bold">{brl(p.cents)}</span></li>)}
              {proximas.length > 6 && <li className="py-2.5 text-sm text-tinta-2">E mais {proximas.length - 6}.</li>}
            </ul>
          )}
        </Cartao>
      </div>
      <Cartao className="mt-3" titulo="Cobranças" lado={<div className="rounded-[14px] bg-loucca p-1"><Filtros valor={filtro} onChange={(k) => { setFiltro(k); pag.setPage(1); }} opcoes={[{ k: "pagas", nome: "Pagas", n: pagas.length }, { k: "abertas", nome: "Não pagas", n: abertas.length }]} /></div>}>
        {pag.items.length === 0 ? <p className="text-tinta-2">{filtro === "pagas" ? "Nenhum pagamento ainda." : "Nenhum link aberto sem pagar."}</p> : (
          <ul className="divide-y divide-loucca-2">
            {pag.items.map((p, i) => (
              <li key={`${p.slug}-${p.criadoEm}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0"><b>{p.casa}</b>{p.teste && <span className="ml-2 rounded-[6px] bg-loucca-2 px-2 text-sm">teste</span>}
                  <span className="block text-sm text-tinta-2">{p.paga ? `${quando(p.pagoEm)} · ${METODO[p.metodo ?? ""] ?? "InfinitePay"}` : `link criado em ${quando(p.criadoEm)}`}</span></span>
                <span className="preco shrink-0 font-bold">{brl(p.valorCents)}</span>
              </li>
            ))}
          </ul>
        )}
        <Pagination {...pag} />
      </Cartao>
      <p className="mt-6 text-sm text-tinta-2">Valores cobrados das casas, sem descontar a taxa da InfinitePay. O que os restaurantes vendem fica em Casas.</p>
    </>
  );
}
