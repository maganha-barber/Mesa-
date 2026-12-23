"use client";
import { useState } from "react";
import { ArrowLeftRight, BellRing, Check, ChefHat, ExternalLink, Printer, Receipt, Settings2 } from "lucide-react";
import { DividirConta } from "@/components/DividirConta";
import { MesasDaCasa } from "@/components/painel/GerenciarMesas";
import { Sheet } from "@/components/Sheet";
import { imprimirConta, lerImpressao } from "@/lib/comanda";
import { brl, contaDaMesa, couvertDaMesa, mesasOcupadas, pct, type Call, type Order, type PanelView, type Table } from "@/lib/types";
import { minutesAgo } from "./tempo";

type Estado = "livre" | "aberta" | "garcom" | "conta";
interface MesaAgora { mesa: Table; estado: Estado; pedidos: Order[]; chamados: Call[]; desde: string | null; naCozinha: number; totalCents: number }
const ESTADO: Record<Estado, { nome: string; cor: string }> = {
  livre: { nome: "Livre", cor: "bg-white" },
  aberta: { nome: "Conta aberta", cor: "bg-[#fff3d6]" },
  garcom: { nome: "Chamou o garçom", cor: "bg-goiabada text-white" },
  conta: { nome: "Pediu a conta", cor: "bg-goiabada text-white" },
};
type Filtro = "todas" | "ocupadas" | "livres";

/** O salão ao vivo: cada mesa, em que pé está e quanto já deu. Tocar abre a conta. */
export function Salao({ data, act, slug, refresh }: { slug: string; refresh: () => void; data: PanelView; act: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [gerir, setGerir] = useState(false);
  const [abertaId, setAbertaId] = useState<string | null>(null);
  const ocupadas = mesasOcupadas(data.tables, data.orders);
  const mesas: MesaAgora[] = data.tables.map((mesa) => {
    const pedidos = ocupadas.get(mesa.id)?.pedidos ?? [];
    const chamados = data.openCalls.filter((c) => c.tableId === mesa.id);
    return {
      mesa, pedidos, chamados,
      estado: chamados.some((c) => c.type === "conta") ? "conta" : chamados.length ? "garcom" : pedidos.length ? "aberta" : "livre",
      desde: pedidos.reduce<string | null>((a, o) => (!a || o.createdAt < a ? o.createdAt : a), null),
      naCozinha: pedidos.filter((o) => o.status !== "entregue").length,
      totalCents: contaDaMesa(pedidos, data.restaurant.serviceFeePct, couvertDaMesa(data.restaurant, mesa)).totalCents,
    };
  });
  const usadas = mesas.filter((m) => m.estado !== "livre"), livres = mesas.filter((m) => m.estado === "livre");
  const vistas = filtro === "ocupadas" ? usadas : filtro === "livres" ? livres : mesas;
  const aberta = mesas.find((m) => m.mesa.id === abertaId);
  const emAberto = mesas.reduce((s, m) => s + m.totalCents, 0);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-[14px] bg-white p-1">
          {([["todas", "Todas", mesas.length], ["ocupadas", "Ocupadas", usadas.length], ["livres", "Livres", livres.length]] as const).map(([k, nome, n]) => (
            <button key={k} onClick={() => setFiltro(k)} aria-pressed={filtro === k}
              className={`rounded-[10px] px-3.5 py-2.5 font-display font-bold transition ${filtro === k ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>
              {nome} <span className="preco text-sm opacity-70">{n}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <p className="text-lg">Em aberto no salão: <b className="preco font-display text-2xl font-extrabold">{brl(emAberto)}</b></p>
          {!data.restaurant.isDemo && (
            <button onClick={() => setGerir(!gerir)} aria-expanded={gerir} className="flex items-center gap-2 rounded-[12px] bg-jabuticaba px-4 py-2.5 font-display font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">
              <Settings2 className="size-5" /> {gerir ? "Fechar" : "Gerenciar mesas"}
            </button>
          )}
        </div>
      </div>
      {gerir && <MesasDaCasa slug={slug} restaurant={data.restaurant} mesas={data.tables.length} onMudou={refresh} />}
      {vistas.length === 0 && <p className="rounded-[20px] bg-white p-8 text-center text-lg text-tinta-2">{filtro === "livres" ? "Casa cheia: nenhuma mesa livre." : "Nenhuma mesa ocupada agora."}</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {vistas.map((m) => {
          const e = ESTADO[m.estado], chama = m.estado === "garcom" || m.estado === "conta";
          return (
            <li key={m.mesa.id}>
              <button onClick={() => setAbertaId(m.mesa.id)} className={`flex h-full min-h-36 w-full flex-col rounded-[20px] p-4 text-left transition hover:brightness-[0.97] active:scale-[0.98] ${e.cor} ${chama ? "animate-pulso" : ""}`}>
                <span className="flex w-full items-start justify-between gap-2">
                  <span className="font-display text-4xl font-extrabold leading-none tracking-[-0.03em]">{m.mesa.number}</span>
                  {m.estado === "conta" ? <Receipt className="size-5" /> : m.estado === "garcom" ? <BellRing className="size-5" /> : m.desde && <span className="text-sm">{minutesAgo(m.desde)}</span>}
                </span>
                <span className={`mt-2 text-base ${m.estado === "livre" ? "text-tinta-2" : "font-semibold"}`}>{e.nome}</span>
                {m.pedidos.length > 0 && (
                  <span className="mt-auto flex w-full flex-wrap items-end justify-between gap-x-2 pt-3">
                    <span className="preco font-display text-xl font-extrabold">{brl(m.totalCents)}</span>
                    {m.naCozinha > 0 && <span className="flex items-center gap-1 text-sm" title="Pedidos ainda não entregues"><ChefHat className="size-4" /> {m.naCozinha}</span>}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {aberta && <ContaDaMesa key={aberta.mesa.id} m={aberta} data={data} livres={livres.map((l) => l.mesa)} act={act} slug={slug} fechar={() => setAbertaId(null)} />}
    </>
  );
}

function ContaDaMesa({ m, data, livres, act, slug, fechar }: { slug: string; m: MesaAgora; data: PanelView; livres: Table[]; act: (b: Record<string, unknown>) => Promise<boolean>; fechar: () => void }) {
  const [modo, setModo] = useState<"nada" | "fechar" | "trocar">("nada");
  const [indo, setIndo] = useState(false);
  const conta = contaDaMesa(m.pedidos, data.restaurant.serviceFeePct, couvertDaMesa(data.restaurant, m.mesa));
  const outras = livres.filter((l) => l.id !== m.mesa.id);
  async function fazer(corpo: Record<string, unknown>, sai = true) {
    setIndo(true);
    await act(corpo); // se der erro, o aviso aparece na página
    setIndo(false);
    if (sai) fechar();
  }
  const botao = "flex items-center justify-center gap-2 rounded-[12px] px-4 py-3 font-display text-base font-bold transition active:scale-95 disabled:opacity-40";
  return (
    <Sheet open onClose={fechar} title={`Mesa ${m.mesa.number}`} rodape={
      modo === "fechar" ? (
        <div>
          <p className="font-semibold">{m.naCozinha ? `Ainda tem ${m.naCozinha} ${m.naCozinha === 1 ? "pedido" : "pedidos"} sem entregar. Fechar mesmo assim?` : "A conta foi paga? A mesa volta zerada pro próximo cliente."}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => setModo("nada")} className={`${botao} bg-loucca-2`}>Voltar</button>
            <button disabled={indo} onClick={() => fazer({ action: "tableClose", tableId: m.mesa.id })} className={`${botao} bg-jabuticaba text-white`}>Fechar conta</button>
          </div>
        </div>
      ) : modo === "trocar" ? (
        <div>
          <p className="font-semibold">Levar a conta pra qual mesa?</p>
          <div className="mt-3 flex max-h-40 flex-wrap gap-2 overflow-y-auto">
            {outras.map((l) => <button key={l.id} disabled={indo} onClick={() => fazer({ action: "tableMove", from: m.mesa.id, to: l.id })} className="preco min-w-12 rounded-[10px] bg-white px-3 py-2.5 text-lg font-bold hover:bg-manga">{l.number}</button>)}
          </div>
          <button onClick={() => setModo("nada")} className="mt-3 font-semibold underline underline-offset-4">Voltar</button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {m.pedidos.length > 0 && <>
            <button onClick={() => setModo("fechar")} className={`${botao} flex-1 whitespace-nowrap bg-jabuticaba text-white`}><Check className="size-5" /> Fechar conta</button>
            <button onClick={() => setModo("trocar")} disabled={!outras.length} className={`${botao} flex-1 whitespace-nowrap bg-white`}><ArrowLeftRight className="size-5" /> Trocar mesa</button>
          </>}
          <a href={`/m/${m.mesa.token}`} target="_blank" rel="noreferrer" className={`${botao} flex-1 whitespace-nowrap bg-white`}><ExternalLink className="size-5" /> Abrir cardápio</a>
          {m.pedidos.length > 0 && <button onClick={() => imprimirConta(data, m.mesa.id, lerImpressao(slug).papel)} className={`${botao} flex-1 whitespace-nowrap bg-white`}><Printer className="size-5" /> Imprimir conta</button>}
        </div>
      )
    }>
      {m.chamados.map((c) => (
        <div key={c.id} className="mb-3 flex items-center justify-between gap-3 rounded-[14px] bg-goiabada py-2.5 pl-4 pr-2.5 text-white">
          <span><b>{c.type === "conta" ? "Pediu a conta" : "Chamou o garçom"}</b> · {minutesAgo(c.createdAt)}</span>
          <button disabled={indo} onClick={() => fazer({ action: "resolveCall", callId: c.id }, false)} className="rounded-[10px] bg-white px-3.5 py-2 font-display font-bold text-goiabada">Atendido</button>
        </div>
      ))}
      {conta.linhas.length === 0 ? <p className="py-4 text-lg text-tinta-2">Mesa livre. Quando alguém pedir, a conta aparece aqui.</p> : (
        <>
          <p className="text-base text-tinta-2">{m.pedidos.length} {m.pedidos.length === 1 ? "pedido" : "pedidos"} · primeiro {minutesAgo(m.desde!)}{m.naCozinha > 0 && ` · ${m.naCozinha} sem entregar`}</p>
          <ul className="mt-2 divide-y divide-loucca-3">
            {conta.linhas.map((l, i) => (
              <li key={i} className="flex gap-3 py-2.5 text-lg">
                <span className="preco font-bold">{l.qty}×</span>
                <span className="min-w-0 flex-1">{l.name}{l.detalhe && <span className="block text-sm text-tinta-2">{l.detalhe}</span>}</span>
                <span className="preco">{brl(l.totalCents)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-2 space-y-1.5 border-t-2 border-loucca-3 pt-3">
            {conta.taxaCents > 0 && <div className="flex justify-between"><dt>Serviço ({pct(conta.taxaPct)})</dt><dd className="preco">{brl(conta.taxaCents)}</dd></div>}
            {conta.couvertCents > 0 && <div className="flex justify-between"><dt>Couvert ({conta.pessoas} {conta.pessoas === 1 ? "pessoa" : "pessoas"})</dt><dd className="preco">{brl(conta.couvertCents)}</dd></div>}
            <div className="flex items-baseline justify-between font-display text-2xl font-extrabold"><dt>Total</dt><dd className="preco">{brl(conta.totalCents)}</dd></div>
          </dl>
          {conta.totalCents > 0 && <DividirConta totalCents={conta.totalCents} pessoas={m.mesa.people} />}
        </>
      )}
    </Sheet>
  );
}
