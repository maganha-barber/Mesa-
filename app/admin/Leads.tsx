"use client";
import { useMemo, useState } from "react";
import { MessageCircle, Trash2 } from "lucide-react";
import { Pagination, usePagination } from "@/components/Pagination";
import { usePopup } from "@/components/Popup";
import { api } from "@/lib/client";
import { formatarTelefone } from "@/lib/documento";
import { NOME_STATUS_LEAD, STATUS_LEAD, type Evento, type Lead, type StatusLead } from "@/lib/leads";
import { Busca } from "./Busca";
import { Barras, Cartao, Filtros, Numero, Numeros, quando, type DadosLeads } from "./partes";

const COR: Record<StatusLead, string> = {
  novo: "bg-manga text-jabuticaba", conversando: "bg-loucca-3 text-tinta", cliente: "bg-[#d5efdf] text-[#14532d]", perdido: "bg-loucca-2 text-tinta-2",
};
const PASSOS: [Evento, string, string][] = [
  ["visita", "Visitas", "abriram o site"],
  ["teste", "Pedidos de teste", "mandaram um pedido na mesa de exemplo"],
  ["lead", "Leads", "deixaram o WhatsApp"],
  ["criar", "Abriram o cadastro", "chegaram na tela de criar a conta"],
];
const origem = (f: string) => f || "acesso direto";

/** Aba Leads: quem deixou o contato e quantos passaram por cada passo do site. */
export function Leads({ d, erro, carregar }: { d: DadosLeads | null; erro: string | null; carregar: () => void }) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<StatusLead | "todos">("todos");

  const soma = (ev: Evento, fonte?: string) => (d?.funil ?? []).reduce((s, c) => s + (c.evento === ev && (fonte === undefined || c.fonte === fonte) ? c.n : 0), 0);
  const fontes = [...new Set((d?.funil ?? []).filter((c) => c.evento === "visita" || c.evento === "lead").map((c) => c.fonte))]
    .map((f) => ({ f, visitas: soma("visita", f), leads: soma("lead", f) }))
    .sort((a, b) => b.visitas - a.visitas).slice(0, 8);

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase(), num = q.replace(/\D/g, "");
    return (d?.leads ?? []).filter((l) => (filtro === "todos" || l.status === filtro)
      && (!q || [l.nome, l.restaurante, l.cidade, l.fonte].some((x) => x.toLowerCase().includes(q)) || (!!num && l.telefone.includes(num))));
  }, [d, busca, filtro]);
  const pag = usePagination(lista, 10);

  if (erro && !d) return <p className="rounded-[16px] bg-white p-6 text-center">{erro} <button onClick={carregar} className="ml-2 font-semibold underline underline-offset-4">Tentar de novo</button></p>;
  if (!d) return <p className="rounded-[16px] bg-white p-6 text-center text-tinta-2">Abrindo os leads…</p>;

  return (
    <>
      {erro && <p role="alert" className="mb-3 rounded-[12px] bg-goiabada px-4 py-3 text-white">{erro}</p>}
      <Numeros>
        {PASSOS.map(([ev, nome, detalhe], i) => <Numero key={ev} destaque={i === 0} rotulo={nome} valor={soma(ev).toLocaleString("pt-BR")} detalhe={detalhe} />)}
      </Numeros>

      <Cartao titulo="De onde vieram" className="mt-3">
        <Barras vazio="Nenhuma visita contada nesse período." linhas={fontes.map((x) => ({ nome: origem(x.f), n: x.visitas, texto: `${x.visitas} ${x.visitas === 1 ? "visita" : "visitas"} · ${x.leads} ${x.leads === 1 ? "lead" : "leads"}` }))} />
      </Cartao>

      <section className="mt-6 flex flex-wrap items-center gap-3">
        <Busca valor={busca} onChange={(v) => { setBusca(v); pag.setPage(1); }} dica="Buscar nome, restaurante, cidade ou telefone" />
        <Filtros valor={filtro} onChange={(k) => { setFiltro(k); pag.setPage(1); }} opcoes={(["todos", ...STATUS_LEAD] as const).map((k) => ({ k, nome: k === "todos" ? "Todos" : NOME_STATUS_LEAD[k], n: k === "todos" ? d.leads.length : d.leads.filter((l) => l.status === k).length }))} />
      </section>

      <section className="mt-4 flex flex-col gap-3">
        {pag.items.map((l) => <LinhaLead key={l.id} l={l} onMudou={carregar} />)}
        {lista.length === 0 && <p className="rounded-[16px] bg-white p-6 text-center text-tinta-2">{d.leads.length ? "Nenhum lead com esse filtro." : "Ninguém deixou o contato ainda. O formulário fica no fim da página inicial."}</p>}
      </section>
      <Pagination {...pag} />
      <p className="mt-6 text-sm text-tinta-2">A lista mostra todos os leads; o período de cima vale pros números. A visita é contada uma vez por aba aberta e não identifica a pessoa.</p>
    </>
  );
}

function LinhaLead({ l, onMudou }: { l: Lead; onMudou: () => void }) {
  const popup = usePopup();
  const [nota, setNota] = useState(l.nota);
  const [salvando, setSalvando] = useState(false);

  async function salvar(corpo: object) {
    setSalvando(true);
    try { await api("/api/admin/leads", { id: l.id, ...corpo }); onMudou(); }
    catch (e) { void popup.avisar("Não deu certo", (e as Error).message); }
    finally { setSalvando(false); }
  }
  async function apagar() {
    if (await popup.confirmar(`Apagar o lead ${l.nome}?`, { texto: "O contato some de vez.", ok: "Apagar", perigo: true })) await salvar({ action: "apagar" });
  }

  return (
    <article className="rounded-[16px] bg-white p-4">
      {popup.elemento}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-[200px] flex-1">
          <h3 className="font-display text-lg font-extrabold leading-tight">{l.restaurante}</h3>
          <p>{l.nome}{l.cidade && ` · ${l.cidade}`}</p>
          <p className="text-sm text-tinta-2">{quando(l.createdAt)} · {origem(l.fonte)}{l.campanha && ` · ${l.campanha}`}</p>
        </div>
        <select aria-label={`Situação de ${l.nome}`} value={l.status} disabled={salvando} onChange={(e) => salvar({ action: "mudar", status: e.target.value })} className={`rounded-[10px] px-3 py-2.5 font-semibold ${COR[l.status]}`}>
          {STATUS_LEAD.map((s) => <option key={s} value={s}>{NOME_STATUS_LEAD[s]}</option>)}
        </select>
        <a href={`https://wa.me/55${l.telefone}?text=${encodeURIComponent(`Oi, ${l.nome.split(" ")[0]}! Aqui é do Mesaí. Você pediu pra conhecer o sistema no ${l.restaurante}. Posso te mostrar?`)}`} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-[10px] bg-jabuticaba px-3.5 py-2.5 font-semibold text-white hover:bg-jabuticaba-2">
          <MessageCircle className="size-4" /> {formatarTelefone(l.telefone)}
        </a>
        <button onClick={apagar} disabled={salvando} aria-label={`Apagar ${l.nome}`} className="rounded-[10px] p-2.5 text-goiabada hover:bg-loucca-2"><Trash2 className="size-4" /></button>
      </div>
      <input value={nota} maxLength={500} onChange={(e) => setNota(e.target.value)} onBlur={() => { if (nota.trim() !== l.nota) void salvar({ action: "mudar", nota }); }}
        aria-label={`Anotação sobre ${l.nome}`} placeholder="Anotação (ex.: ligar na terça, 12 mesas)" className="mt-3 w-full rounded-[10px] bg-loucca px-3 py-2 outline-none focus:ring-2 focus:ring-jabuticaba" />
    </article>
  );
}
