"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Acento, Logo } from "@/components/Marca";
import { Grao, Manchas } from "@/components/landing/Decor";
import { CampoCupom, EscolhaPeriodo, EscolhaPlano } from "@/components/Planos";
import { CHAVE_CUPOM, CHAVE_PLANO, conferirCupom, lerPlanoSalvo, PLANOS, type Periodo, type PlanoId } from "@/lib/planos";
import { api } from "@/lib/client";
import { supabaseBrowser, supabaseLigado } from "@/lib/supabaseBrowser";
import type { MyRestaurant } from "@/lib/types";

type Casas = { local: boolean; restaurants: MyRestaurant[] };

export default function MinhasCasas() {
  const router = useRouter();
  const [casas, setCasas] = useState<Casas | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [mesas, setMesas] = useState(10);
  const [escolha, setEscolha] = useState<{ plano: PlanoId; periodo: Periodo }>(() =>
    typeof window === "undefined" ? { plano: "mesa", periodo: "mensal" } : lerPlanoSalvo());
  const limite = PLANOS[escolha.plano].limiteMesas;
  const [cupom, setCupomEstado] = useState(() => (typeof window === "undefined" ? "" : localStorage.getItem(CHAVE_CUPOM) ?? ""));
  function setCupom(c: string) {
    setCupomEstado(c);
    if (c) localStorage.setItem(CHAVE_CUPOM, c); else localStorage.removeItem(CHAVE_CUPOM);
  }
  const cupomOk = cupom ? conferirCupom(cupom, escolha.periodo) : null;
  function escolher(novo: { plano: PlanoId; periodo: Periodo }) {
    setEscolha(novo);
    localStorage.setItem(CHAVE_PLANO, JSON.stringify(novo));
    if (mesas > PLANOS[novo.plano].limiteMesas) setMesas(PLANOS[novo.plano].limiteMesas);
  }
  const [criando, setCriando] = useState(false);
  const trava = useRef(false);

  useEffect(() => {
    api<Casas>("/api/casas")
      .then((c) => {
        // Uma casa só: vai direto pro painel dela (menos quando veio do botão "Minhas casas").
        const querLista = new URLSearchParams(window.location.search).has("lista");
        if (c.restaurants.length === 1 && !querLista) router.replace(`/painel/${c.restaurants[0].slug}`);
        else setCasas(c);
      })
      .catch((e) => {
        if (e.status === 401) router.replace("/entrar?volta=/painel");
        else setErro(e.message);
      });
  }, [router]);

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    trava.current = true;
    setCriando(true);
    setErro(null);
    try {
      const { slug } = await api<{ slug: string }>("/api/casas", { name: nome, tables: mesas, plan: escolha.plano, billing: escolha.periodo, cupom: cupomOk?.ok ? cupom : "" });
      localStorage.removeItem(CHAVE_CUPOM);
      router.replace(`/painel/${slug}`);
    } catch (err) {
      setErro((err as Error).message);
      trava.current = false;
      setCriando(false);
    }
  }

  async function sair() {
    if (supabaseLigado) await supabaseBrowser().auth.signOut();
    router.replace("/entrar");
  }

  const qtd = Math.min(limite, Math.max(1, Number.isFinite(mesas) ? mesas : 1));
  const amostra = Math.min(qtd, 11);

  return (
    <main className="relative isolate flex flex-1 flex-col overflow-hidden bg-jabuticaba text-white">
      <Manchas variante="direita" />
      <Grao suave />
      <header className="relative z-[2] mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6 md:px-8">
        <Link href="/" aria-label="Início"><Logo className="text-3xl md:text-4xl" /></Link>
        {casas && !casas.local && <button onClick={sair} className="link-linha font-display text-base font-bold hover:text-manga">Sair</button>}
      </header>

      <div className="relative z-[2] mx-auto my-auto w-full max-w-6xl px-5 py-10 md:px-8 md:py-16">
        {!casas && !erro && <p className="text-lg">Abrindo…</p>}
        {erro && !casas && <p role="alert" className="max-w-xl rounded-[12px] bg-goiabada px-4 py-3 text-lg font-semibold">{erro}</p>}

        {casas && casas.restaurants.length > 0 && (
          <section className="max-w-xl">
            <h1 className="font-display text-[clamp(2.2rem,5vw,3.4rem)] font-extrabold leading-[1] tracking-[-0.035em]">{casas.restaurants.length > 1 ? "Qual casa?" : "Sua casa"}</h1>
            <ul className="mt-6 space-y-2">
              {casas.restaurants.map((r) => (
                <li key={r.slug}>
                  <Link href={`/painel/${r.slug}`} className="flex items-center gap-3 rounded-[16px] bg-jabuticaba-2 px-5 py-4 font-display text-xl font-bold transition hover:bg-jabuticaba-3 active:scale-[0.99]">
                    <Acento className="w-6 text-manga" /> {r.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {casas && (
          <div className={`grid items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16 ${casas.restaurants.length > 0 ? "mt-16" : ""}`}>
            <form onSubmit={criar} className="rounded-[24px] bg-white p-6 text-jabuticaba sm:p-8">
              <h1 className="font-display text-[clamp(2.1rem,4.6vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.035em]">
                {casas.restaurants.length ? "Cadastrar outra casa" : "Vamos montar a sua casa"}
              </h1>
              <p className="mt-3 text-lg text-tinta-2">Com o nome e o número de mesas a gente já gera o QR de cada uma. O cardápio você monta depois.</p>

              <label htmlFor="nome-casa" className="mt-8 block font-display text-lg font-bold">Nome do restaurante</label>
              <input id="nome-casa" required minLength={2} maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Bar do Zé"
                className="mt-2 w-full rounded-[12px] border-2 border-loucca-3 bg-loucca px-4 py-3.5 text-lg outline-none placeholder:text-tinta-2/70 focus:border-jabuticaba" />

              <span id="qtd-mesas" className="mt-6 block font-display text-lg font-bold">Quantas mesas?</span>
              <div className="mt-2 flex flex-wrap items-center gap-3" role="group" aria-labelledby="qtd-mesas">
                <div className="flex items-center rounded-[12px] border-2 border-loucca-3 bg-loucca">
                  <button type="button" aria-label="Menos uma mesa" onClick={() => setMesas(Math.max(1, qtd - 1))}
                    className="grid size-12 place-items-center rounded-[10px] transition hover:bg-loucca-2 active:scale-90"><Minus className="size-5" strokeWidth={3} /></button>
                  <input type="number" inputMode="numeric" required min={1} max={limite} value={mesas} aria-label="Número de mesas"
                    onChange={(e) => setMesas(Number(e.target.value))}
                    className="preco w-16 bg-transparent text-center text-2xl font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                  <button type="button" aria-label="Mais uma mesa" onClick={() => setMesas(Math.min(limite, qtd + 1))} disabled={qtd >= limite}
                    className="grid size-12 place-items-center rounded-[10px] transition hover:bg-loucca-2 active:scale-90 disabled:opacity-30"><Plus className="size-5" strokeWidth={3} /></button>
                </div>
                <div className="flex gap-1.5">
                  {[6, 10, 15, 25].filter((n) => n <= limite).map((n) => (
                    <button key={n} type="button" onClick={() => setMesas(n)}
                      className={`preco rounded-[10px] px-3.5 py-2.5 text-lg font-bold transition active:scale-95 ${qtd === n ? "bg-jabuticaba text-white" : "bg-loucca-2 hover:bg-loucca-3"}`}>{n}</button>
                  ))}
                </div>
              </div>

              {escolha.plano === "mesa" && <p className="mt-2 text-sm text-tinta-2">O plano Mesa vai até 15 mesas. Pra mais, escolha o Salão.</p>}

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
                <span className="font-display text-lg font-bold">Plano</span>
                <EscolhaPeriodo periodo={escolha.periodo} onChange={(periodo) => escolher({ ...escolha, periodo })} />
              </div>
              <div className="mt-3">
                <EscolhaPlano plano={escolha.plano} periodo={escolha.periodo} cupom={cupomOk?.ok ? cupomOk.cupom : null} onChange={(plano) => escolher({ ...escolha, plano })} />
              </div>
              <div className="mt-4">
                <CampoCupom codigo={cupom} periodo={escolha.periodo} onChange={setCupom} />
              </div>

              {erro && <p role="alert" className="mt-5 rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold text-white">{erro}</p>}
              <button disabled={criando}
                className="mt-8 flex w-full items-center justify-center gap-2.5 rounded-[12px] bg-manga px-6 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:opacity-60">
                <Acento className="w-5 text-jabuticaba" /> {criando ? "Montando…" : "Criar e abrir o painel"}
              </button>
            </form>

            {/* Prévia: as plaquinhas que vão sair */}
            <div aria-hidden className="hidden lg:block">
              <p className="font-display text-3xl font-extrabold leading-[1.05] tracking-[-0.03em]">
                {qtd} {qtd === 1 ? "plaquinha" : "plaquinhas"} com QR,<br />prontas pra imprimir.
              </p>
              <div className="mt-6 grid grid-cols-4 gap-3">
                {Array.from({ length: amostra }, (_, i) => (
                  <div key={i} className={`flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-[14px] bg-white p-3 text-jabuticaba transition ${i % 2 ? "rotate-[2deg]" : "-rotate-[2deg]"}`}>
                    <div className="grid size-12 grid-cols-3 gap-0.5">
                      {[1, 0, 1, 0, 1, 1, 1, 1, 0].map((b, k) => <span key={k} className={b ? "bg-jabuticaba" : ""} />)}
                    </div>
                    <span className="font-display text-lg font-extrabold">Mesa {i + 1}</span>
                  </div>
                ))}
                {qtd > amostra && (
                  <div className="flex aspect-[3/4] items-center justify-center rounded-[14px] bg-manga font-display text-2xl font-extrabold text-jabuticaba">+{qtd - amostra}</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
