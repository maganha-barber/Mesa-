import Link from "next/link";
import { Logo } from "@/components/Marca";
import { VERSAO_TERMOS, VIGENCIA } from "@/lib/legal";

/** Casca dos documentos legais: resumo simples em cima, sumário fixo ao lado, texto completo. */
export function PaginaLegal({ titulo, outro, resumo, secoes, children }: {
  titulo: string;
  outro: { href: string; nome: string };
  resumo: string[];
  secoes: [string, string][];
  children: React.ReactNode;
}) {
  return (
    <main className="flex-1 overflow-x-clip bg-loucca text-jabuticaba">
      <header className="bg-jabuticaba px-5 py-5 text-white md:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link href="/" aria-label="Voltar ao início"><Logo className="text-3xl" /></Link>
          <nav className="flex gap-5 text-base font-semibold">
            <Link href={outro.href} className="hover:text-manga">{outro.nome}</Link>
            <Link href="/entrar" className="hover:text-manga">Entrar</Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 pb-24 pt-12 md:px-8">
        <h1 className="font-display text-[clamp(2.6rem,6vw,4.4rem)] font-extrabold leading-[1] tracking-[-0.04em]">{titulo}</h1>
        <p className="mt-4 text-base text-tinta-2">Vigente desde {VIGENCIA} · versão {VERSAO_TERMOS}</p>

        <section aria-labelledby="resumo" className="mt-10 rounded-[24px] bg-manga p-6 md:p-8">
          <h2 id="resumo" className="font-display text-2xl font-extrabold tracking-[-0.02em]">O principal, em poucas linhas</h2>
          <ul className="mt-4 grid gap-x-8 gap-y-3 text-lg md:grid-cols-2">
            {resumo.map((r) => <li key={r} className="flex gap-3"><span aria-hidden className="mt-2.5 size-2 shrink-0 rounded-full bg-jabuticaba" />{r}</li>)}
          </ul>
          <p className="mt-5 text-base">O resumo ajuda a ler, mas o que vale é o texto completo abaixo.</p>
        </section>

        <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[260px_minmax(0,1fr)]">
          <nav aria-label="Sumário" className="lg:sticky lg:top-8 lg:self-start">
            <p className="font-display text-lg font-bold">Sumário</p>
            <ol className="mt-3 space-y-1.5 text-base">
              {secoes.map(([id, nome], i) => (
                <li key={id}><a href={`#${id}`} className="text-tinta-2 underline-offset-4 hover:text-jabuticaba hover:underline">{i + 1}. {nome}</a></li>
              ))}
            </ol>
          </nav>
          <article className="legal min-w-0 max-w-[72ch] text-[1.0625rem] leading-[1.65]">{children}</article>
        </div>
      </div>
    </main>
  );
}

/** Uma seção numerada (a numeração ajuda a citar a cláusula). */
export function S({ id, n, titulo, children }: { id: string; n: number; titulo: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-8 pb-10">
      <h2 className="font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em]">{n}. {titulo}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function L({ itens }: { itens: React.ReactNode[] }) {
  return (
    <ul className="space-y-2.5 pl-1">
      {itens.map((t, i) => <li key={i} className="flex gap-3"><span aria-hidden className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-goiabada" /><span>{t}</span></li>)}
    </ul>
  );
}

/**
 * Tabela de duas ou três colunas (dados x finalidade x base legal).
 * No celular vira uma ficha por linha (nada rola pro lado); do tablet pra cima, tabela normal.
 */
export function T({ cab, linhas }: { cab: string[]; linhas: React.ReactNode[][] }) {
  return (
    <>
      <div className="space-y-2 sm:hidden">
        {linhas.map((l, i) => (
          <dl key={i} className="rounded-[14px] bg-white p-4 text-base">
            {l.map((c, k) => (
              <div key={k} className={k ? "mt-2.5" : ""}>
                <dt className="font-display text-sm font-bold text-tinta-2">{cab[k]}</dt>
                <dd className={k ? "" : "font-display text-lg font-bold leading-tight"}>{c}</dd>
              </div>
            ))}
          </dl>
        ))}
      </div>
      <div className="hidden overflow-hidden rounded-[16px] bg-white sm:block">
        <table className="w-full text-left text-base">
          <thead className="bg-loucca-2"><tr>{cab.map((c) => <th key={c} className="px-4 py-3 font-display font-bold">{c}</th>)}</tr></thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={i} className="align-top odd:bg-white even:bg-loucca/60">{l.map((c, k) => <td key={k} className="px-4 py-3">{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Campo da empresa ainda não preenchido em lib/legal.ts: aparece marcado pra não passar batido. */
export function V({ valor, falta }: { valor: string | null; falta: string }) {
  return valor ? <>{valor}</> : <mark className="rounded-[6px] bg-[#fff3d6] px-1.5 font-semibold text-manga-escura">[{falta} a preencher]</mark>;
}
