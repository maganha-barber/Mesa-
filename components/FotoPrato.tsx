import Image from "next/image";
import { Acento } from "@/components/Marca";

/**
 * Foto do prato. Sem foto, um quadro com a cor da marca e a inicial do prato,
 * em vez de uma foto ruim ou de um ícone genérico.
 */
const FUNDOS = [
  "bg-manga text-sobre-manga",
  "bg-goiabada text-white",
  "bg-jabuticaba-2 text-white",
] as const;

function fundoDe(nome: string) {
  let h = 0;
  for (const ch of nome) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FUNDOS[h % FUNDOS.length];
}

const TAM = {
  mini: { letra: "-mb-1 px-2 text-[2.6rem]", acento: "right-1.5 top-1.5 w-4" },
  card: { letra: "-mb-3 px-3 text-[5.5rem] md:-mb-4 md:text-[7.5rem]", acento: "right-3 top-3 w-9 md:w-12" },
  grande: { letra: "-mb-5 px-5 text-[11rem]", acento: "right-6 top-6 w-20" },
} as const;

export function FotoPrato({ photo, name, sizes, className = "", alt, tamanho = "card" }: {
  photo: string | null | undefined;
  name: string;
  sizes: string;
  className?: string;
  alt?: string;
  tamanho?: keyof typeof TAM;
}) {
  if (photo) {
    return <Image src={photo} alt={alt ?? name} fill sizes={sizes} className={`object-cover ${className}`} />;
  }
  const fundo = fundoDe(name);
  const t = TAM[tamanho];
  return (
    <span role="img" aria-label={alt ?? name} className={`absolute inset-0 flex items-end overflow-hidden ${fundo} ${className}`}>
      <Acento className={`absolute ${t.acento} ${fundo.startsWith("bg-manga") ? "text-sobre-manga" : "text-manga"}`} />
      <span className={`font-display font-extrabold leading-[0.8] tracking-[-0.05em] ${t.letra}`}>
        {name.trim().charAt(0).toUpperCase()}
      </span>
    </span>
  );
}
