"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Cookie, CreditCard, LayoutDashboard, LogOut, RefreshCw, Store, UserPlus, Users, Wallet } from "lucide-react";
import { Carregando } from "@/components/Carregando";
import { Logo } from "@/components/Marca";
import { api } from "@/lib/client";
import { supabaseBrowser, supabaseLigado } from "@/lib/supabaseBrowser";
import { Assinaturas } from "./Assinaturas";
import { Casas } from "./Casas";
import { Contas } from "./Contas";
import { CookiesAba } from "./CookiesAba";
import { Financas } from "./Financas";
import { Geral } from "./Geral";
import { Leads } from "./Leads";
import { grupoDa, type DadosAdmin, type DadosLeads } from "./partes";

const ABAS = [
  { k: "geral", nome: "Visão geral", texto: "Como está o Mesaí e o que pede atenção.", Icone: LayoutDashboard, periodo: true },
  { k: "casas", nome: "Casas", texto: "Quem está usando, quanto pede e quanto vende.", Icone: Store, periodo: true },
  { k: "assinaturas", nome: "Assinaturas", texto: "Quem paga, quem está em teste e quem atrasou.", Icone: CreditCard, periodo: false },
  { k: "financas", nome: "Finanças", texto: "O que entrou e o que vai entrar pro Mesaí.", Icone: Wallet, periodo: true },
  { k: "leads", nome: "Leads", texto: "Quem deixou o contato no site.", Icone: UserPlus, periodo: true },
  { k: "cookies", nome: "Cookies", texto: "Quem aceitou e como as pessoas usam o site.", Icone: Cookie, periodo: true },
  { k: "contas", nome: "Contas", texto: "Os logins de quem criou conta.", Icone: Users, periodo: false },
] as const;
type Aba = (typeof ABAS)[number]["k"];

// a seção fica no endereço (#financas): recarregar e voltar funcionam
const ouvirHash = (f: () => void) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); };

export function Admin() {
  const router = useRouter();
  const hash = useSyncExternalStore(ouvirHash, () => window.location.hash.slice(1), () => "");
  const aba = ABAS.find((a) => a.k === hash) ?? ABAS[0];
  const [dias, setDias] = useState(30);
  const [d, setD] = useState<DadosAdmin | null>(null);
  const [l, setL] = useState<DadosLeads | null>(null);
  const [erroLeads, setErroLeads] = useState<string | null>(null);
  const [erro, setErro] = useState<{ msg: string; status?: number } | null>(null);
  const [lendo, setLendo] = useState(false);

  const carregarLeads = useCallback(async () => {
    try { setL(await api<DadosLeads>(`/api/admin/leads?dias=${dias}`)); setErroLeads(null); }
    catch (e) { setErroLeads((e as Error).message); }
  }, [dias]);
  const carregar = useCallback(async () => {
    setLendo(true);
    const casas = api<DadosAdmin>(`/api/admin?dias=${dias}`).then((r) => { setD(r); setErro(null); })
      .catch((e) => setErro({ msg: (e as Error).message, status: (e as { status?: number }).status }));
    await Promise.all([casas, carregarLeads()]);
    setLendo(false);
  }, [dias, carregarLeads]);
  useEffect(() => { void Promise.resolve().then(carregar); }, [carregar]);
  useEffect(() => { if (erro?.status === 401) router.replace("/entrar?volta=/admin"); }, [erro, router]);
  const pronto = !!d;
  useEffect(() => {
    window.scrollTo(0, 0);
    // no celular o menu rola pro lado: deixa a seção aberta à vista
    const item = document.querySelector<HTMLElement>('nav a[aria-current="page"]');
    item?.parentElement?.scrollTo({ left: item.offsetLeft - 60 });
  }, [aba.k, pronto]);

  async function sair() {
    if (supabaseLigado) await supabaseBrowser().auth.signOut();
    router.replace("/entrar");
  }

  if (erro && !d && erro.status !== 401) return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 bg-jabuticaba p-8 text-center text-white">
      <Logo className="text-5xl" /><p className="text-lg">{erro.msg}</p>
      <Link href="/painel" className="rounded-[12px] bg-manga px-5 py-3 font-display font-bold text-jabuticaba">Ir pro painel</Link>
    </main>
  );
  if (!d) return <main className="flex flex-1 items-center justify-center bg-jabuticaba"><Carregando texto="Abrindo o admin…" /></main>;

  const pendencias: Partial<Record<Aba, number>> = {
    leads: l?.leads.filter((x) => x.status === "novo").length ?? 0,
    assinaturas: d.casas.filter((c) => !c.isDemo && ["atrasada", "travada"].includes(grupoDa(c))).length,
  };
  const acao = "flex items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 font-semibold text-white/85 transition hover:bg-jabuticaba-2 hover:text-white";
  return (
    <div className="flex min-h-svh flex-1 flex-col bg-loucca lg:flex-row">
      <aside className="flex flex-col bg-jabuticaba text-white max-lg:sticky max-lg:top-0 max-lg:z-30 lg:sticky lg:top-0 lg:h-svh lg:w-60 lg:shrink-0 lg:overflow-y-auto">
        <div className="flex items-center gap-3 px-5 pt-3.5 lg:pb-4 lg:pt-6">
          <Logo className="text-[1.9rem]" /><span className="font-display text-lg font-bold">Admin</span>
          <span className="ml-auto flex lg:hidden">
            <Link href="/painel" aria-label="Voltar pro painel" className="rounded-[10px] p-2.5"><ArrowLeft className="size-5" /></Link>
            <button onClick={sair} aria-label="Sair" className="rounded-[10px] p-2.5"><LogOut className="size-5" /></button>
          </span>
        </div>
        <nav aria-label="Seções do admin" className="no-scrollbar flex gap-1 overflow-x-auto px-3 py-2.5 lg:flex-col lg:overflow-visible">
          {ABAS.map(({ k, nome, Icone }) => (
            <a key={k} href={`#${k}`} aria-current={aba.k === k ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 font-semibold transition ${aba.k === k ? "bg-white text-jabuticaba" : "text-white/85 hover:bg-jabuticaba-2 hover:text-white"}`}>
              <Icone className="size-[1.1rem]" /> {nome}
              {!!pendencias[k] && <span className="preco ml-auto min-w-6 rounded-[7px] bg-manga px-1.5 text-center text-sm font-bold text-jabuticaba">{pendencias[k]}</span>}
            </a>
          ))}
        </nav>
        <div className="mt-auto space-y-1 px-3 pb-5 max-lg:hidden">
          <p className="truncate px-3.5 pb-2 text-sm text-white/60" title={d.email}>{d.email}</p>
          <Link href="/painel" className={acao}><ArrowLeft className="size-[1.1rem]" /> Voltar pro painel</Link>
          <button onClick={sair} className={`${acao} w-full`}><LogOut className="size-[1.1rem]" /> Sair</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        <div className="mx-auto max-w-6xl">
          <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div><h1 className="font-display text-3xl font-extrabold tracking-[-0.02em]">{aba.nome}</h1><p className="text-tinta-2">{aba.texto}</p></div>
            <div className="flex max-w-full items-center gap-2">
              {aba.periodo && (
                <div role="group" aria-label="Período" className="flex gap-0.5 overflow-x-auto rounded-[12px] bg-white p-1">
                  {[1, 7, 30, 90, 365].map((n) => (
                    <button key={n} onClick={() => setDias(n)} aria-pressed={dias === n} className={`shrink-0 whitespace-nowrap rounded-[9px] px-2.5 py-1.5 font-semibold transition sm:px-3 ${dias === n ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>
                      {n === 1 ? "24h" : n === 365 ? "1 ano" : `${n}d`}
                    </button>
                  ))}
                </div>
              )}
              <button onClick={carregar} disabled={lendo} aria-label="Atualizar" className="rounded-[12px] bg-white p-3 hover:bg-loucca-2"><RefreshCw className={`size-4 ${lendo ? "animate-spin" : ""}`} /></button>
            </div>
          </header>
          {erro && <p role="alert" className="mb-3 rounded-[12px] bg-goiabada px-4 py-3 text-white">Não deu pra atualizar: {erro.msg}</p>}
          {aba.k === "geral" && <Geral d={d} l={l} />}
          {aba.k === "casas" && <Casas d={d} />}
          {aba.k === "assinaturas" && <Assinaturas d={d} onMudou={carregar} />}
          {aba.k === "financas" && <Financas d={d} />}
          {aba.k === "leads" && <Leads d={l} erro={erroLeads} carregar={carregarLeads} />}
          {aba.k === "cookies" && <CookiesAba l={l} dias={dias} />}
          {aba.k === "contas" && <Contas d={d} onMudou={carregar} />}
        </div>
      </main>
    </div>
  );
}
