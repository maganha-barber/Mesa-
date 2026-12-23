"use client";
import { ArrowRight } from "lucide-react";
import { brl } from "@/lib/types";
import { Barras, Cartao, GRUPOS, grupoDa, nomePeriodo, Numero, Numeros, type DadosAdmin, type DadosLeads, type Grupo } from "./partes";

/** Visão geral: como está o negócio e o que pede atenção hoje. */
export function Geral({ d, l }: { d: DadosAdmin; l: DadosLeads | null }) {
  const t = d.totais;
  const reais = d.casas.filter((c) => !c.isDemo);
  const nomes = (cs: typeof reais) => cs.map((c) => c.name).slice(0, 3).join(", ") + (cs.length > 3 ? ` e mais ${cs.length - 3}` : "");
  const novos = l?.leads.filter((x) => x.status === "novo") ?? [];
  const acabando = reais.filter((c) => c.situacao.tipo === "teste" && c.situacao.dias <= 5);
  const vencendo = reais.filter((c) => c.situacao.tipo === "vencendo");
  const atrasadas = reais.filter((c) => grupoDa(c) === "atrasada");
  const travadas = reais.filter((c) => grupoDa(c) === "travada");
  const suspeitas = reais.filter((c) => c.suspeita);
  const avisos = [
    { n: novos.length, texto: novos.length === 1 ? "lead esperando resposta" : "leads esperando resposta", quem: novos.slice(0, 3).map((x) => x.restaurante).join(", "), aba: "leads" },
    { n: d.devolucoes.length, texto: d.devolucoes.length === 1 ? "devolução a fazer" : "devoluções a fazer", quem: d.devolucoes.slice(0, 3).map((c) => c.casa).join(", "), aba: "assinaturas" },
    { n: atrasadas.length, texto: atrasadas.length === 1 ? "mensalidade atrasada" : "mensalidades atrasadas", quem: nomes(atrasadas), aba: "assinaturas" },
    { n: travadas.length, texto: travadas.length === 1 ? "casa travada" : "casas travadas", quem: nomes(travadas), aba: "assinaturas" },
    { n: acabando.length, texto: acabando.length === 1 ? "teste acabando" : "testes acabando", quem: nomes(acabando), aba: "assinaturas" },
    { n: vencendo.length, texto: vencendo.length === 1 ? "mensalidade vencendo" : "mensalidades vencendo", quem: nomes(vencendo), aba: "assinaturas" },
    { n: suspeitas.length, texto: suspeitas.length === 1 ? "cupom suspeito" : "cupons suspeitos", quem: nomes(suspeitas), aba: "assinaturas" },
  ].filter((a) => a.n > 0);
  const soma = (ev: string) => (l?.funil ?? []).reduce((s, c) => s + (c.evento === ev ? c.n : 0), 0);
  const funil = [["Visitas", "visita"], ["Pedidos de teste", "teste"], ["Leads", "lead"], ["Abriram o cadastro", "criar"]].map(([nome, ev]) => ({ nome, n: soma(ev), texto: soma(ev).toLocaleString("pt-BR") }));

  return (
    <div className="space-y-3">
      <Numeros>
        <Numero destaque rotulo="Casas pagantes" valor={String(t.pagantes)} detalhe={`de ${t.casas} ${t.casas === 1 ? "cadastrada" : "cadastradas"}`} />
        <Numero rotulo="Mensalidades por mês" valor={brl(t.mrrCents)} detalhe="Só de quem já pagou" />
        <Numero rotulo={`Recebido · ${nomePeriodo(d.dias)}`} valor={brl(t.recebidoPeriodoCents)} detalhe={`${brl(t.recebidoCents)} desde o começo`} />
        <Numero rotulo="Com movimento agora" valor={String(t.agora)} detalhe="Pediram nas últimas 2 horas" />
      </Numeros>
      <div className="grid gap-3 lg:grid-cols-2">
        <Cartao titulo="Precisa de você">
          {avisos.length === 0 ? <p className="text-tinta-2">Nada pendente. Tudo em dia.</p> : (
            <ul className="-mx-2">
              {avisos.map((a) => (
                <li key={a.texto}>
                  <a href={`#${a.aba}`} className="flex items-center gap-3 rounded-[12px] px-2 py-2.5 transition hover:bg-loucca">
                    <span className="preco grid size-10 shrink-0 place-items-center rounded-[10px] bg-manga font-display text-lg font-extrabold">{a.n}</span>
                    <span className="min-w-0 flex-1"><b className="block">{a.texto}</b><span className="block truncate text-sm text-tinta-2">{a.quem}</span></span>
                    <ArrowRight className="size-4 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Como estão as casas">
          <Barras vazio="Nenhuma casa cadastrada ainda." linhas={t.casas === 0 ? [] : (Object.keys(GRUPOS) as Grupo[]).map((g) => {
            const n = reais.filter((c) => grupoDa(c) === g).length;
            return { nome: GRUPOS[g].nome, n, texto: `${n} ${n === 1 ? "casa" : "casas"}` };
          })} />
        </Cartao>
        <Cartao titulo={`Site · ${nomePeriodo(d.dias)}`} lado={<a href="#leads" className="text-sm font-semibold underline underline-offset-4">Ver leads</a>}>
          <Barras linhas={l ? funil : []} vazio="Não deu pra ler os números do site." />
        </Cartao>
        <Cartao titulo={`Uso · ${nomePeriodo(d.dias)}`} lado={<a href="#casas" className="text-sm font-semibold underline underline-offset-4">Ver casas</a>}>
          <dl className="divide-y divide-loucca-2">
            {[["Contas abertas nas mesas", t.contas.toLocaleString("pt-BR")], ["Pedidos", t.pedidos.toLocaleString("pt-BR")], ["Vendido pelas casas", brl(t.faturadoCents)]].map(([a, b]) => (
              <div key={a} className="flex justify-between gap-4 py-2.5"><dt>{a}</dt><dd className="preco font-bold">{b}</dd></div>
            ))}
          </dl>
        </Cartao>
      </div>
    </div>
  );
}
