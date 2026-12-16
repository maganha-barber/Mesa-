import Link from "next/link";
import { Acento } from "@/components/Marca";

const ease = "duration-500 ease-[cubic-bezier(.7,0,.2,1)]";

const CORES = {
  // fundo escuro, quadrado manga que cresce e enche o botão
  escuro: { fundo: "bg-jabuticaba text-white ring-1 ring-white/15", quadrado: "bg-manga", icone: "text-jabuticaba", depois: "text-jabuticaba" },
  // fundo manga, quadrado jabuticaba que cresce
  manga: { fundo: "bg-manga text-jabuticaba", quadrado: "bg-jabuticaba", icone: "text-manga", depois: "text-white" },
  // fundo branco, quadrado goiabada
  claro: { fundo: "bg-white text-jabuticaba", quadrado: "bg-goiabada", icone: "text-manga", depois: "text-white" },
} as const;

/**
 * Botão da BB Agency nas cores do Mesaí: um quadrado com o acento; no hover o quadrado cresce até encher,
 * o acento sai por um lado e entra pelo outro, e o texto rola pra cima já na outra cor.
 */
export function Botao({ href, children, cor = "manga", tamanho = "md", className = "" }: {
  href: string;
  children: string;
  cor?: keyof typeof CORES;
  tamanho?: "sm" | "md";
  className?: string;
}) {
  const c = CORES[cor];
  const s = tamanho === "sm"
    ? { btn: "h-11 gap-3 pr-5 text-[15px]", pad: "5px", box: "w-8", icon: "w-5", line: "h-5 leading-5" }
    : { btn: "h-14 gap-4 pr-7 text-lg", pad: "6px", box: "w-11", icon: "w-6", line: "h-6 leading-6" };
  const externo = href.startsWith("#");
  const Tag = externo ? "a" : Link;
  return (
    <Tag href={href} style={{ ["--pad" as string]: s.pad }}
      className={`group relative inline-flex items-center overflow-hidden rounded-[12px] pl-[var(--pad)] font-display font-bold transition-transform active:scale-[0.97] ${c.fundo} ${s.btn} ${className}`}>
      <span aria-hidden className={`absolute inset-y-[var(--pad)] left-[var(--pad)] rounded-[8px] transition-[width] ${ease} ${c.quadrado} ${s.box} group-hover:w-[calc(100%-2*var(--pad))] group-focus-visible:w-[calc(100%-2*var(--pad))]`} />
      <span aria-hidden className={`relative grid aspect-square shrink-0 place-items-center overflow-hidden ${s.box}`}>
        <Acento className={`${s.icon} ${c.icone} transition-transform ${ease} group-hover:translate-x-[220%]`} />
        <Acento className={`absolute ${s.icon} ${c.icone} -translate-x-[220%] transition-transform ${ease} group-hover:translate-x-0`} />
      </span>
      <span className={`relative block overflow-hidden whitespace-nowrap ${s.line}`}>
        <span className={`block transition-transform ${ease} group-hover:-translate-y-full`}>{children}</span>
        <span aria-hidden className={`absolute inset-x-0 top-0 block translate-y-full transition-transform ${ease} group-hover:translate-y-0 ${c.depois}`}>{children}</span>
      </span>
    </Tag>
  );
}
