import { AtSign, Send } from "lucide-react";
import { Acento } from "@/components/Marca";

export const INSTAGRAM = "https://www.instagram.com/mesai.br/";
const DIRECT = "https://ig.me/m/mesai.br"; // abre a conversa direto

/** Logo depois do preço: o teste grátis só existe com cupom, e o cupom sai no direct do Instagram. */
export function CupomInstagram() {
  return (
    <section id="cupom" className="relative isolate scroll-mt-16 overflow-hidden bg-manga py-20 text-jabuticaba md:py-28">
      <Acento className="absolute -right-24 -top-16 -z-10 w-[26rem] text-manga-hover md:-right-10 md:w-[44rem]" />
      <div className="mx-auto grid max-w-7xl gap-10 px-5 md:grid-cols-[1.5fr_1fr] md:items-end md:px-8">
        <div>
          <h2 data-entra className="max-w-3xl font-display text-[clamp(2.6rem,6vw,5.5rem)] font-extrabold leading-[0.95] tracking-[-0.03em]">Ganhe 15 dias grátis pelo Instagram</h2>
          <p data-entra className="mt-6 max-w-xl text-lg md:text-xl">Siga o <b>@mesai.br</b>, mande &ldquo;quero o cupom&rdquo; no direct e a gente responde com o código. É só colocar na hora de criar a conta.</p>
        </div>
        <div data-entra className="flex flex-col gap-3">
          <a href={DIRECT} target="_blank" rel="noopener" className="inline-flex items-center justify-center gap-2.5 rounded-[12px] bg-jabuticaba px-6 py-4 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-[0.98]">
            <Send aria-hidden className="size-5" /> Pedir meu cupom
          </a>
          <a href={INSTAGRAM} target="_blank" rel="noopener" className="inline-flex items-center justify-center gap-2.5 rounded-[12px] border-2 border-jabuticaba px-6 py-3.5 font-display text-lg font-bold transition hover:bg-jabuticaba hover:text-white active:scale-[0.98]">
            <AtSign aria-hidden className="size-5" /> Seguir e ver as novidades
          </a>
        </div>
      </div>
    </section>
  );
}
