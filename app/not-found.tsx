import { Logo } from "@/components/Marca";
import { Botao } from "@/components/landing/Botao";
import Link from "next/link";

export const metadata = { title: "Página não encontrada · Mesaí" };

export default function NaoEncontrada() {
  return (
    <main className="flex flex-1 flex-col bg-jabuticaba px-5 py-10 text-white md:px-8">
      <Link href="/" aria-label="Início" className="self-start"><Logo className="text-3xl" /></Link>
      <div className="m-auto w-full max-w-xl py-16">
        <h1 className="font-display text-5xl font-extrabold leading-none tracking-[-0.04em]">Essa página não existe</h1>
        <p className="mt-5 text-lg text-white/85">O endereço pode ter mudado ou veio com alguma letra trocada. Se você está no restaurante, aponte a câmera pro QR da mesa de novo.</p>
        <div className="mt-8"><Botao href="/">Ir pro início</Botao></div>
      </div>
    </main>
  );
}
