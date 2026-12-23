"use client";
import { useState } from "react";
import { usePopup } from "@/components/Popup";
import type { CasaStats, ContaAdmin, PagamentoAdmin } from "@/lib/adminStats";
import type { Cancelamento } from "@/lib/cancelamento";
import { api } from "@/lib/client";
import type { ContagemDia, Lead } from "@/lib/leads";
import { brl } from "@/lib/types";

/* Peças que as seções do admin dividem. */

export type DadosAdmin = {
  email: string; dias: number; casas: CasaStats[]; pagamentos: PagamentoAdmin[]; porMes: { mes: string; cents: number }[]; contasLogin: ContaAdmin[]; devolucoes: Cancelamento[];
  totais: {
    casas: number; pagantes: number; cortesias: number; pendentes: number; atrasadas: number; agora: number; mrrCents: number;
    recebidoCents: number; recebidoPeriodoCents: number; pedidos: number; contas: number; faturadoCents: number;
  };
};
export type DadosLeads = { leads: Lead[]; funil: ContagemDia[] };

export const data = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—");
export const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
export const nomePeriodo = (dias: number) => (dias === 1 ? "24h" : dias === 365 ? "1 ano" : `${dias} dias`);
export const linkWhats = (telefone: string, texto: string) => `https://wa.me/55${telefone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "")}?text=${encodeURIComponent(texto)}`;

export type Grupo = "pagante" | "teste" | "cortesia" | "atrasada" | "travada" | "cancelada";
export const GRUPOS: Record<Grupo, { nome: string; cor: string }> = {
  pagante: { nome: "Pagante", cor: "bg-[#d5efdf] text-[#14532d]" },
  teste: { nome: "Teste grátis", cor: "bg-manga/40 text-tinta" },
  cortesia: { nome: "Cortesia", cor: "bg-loucca-3 text-tinta" },
  atrasada: { nome: "Atrasada", cor: "bg-goiabada text-white" },
  travada: { nome: "Travada", cor: "bg-jabuticaba text-white" },
  cancelada: { nome: "Cancelada", cor: "bg-loucca-2 text-tinta-2" },
};
export function grupoDa(c: CasaStats): Grupo {
  const t = c.situacao.tipo;
  if (t === "cancelada" || (c.situacao.tipo === "bloqueada" && c.situacao.cancelou)) return "cancelada";
  if (t === "bloqueada") return "travada";
  if (t === "atrasada") return "atrasada";
  if (t === "teste" || t === "pendente") return "teste";
  return c.cortesia ? "cortesia" : "pagante";
}
export const ateDa = (c: CasaStats) => ("ate" in c.situacao ? c.situacao.ate : null);

export function Etiqueta({ c }: { c: CasaStats }) {
  const g = GRUPOS[grupoDa(c)];
  return <span className={`whitespace-nowrap rounded-[8px] px-2.5 py-1 text-sm font-bold ${g.cor}`}>{g.nome}</span>;
}

export function Numero({ rotulo, valor, detalhe, destaque = false }: { rotulo: string; valor: string; detalhe: string; destaque?: boolean }) {
  return (
    <div className={`rounded-[18px] p-4 ${destaque ? "bg-jabuticaba text-white" : "bg-white"}`}>
      <div className={`text-sm ${destaque ? "text-white/75" : "text-tinta-2"}`}>{rotulo}</div>
      <div className="preco mt-1 font-display text-[1.45rem] font-extrabold leading-tight sm:text-3xl">{valor}</div>
      <div className={`mt-1 text-sm ${destaque ? "text-white/75" : "text-tinta-2"}`}>{detalhe}</div>
    </div>
  );
}
export const Numeros = ({ children }: { children: React.ReactNode }) => <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">{children}</section>;

export function Cartao({ titulo, lado, children, className = "" }: { titulo: string; lado?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-[18px] bg-white p-5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-xl font-extrabold">{titulo}</h2>{lado}</div>
      <div className="mt-3">{children}</div>
    </section>
  );
}
export const Vazio = ({ children }: { children: React.ReactNode }) => <p className="rounded-[16px] bg-white p-6 text-center text-tinta-2">{children}</p>;

/** Barras deitadas, todas na mesma escala. */
export function Barras({ linhas, vazio = "Sem dados nesse período." }: { linhas: { nome: string; n: number; texto: string }[]; vazio?: string }) {
  if (!linhas.length) return <p className="text-tinta-2">{vazio}</p>;
  const maior = Math.max(1, ...linhas.map((l) => l.n));
  return (
    <ul className="space-y-2.5">
      {linhas.map((l) => (
        <li key={l.nome} className="grid grid-cols-[9.5rem_1fr_auto] items-center gap-3 max-sm:grid-cols-[7rem_1fr_auto]">
          <span className="line-clamp-2 font-semibold leading-tight [overflow-wrap:anywhere]" title={l.nome}>{l.nome}</span>
          <span className="h-3 rounded-[4px] bg-loucca-2"><span className="block h-full rounded-[4px] bg-goiabada" style={{ width: `${(l.n / maior) * 100}%` }} /></span>
          <span className="preco min-w-[8rem] text-right text-sm max-sm:min-w-[4.5rem]">{l.texto}</span>
        </li>
      ))}
    </ul>
  );
}

export function Filtros<K extends string>({ opcoes, valor, onChange }: { opcoes: { k: K; nome: string; n?: number }[]; valor: K; onChange: (k: K) => void }) {
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-[12px] bg-white p-1">
      {opcoes.map((o) => (
        <button key={o.k} onClick={() => onChange(o.k)} aria-pressed={valor === o.k} className={`shrink-0 rounded-[9px] px-3 py-2 font-semibold transition ${valor === o.k ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>
          {o.nome}{o.n !== undefined && <span className="preco ml-1.5 text-sm opacity-70">{o.n}</span>}
        </button>
      ))}
    </div>
  );
}

/** Ações do admin numa casa, sempre com confirmação. */
export function useAcoes(onMudou: () => void) {
  const popup = usePopup();
  const [mudando, setMudando] = useState(false);

  async function rodar(corpo: object, depois?: (r: never) => void | Promise<void>) {
    setMudando(true);
    try { const r = await api<never>("/api/admin", corpo); if (depois) await depois(r); onMudou(); }
    catch (e) { void popup.avisar("Não deu certo", (e as Error).message); }
    finally { setMudando(false); }
  }

  return {
    elemento: popup.elemento, mudando,
    async pagarTeste(c: CasaStats) {
      if (!(await popup.confirmar(`Testar pagamento de R$ 1 em ${c.name}?`, { texto: "Abre o checkout da InfinitePay com R$ 1,00. Pagando, a casa ganha 1 mês e você volta pro painel dela.", ok: "Abrir checkout" }))) return;
      await rodar({ action: "linkTeste", slug: c.slug }, (r: { url: string }) => { window.location.href = r.url; });
    },
    async liberar(c: CasaStats, meses: number) {
      const ok = meses === 0
        ? await popup.confirmar(`Tirar a liberação de ${c.name}?`, { texto: "A casa volta pra \"não pagou\". Se os dias grátis já acabaram, o painel e os pedidos dela travam na hora.", ok: "Tirar liberação", perigo: true })
        : await popup.confirmar(`Liberar ${meses === 1 ? "1 mês" : "12 meses"} grátis pra ${c.name}?`, { texto: "A casa fica em dia sem cobrança nenhuma.", ok: "Liberar" });
      if (ok) await rodar({ action: "liberar", restaurantId: c.id, meses });
    },
    async semCupom(c: CasaStats) {
      if (await popup.confirmar(`Tirar o cupom de ${c.name}?`, { texto: c.cupomDescontoCents ? `As próximas cobranças saem com o preço cheio (${brl(c.mensalCents)} por mês).` : "Os dias grátis acabam. Se a casa ainda não pagou, o painel trava na hora.", ok: "Tirar cupom", perigo: true })) await rodar({ action: "tirarCupom", restaurantId: c.id });
    },
    async devolvido(c: Cancelamento) {
      if (await popup.confirmar(`Já devolveu ${brl(c.devolverCents)} pra ${c.casa}?`, { texto: "Só marca aqui que o dinheiro voltou, e a casa passa a ver isso no comprovante dela. A devolução em si é feita no app da InfinitePay.", ok: "Já devolvi" })) await rodar({ action: "devolvido", id: c.id });
    },
    async excluir(email: string) {
      const ok = await popup.confirmar(`Excluir a conta ${email} de vez?`, {
        texto: "Apaga o login e as casas em que ela é a única dona, com mesas, cardápio, fotos, pedidos e pagamentos. Não tem como desfazer.",
        ok: "Excluir de vez", perigo: true, digitar: email,
      });
      if (!ok) return;
      await rodar({ action: "excluirConta", email, confirmacao: email }, async (r: { casasApagadas: string[]; casasMantidas: string[] }) => {
        await popup.avisar("Conta excluída", [
          r.casasApagadas.length ? `Casas apagadas: ${r.casasApagadas.join(", ")}.` : "Nenhuma casa foi apagada.",
          r.casasMantidas.length ? `Ficaram (têm outro dono): ${r.casasMantidas.join(", ")}.` : "",
        ].join(" ").trim());
      });
    },
  };
}
/** Só faz sentido tirar de quem está em dia. */
export const podeTirar = (c: CasaStats) => c.situacao.tipo === "ativa" || c.situacao.tipo === "vencendo";
