"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Acento, Logo } from "@/components/Marca";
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
  const [criando, setCriando] = useState(false);
  const trava = useRef(false);

  useEffect(() => {
    api<Casas>("/api/casas")
      .then((c) => {
        // Uma casa só: vai direto pro painel dela.
        if (c.restaurants.length === 1) router.replace(`/painel/${c.restaurants[0].slug}`);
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
      const { slug } = await api<{ slug: string }>("/api/casas", { name: nome, tables: mesas });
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

  return (
    <main className="flex flex-1 flex-col bg-jabuticaba px-6 py-8 text-white md:px-14">
      <div className="flex items-center justify-between">
        <Logo className="text-4xl" />
        {casas && !casas.local && <button onClick={sair} className="text-base font-semibold hover:text-manga">Sair</button>}
      </div>

      <div className="my-auto w-full max-w-xl py-12">
        {!casas && !erro && <p className="text-lg">Abrindo…</p>}
        {erro && !casas && <p role="alert" className="rounded-[12px] bg-goiabada px-4 py-3 text-lg font-semibold">{erro}</p>}

        {casas && casas.restaurants.length > 1 && (
          <>
            <h1 className="font-display text-[clamp(2.2rem,5vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.03em]">Qual casa?</h1>
            <ul className="mt-6 space-y-2">
              {casas.restaurants.map((r) => (
                <li key={r.slug}>
                  <Link href={`/painel/${r.slug}`} className="flex items-center gap-3 rounded-[16px] bg-jabuticaba-2 px-5 py-4 font-display text-xl font-bold transition hover:bg-jabuticaba-3">
                    <Acento className="w-6 text-manga" /> {r.name}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        {casas && casas.restaurants.length !== 1 && (
          <form onSubmit={criar} className={casas.restaurants.length > 1 ? "mt-12" : ""}>
            <h1 className="font-display text-[clamp(2.2rem,5vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.03em]">
              {casas.restaurants.length ? "Cadastrar outra casa" : "Vamos montar a sua casa"}
            </h1>
            <p className="mt-3 text-lg text-white/80">Com o nome e o número de mesas a gente já gera o QR de cada uma. O cardápio você monta depois.</p>
            <label className="mt-8 block text-base font-semibold">
              Nome do restaurante
              <input required minLength={2} maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Bar do Zé"
                className="mt-2 w-full rounded-[12px] border-2 border-transparent bg-white px-4 py-3.5 text-lg font-normal text-jabuticaba outline-none placeholder:text-tinta-2/70 focus:border-manga" />
            </label>
            <label className="mt-4 block text-base font-semibold">
              Quantas mesas?
              <input type="number" required min={1} max={200} value={mesas} onChange={(e) => setMesas(Number(e.target.value))}
                className="preco mt-2 w-40 rounded-[12px] border-2 border-transparent bg-white px-4 py-3.5 text-xl text-jabuticaba outline-none focus:border-manga" />
            </label>
            {erro && <p role="alert" className="mt-4 rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold">{erro}</p>}
            <button disabled={criando}
              className="mt-6 flex items-center gap-2.5 rounded-[12px] bg-manga px-6 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:opacity-60">
              <Acento className="w-5 text-jabuticaba" /> {criando ? "Montando…" : "Criar e abrir o painel"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
