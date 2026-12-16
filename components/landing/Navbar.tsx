"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/Marca";
import { Botao } from "./Botao";

const LINKS = [
  { href: "#ao-vivo", label: "Testar" },
  { href: "#como", label: "Como funciona" },
  { href: "#cardapio", label: "Cardápio" },
  { href: "#preco", label: "Preço" },
];

export function Navbar() {
  const [rolou, setRolou] = useState(false);
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    const f = () => setRolou(window.scrollY > 24);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  useEffect(() => { document.body.style.overflow = aberto ? "hidden" : ""; }, [aberto]);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-300 ${rolou || aberto ? "border-white/10 bg-jabuticaba/85 backdrop-blur-md" : "border-transparent bg-transparent"}`}>
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 md:px-8">
        <a href="#topo" onClick={() => setAberto(false)} className="text-white"><Logo className="text-3xl" /></a>
        <nav className="hidden items-center gap-8 lg:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="link-linha font-display text-base font-bold text-white/85 hover:text-white">{l.label}</a>
          ))}
          <Link href="/entrar" className="link-linha font-display text-base font-bold text-white/85 hover:text-white">Entrar</Link>
        </nav>
        <span className="hidden lg:block"><Botao href="/entrar?modo=criar" tamanho="sm">Criar a conta</Botao></span>
        <button type="button" onClick={() => setAberto((v) => !v)} aria-expanded={aberto} aria-label={aberto ? "Fechar menu" : "Abrir menu"} className="-mr-2 p-2 text-white lg:hidden">
          {aberto ? <X className="size-7" /> : <Menu className="size-7" />}
        </button>
      </div>
      <div className={`overflow-hidden transition-[max-height] duration-500 lg:hidden ${aberto ? "max-h-[100svh]" : "max-h-0"}`}>
        <nav className="flex h-[calc(100svh-72px)] flex-col justify-between px-5 pb-10 pt-4 text-white">
          <ul>
            {[...LINKS, { href: "/entrar", label: "Entrar" }].map((l) => (
              <li key={l.href} className="border-b border-white/10">
                <a href={l.href} onClick={() => setAberto(false)} className="block py-4 font-display text-5xl font-extrabold tracking-[-0.03em]">{l.label}</a>
              </li>
            ))}
          </ul>
          <Botao href="/entrar?modo=criar" className="w-full">Criar a conta</Botao>
        </nav>
      </div>
    </header>
  );
}
