import Link from "next/link";
import { Logo } from "@/components/Marca";
import creditos from "@/public/fotos/credits.json";

export const metadata = { title: "Créditos das fotos · Mesaí" };

/** As fotos de exemplo têm licença aberta, que pede o crédito do autor. Ficam aqui, fora da landing. */
export default function Creditos() {
  return (
    <main className="flex-1 bg-jabuticaba px-5 py-10 text-white md:px-8">
      <div className="mx-auto max-w-3xl">
        <Link href="/" aria-label="Início"><Logo className="text-3xl" /></Link>
        <h1 className="mt-12 font-display text-5xl font-extrabold tracking-[-0.04em]">Créditos das fotos</h1>
        <p className="mt-4 text-lg text-white/85">As fotos dos pratos do restaurante de exemplo têm licença aberta. Estes são os autores.</p>
        <ul className="mt-8 space-y-3">
          {creditos.map((c: { title: string; creator?: string | null; license?: string; page: string }) => (
            <li key={c.page} className="rounded-[14px] bg-jabuticaba-2 px-5 py-4">
              <a href={c.page} target="_blank" rel="noreferrer" className="font-display text-lg font-bold hover:text-manga">{c.title}</a>
              <div className="text-base text-white/75">{[c.creator, c.license].filter(Boolean).join(" · ")}</div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
