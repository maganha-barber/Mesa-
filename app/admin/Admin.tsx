"use client";
import { usePopup } from "@/components/Popup";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, ExternalLink, LogOut, RefreshCw, Search } from "lucide-react";
import { supabaseBrowser, supabaseLigado } from "@/lib/supabaseBrowser";
import { api } from "@/lib/client";
import type { CasaStats } from "@/lib/adminStats";
import { semPagar, type Situacao } from "@/lib/assinatura";
import { brl } from "@/lib/types";
import { Logo } from "@/components/Marca";
import { Pagination, usePagination } from "@/components/Pagination";
import { Carregando } from "@/components/Carregando";
import { Leads } from "./Leads";

type Dados = {
  email: string; dias: number; casas: CasaStats[];
  totais: { casas: number; pagantes: number; pendentes: number; atrasadas: number; mrrCents: number; recebidoCents: number; pedidos: number; contas: number; faturadoCents: number };
};

const data = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—");
const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

const SITUACAO: Record<Situacao["tipo"], { txt: string; cor: string }> = {
  pendente: { txt: "Não pagou", cor: "bg-loucca-3 text-tinta" },
  teste: { txt: "Teste grátis", cor: "bg-loucca-3 text-tinta" },
  ativa: { txt: "Em dia", cor: "bg-[#d5efdf] text-[#14532d]" },
  vencendo: { txt: "Vencendo", cor: "bg-manga text-jabuticaba" },
  atrasada: { txt: "Atrasada", cor: "bg-goiabada text-white" },
  bloqueada: { txt: "Travada", cor: "bg-jabuticaba text-white" },
};
const FILTROS = [["todas", "Todas"], ["pagantes", "Em dia"], ["pendente", "Não pagou"], ["atraso", "Atrasadas"]] as const;
type Filtro = (typeof FILTROS)[number][0];

export function Admin() {
  const router = useRouter();
  const [dias, setDias] = useState(30);
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState<{ msg: string; status?: number } | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [aba, setAba] = useState<"casas" | "leads">("casas");

  const carregar = useCallback(async () => {
    try {
      setErro(null);
      setD(await api<Dados>(`/api/admin?dias=${dias}`));
    } catch (e) {
      setErro({ msg: (e as Error).message, status: (e as { status?: number }).status });
    }
  }, [dias]);
  useEffect(() => { void Promise.resolve().then(carregar); }, [carregar]);
  useEffect(() => { if (erro?.status === 401) router.replace("/entrar?volta=/admin"); }, [erro, router]);

  async function sair() {
    if (supabaseLigado) await supabaseBrowser().auth.signOut();
    router.replace("/entrar");
  }

  const casas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (d?.casas ?? []).filter((c) => {
      if (filtro === "pagantes" && !(c.situacao.tipo === "ativa" || c.situacao.tipo === "vencendo")) return false;
      if (filtro === "pendente" && !semPagar(c.situacao)) return false;
      if (filtro === "atraso" && !(c.situacao.tipo === "atrasada" || (c.situacao.tipo === "bloqueada" && !c.situacao.nuncaPagou))) return false;
      return !q || [c.name, c.slug, c.pagador, ...c.donos].some((x) => x.toLowerCase().includes(q));
    });
  }, [d, busca, filtro]);
  const pag = usePagination(casas, 10);

  if (erro && erro.status !== 401) return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 bg-jabuticaba p-8 text-center text-white">
      <Logo className="text-5xl" /><p className="text-lg">{erro.msg}</p>
      <Link href="/painel" className="rounded-[12px] bg-manga px-5 py-3 font-display font-bold text-jabuticaba">Ir pro painel</Link>
    </main>
  );
  if (!d) return <main className="flex flex-1 items-center justify-center bg-jabuticaba"><Carregando texto="Abrindo o admin…" /></main>;

  const t = d.totais;
  return (
    <main className="flex flex-1 flex-col bg-loucca">
      <header className="bg-jabuticaba text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-5 py-3.5">
          <Logo className="text-[1.9rem]" />
          <span className="font-display text-lg font-bold">Admin</span>
          <span className="text-white/70 max-sm:hidden">{d.email}</span>
          <div className="ml-auto flex items-center gap-1">
            {[1, 7, 30, 90, 365].map((n) => (
              <button key={n} onClick={() => setDias(n)} className={`rounded-[10px] px-3 py-2 font-semibold transition ${dias === n ? "bg-white text-jabuticaba" : "hover:bg-jabuticaba-2"}`}>
                {n === 1 ? "24h" : n === 365 ? "1 ano" : `${n} dias`}
              </button>
            ))}
            <button onClick={carregar} aria-label="Atualizar" className="rounded-[10px] p-2.5 hover:bg-jabuticaba-2"><RefreshCw className="size-4" /></button>
          </div>
          <div className="flex w-full items-center gap-1 sm:w-auto">
            <Link href="/painel" className="flex items-center gap-2 rounded-[12px] bg-manga px-3.5 py-2 font-semibold text-jabuticaba transition hover:brightness-105 active:scale-95">
              <ArrowLeft className="size-4" /> Voltar pro painel
            </Link>
            <button onClick={sair} className="flex items-center gap-2 rounded-[12px] px-3.5 py-2 font-semibold transition hover:bg-jabuticaba-2 active:scale-95">
              <LogOut className="size-4" /> Sair
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl flex-1 px-5 py-6">
        <nav aria-label="Seções do admin" className="mb-4 flex w-fit gap-1 rounded-[12px] bg-white p-1">
          {([["casas", "Casas"], ["leads", "Leads"]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setAba(k)} aria-current={aba === k ? "page" : undefined} className={`rounded-[9px] px-5 py-2 font-display font-bold transition ${aba === k ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>{label}</button>
          ))}
        </nav>
        {aba === "leads" ? <Leads dias={dias} /> : <>
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Numero rotulo="Casas" valor={String(t.casas)} detalhe={`${t.pagantes} em dia · ${t.pendentes} sem pagar · ${t.atrasadas} atrasadas`} destaque />
          <Numero rotulo="Mensalidades por mês" valor={brl(t.mrrCents)} detalhe={`Recebido no total: ${brl(t.recebidoCents)}`} />
          <Numero rotulo={`Contas abertas · ${d.dias === 1 ? "24h" : `${d.dias} dias`}`} valor={String(t.contas)} detalhe={`${t.pedidos} pedidos`} />
          <Numero rotulo={`Vendido pelas casas · ${d.dias === 1 ? "24h" : `${d.dias} dias`}`} valor={brl(t.faturadoCents)} detalhe="Sem contar cancelados" />
        </section>

        <section className="mt-6 flex flex-wrap items-center gap-3">
          <label className="flex min-w-[260px] flex-1 items-center gap-2 rounded-[12px] bg-white px-4 py-3">
            <Search className="size-4 text-tinta-2" />
            <input value={busca} onChange={(e) => { setBusca(e.target.value); pag.setPage(1); }} placeholder="Buscar casa, dono ou pagador" className="w-full bg-transparent outline-none" />
          </label>
          <div className="flex gap-1 rounded-[12px] bg-white p-1">
            {FILTROS.map(([k, label]) => (
              <button key={k} onClick={() => { setFiltro(k); pag.setPage(1); }} className={`rounded-[9px] px-3 py-2 font-semibold transition ${filtro === k ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>{label}</button>
            ))}
          </div>
        </section>

        <section className="mt-4 flex flex-col gap-3">
          {pag.items.map((c) => <LinhaCasa key={c.id} c={c} dias={d.dias} onMudou={carregar} />)}
          {casas.length === 0 && <p className="rounded-[16px] bg-white p-6 text-center text-tinta-2">Nenhuma casa com esse filtro.</p>}
        </section>
        <Pagination {...pag} />
        <p className="mt-6 text-sm text-tinta-2">Uma conta é contada a cada vez que uma mesa começa a pedir depois de 2 horas sem pedidos.</p>
        </>}
      </div>
    </main>
  );
}

function Numero({ rotulo, valor, detalhe, destaque = false }: { rotulo: string; valor: string; detalhe: string; destaque?: boolean }) {
  return (
    <div className={`rounded-[18px] p-4 ${destaque ? "bg-jabuticaba text-white" : "bg-white"}`}>
      <div className={`text-sm ${destaque ? "text-white/75" : "text-tinta-2"}`}>{rotulo}</div>
      <div className="preco mt-1 font-display text-3xl font-extrabold">{valor}</div>
      <div className={`mt-1 text-sm ${destaque ? "text-white/75" : "text-tinta-2"}`}>{detalhe}</div>
    </div>
  );
}

function LinhaCasa({ c, dias, onMudou }: { c: CasaStats; dias: number; onMudou: () => void }) {
  const [aberta, setAberta] = useState(false);
  const [mudando, setMudando] = useState(false);
  const popup = usePopup();
  const mesas = usePagination(c.mesas, 10);
  const s = SITUACAO[c.situacao.tipo];
  const ate = "ate" in c.situacao ? c.situacao.ate : null;

  async function pagarTeste() {
    if (!(await popup.confirmar(`Testar pagamento de R$ 1 em ${c.name}?`, { texto: "Abre o checkout da InfinitePay com R$ 1,00. Pagando, a casa ganha 1 mês e você volta pro painel dela.", ok: "Abrir checkout" }))) return;
    setMudando(true);
    try { const { url } = await api<{ url: string }>("/api/admin", { action: "linkTeste", slug: c.slug }); window.location.href = url; }
    catch (e) { void popup.avisar("Não deu pra abrir a cobrança", (e as Error).message); setMudando(false); }
  }

  async function excluir(email: string) {
    const ok = await popup.confirmar(`Excluir a conta ${email} de vez?`, {
      texto: "Apaga o login e as casas em que ela é a única dona, com mesas, cardápio, fotos, pedidos e pagamentos. Não tem como desfazer.",
      ok: "Excluir de vez", perigo: true, digitar: email,
    });
    if (!ok) return;
    setMudando(true);
    try {
      const r = await api<{ casasApagadas: string[]; casasMantidas: string[] }>("/api/admin", { action: "excluirConta", email, confirmacao: email });
      await popup.avisar("Conta excluída", [
        r.casasApagadas.length ? `Casas apagadas: ${r.casasApagadas.join(", ")}.` : "Nenhuma casa foi apagada.",
        r.casasMantidas.length ? `Ficaram (têm outro dono): ${r.casasMantidas.join(", ")}.` : "",
      ].join(" ").trim());
      onMudou();
    } catch (e) { void popup.avisar("Não deu pra excluir", (e as Error).message); }
    finally { setMudando(false); }
  }

  async function semCupom() {
    if (!(await popup.confirmar(`Tirar o cupom de ${c.name}?`, { texto: `As próximas cobranças saem com o preço cheio (${brl(c.mensalCents)} por mês).`, ok: "Tirar cupom", perigo: true }))) return;
    setMudando(true);
    try { await api("/api/admin", { action: "tirarCupom", restaurantId: c.id }); onMudou(); }
    catch (e) { void popup.avisar("Não deu certo", (e as Error).message); }
    finally { setMudando(false); }
  }

  async function liberar(meses: number) {
    const ok = meses === 0
      ? await popup.confirmar(`Tirar a liberação de ${c.name}?`, { texto: "A casa volta pra \"não pagou\". Se os dias grátis já acabaram, o painel e os pedidos dela travam na hora.", ok: "Tirar liberação", perigo: true })
      : await popup.confirmar(`Liberar ${meses === 1 ? "1 mês" : "12 meses"} grátis pra ${c.name}?`, { texto: "A casa fica paga sem cobrança nenhuma.", ok: "Liberar" });
    if (!ok) return;
    setMudando(true);
    try { await api("/api/admin", { action: "liberar", restaurantId: c.id, meses }); onMudou(); }
    catch (e) { void popup.avisar("Não deu certo", (e as Error).message); }
    finally { setMudando(false); }
  }

  return (
    <article className="rounded-[18px] bg-white">
      {popup.elemento}
      <button onClick={() => setAberta((v) => !v)} className="flex w-full flex-wrap items-center gap-x-5 gap-y-2 p-4 text-left">
        <div className="min-w-[200px] flex-1">
          <div className="flex items-center gap-2 font-display text-xl font-bold">
            {c.name}{c.isDemo && <span className="rounded-[6px] bg-loucca-2 px-2 text-sm">exemplo</span>}
            {c.suspeita ? <span className="rounded-[6px] bg-goiabada px-2 text-sm text-white">cupom suspeito</span>
              : c.cupomAte && <span className="rounded-[6px] bg-manga/40 px-2 text-sm">cupom</span>}
          </div>
          <div className="text-sm text-tinta-2">{c.donos.join(", ") || "sem dono"} · desde {data(c.createdAt)}</div>
        </div>
        {!c.isDemo && <span className={`rounded-[8px] px-2.5 py-1 text-sm font-bold ${s.cor}`}>{s.txt}{ate ? ` · ${data(ate)}` : ""}</span>}
        <span className="text-sm">{c.plano} · {c.billing}</span>
        <Mini rotulo="contas" valor={c.contas} />
        <Mini rotulo="pedidos" valor={c.pedidos} />
        <span className="preco w-28 text-right font-bold">{brl(c.faturadoCents)}</span>
        <ChevronDown className={`size-5 transition ${aberta ? "rotate-180" : ""}`} />
      </button>

      {aberta && (
        <div className="border-t-2 border-loucca px-4 pb-5 pt-4">
          <div className="flex flex-wrap gap-2">
            <a href={`/painel/${c.slug}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-[10px] bg-jabuticaba px-3.5 py-2 font-semibold text-white">Abrir o painel <ExternalLink className="size-4" /></a>
            {!c.isDemo && <>
              <button disabled={mudando} onClick={pagarTeste} className="rounded-[10px] bg-goiabada px-3.5 py-2 font-semibold text-white disabled:opacity-50">Testar pagamento de R$ 1</button>
              <button disabled={mudando} onClick={() => liberar(1)} className="rounded-[10px] bg-manga px-3.5 py-2 font-semibold text-jabuticaba disabled:opacity-50">Liberar 1 mês grátis</button>
              <button disabled={mudando} onClick={() => liberar(12)} className="rounded-[10px] bg-loucca-2 px-3.5 py-2 font-semibold disabled:opacity-50">Liberar 12 meses</button>
              {c.cupomAte && <button disabled={mudando} onClick={semCupom} className="rounded-[10px] px-3.5 py-2 font-semibold text-goiabada underline disabled:opacity-50">Tirar cupom</button>}
              {!semPagar(c.situacao) && <button disabled={mudando} onClick={() => liberar(0)} className="rounded-[10px] px-3.5 py-2 font-semibold text-goiabada underline disabled:opacity-50">Tirar liberação</button>}
            </>}
          </div>
          {c.suspeita && <p className="mt-3 rounded-[10px] bg-goiabada/10 px-3 py-2 text-sm font-semibold text-goiabada">{c.suspeita}. Confira se é a mesma casa e, se for, use “Tirar cupom”.</p>}
          {c.cupomAte && <p className="mt-3 text-sm text-tinta-2">Desconto de {brl(c.cupomDescontoCents)} por mês até {data(c.cupomAte)}.</p>}
          {!c.isDemo && c.donos.some((d) => d.includes("@")) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {c.donos.filter((d) => d.includes("@")).map((d) => (
                <button key={d} disabled={mudando} onClick={() => excluir(d)}
                  className="rounded-[10px] border-2 border-goiabada/30 px-3 py-1.5 text-sm font-semibold text-goiabada hover:bg-goiabada hover:text-white disabled:opacity-50">
                  Excluir conta {d}
                </button>
              ))}
            </div>
          )}
          <p className="mt-3 text-sm text-tinta-2">
            Pagador: {c.pagador || "—"}{c.telefone ? ` · ${c.telefone}` : ""} · mensalidade {brl(c.mensalCents)} · recebido {brl(c.recebidoCents)}
            {c.cancelados > 0 && ` · ${c.cancelados} pedidos cancelados`} · último pedido {quando(c.ultimoPedido)}
          </p>

          <h3 className="mt-5 font-display text-lg font-bold">Mesas e tablets · {dias === 1 ? "24h" : `${dias} dias`}</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead className="text-sm text-tinta-2"><tr><th className="py-1.5">Mesa</th><th>Contas</th><th>Pedidos</th><th>Vendido</th><th>Último pedido</th><th></th></tr></thead>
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

          {c.pagamentos.length > 0 && <>
            <h3 className="mt-5 font-display text-lg font-bold">Cobranças</h3>
            <ul className="mt-2">
              {c.pagamentos.slice(0, 12).map((p, i) => (
                <li key={i} className="flex justify-between border-t border-loucca py-2 text-sm">
                  <span>{data(p.createdAt)} · {p.status === "paga" ? `paga em ${data(p.paidAt)} (${p.captureMethod === "pix" ? "Pix" : p.captureMethod === "credit_card" ? "cartão" : "—"})` : "link aberto, não pago"}</span>
                  <span className="preco font-bold">{brl(p.paidAmountCents ?? p.amountCents)}</span>
                </li>
              ))}
            </ul>
          </>}
        </div>
      )}
    </article>
  );
}

const Mini = ({ rotulo, valor }: { rotulo: string; valor: number }) => (
  <span className="w-20 text-center"><b className="preco block text-lg leading-tight">{valor}</b><span className="text-xs text-tinta-2">{rotulo}</span></span>
);
