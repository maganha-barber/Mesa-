"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCircle, RefreshCw, Search, Trash2 } from "lucide-react";
import { Pagination, usePagination } from "@/components/Pagination";
import { usePopup } from "@/components/Popup";
import { api } from "@/lib/client";
import { formatarTelefone } from "@/lib/documento";
import { NOME_STATUS_LEAD, STATUS_LEAD, type ContagemDia, type Evento, type Lead, type StatusLead } from "@/lib/leads";

const COR: Record<StatusLead, string> = {
  novo: "bg-manga text-jabuticaba", conversando: "bg-loucca-3 text-tinta", cliente: "bg-[#d5efdf] text-[#14532d]", perdido: "bg-loucca-2 text-tinta-2",
};
const PASSOS: [Evento, string, string][] = [
  ["visita", "Visitas", "abriram o site"],
  ["teste", "Pedidos de teste", "mandaram um pedido na mesa de exemplo"],
  ["lead", "Leads", "deixaram o WhatsApp"],
  ["criar", "Abriram o cadastro", "chegaram na tela de criar a conta"],
];
const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const origem = (f: string) => f || "acesso direto";

/** Aba Leads: quem deixou o contato e quantos passaram por cada passo do site. */
export function Leads({ dias }: { dias: number }) {
  const [d, setD] = useState<{ leads: Lead[]; funil: ContagemDia[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<StatusLead | "todos">("todos");

  const carregar = useCallback(async () => {
    try { setD(await api(`/api/admin/leads?dias=${dias}`)); setErro(null); }
    catch (e) { setErro((e as Error).message); }
  }, [dias]);
  useEffect(() => { void Promise.resolve().then(carregar); }, [carregar]);

  const soma = (ev: Evento, fonte?: string) => (d?.funil ?? []).reduce((s, c) => s + (c.evento === ev && (fonte === undefined || c.fonte === fonte) ? c.n : 0), 0);
  const fontes = [...new Set((d?.funil ?? []).filter((c) => c.evento === "visita" || c.evento === "lead").map((c) => c.fonte))]
    .map((f) => ({ f, visitas: soma("visita", f), leads: soma("lead", f) }))
    .sort((a, b) => b.visitas - a.visitas).slice(0, 8);
  const maior = Math.max(1, ...fontes.map((x) => x.visitas));
  const visitas = soma("visita");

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
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {PASSOS.map(([ev, nome, detalhe], i) => (
          <div key={ev} className={`rounded-[18px] p-4 ${i === 0 ? "bg-jabuticaba text-white" : "bg-white"}`}>
            <div className={`text-sm ${i === 0 ? "text-white/75" : "text-tinta-2"}`}>{nome}</div>
            <div className="preco mt-1 font-display text-3xl font-extrabold">{soma(ev).toLocaleString("pt-BR")}</div>
            <div className={`mt-1 text-sm ${i === 0 ? "text-white/75" : "text-tinta-2"}`}>{detalhe}</div>
          </div>
        ))}
      </section>

      <section className="mt-3 rounded-[18px] bg-white p-5">
        <h2 className="font-display text-xl font-extrabold">De onde vieram</h2>
        {visitas === 0 && fontes.length === 0 ? <p className="mt-2 text-tinta-2">Nenhuma visita contada nesse período.</p> : (
          <ul className="mt-3 space-y-2.5">
            {fontes.map((x) => (
              <li key={x.f} className="grid grid-cols-[8.5rem_1fr_9.5rem] items-center gap-3 max-sm:grid-cols-[6rem_1fr_8rem]">
                <span className="truncate font-semibold" title={origem(x.f)}>{origem(x.f)}</span>
                <span className="h-3 rounded-[4px] bg-loucca-2"><span className="block h-full rounded-[4px] bg-goiabada" style={{ width: `${(x.visitas / maior) * 100}%` }} /></span>
                <span className="preco text-right text-sm">{x.visitas} {x.visitas === 1 ? "visita" : "visitas"} · {x.leads} {x.leads === 1 ? "lead" : "leads"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 flex flex-wrap items-center gap-3">
        <label className="flex min-w-[240px] flex-1 items-center gap-2 rounded-[12px] bg-white px-4 py-3">
          <Search className="size-4 text-tinta-2" />
          <input value={busca} onChange={(e) => { setBusca(e.target.value); pag.setPage(1); }} placeholder="Buscar nome, restaurante, cidade ou telefone" className="w-full bg-transparent outline-none" />
        </label>
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-[12px] bg-white p-1">
          {(["todos", ...STATUS_LEAD] as const).map((k) => (
            <button key={k} onClick={() => { setFiltro(k); pag.setPage(1); }} aria-pressed={filtro === k} className={`shrink-0 rounded-[9px] px-3 py-2 font-semibold transition ${filtro === k ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>
              {k === "todos" ? "Todos" : NOME_STATUS_LEAD[k]} <span className="preco text-sm opacity-70">{k === "todos" ? d.leads.length : d.leads.filter((l) => l.status === k).length}</span>
            </button>
          ))}
        </div>
        <button onClick={carregar} aria-label="Atualizar leads" className="rounded-[12px] bg-white p-3.5 hover:bg-loucca-2"><RefreshCw className="size-4" /></button>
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
