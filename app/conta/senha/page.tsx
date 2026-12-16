"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/Marca";
import { supabaseBrowser } from "@/lib/supabaseBrowser";

/** Chega aqui pelo link de "esqueci a senha" (a sessão já foi aberta no /auth/callback). */
export default function NovaSenha() {
  const router = useRouter();
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    const { error } = await supabaseBrowser().auth.updateUser({ password: senha });
    setEnviando(false);
    if (error) setErro(error.message.includes("session") ? "O link expirou. Peça outro na tela de entrar." : error.message);
    else router.replace("/painel");
  }

  return (
    <main className="flex flex-1 flex-col bg-jabuticaba px-6 py-8 text-white md:px-14">
      <Logo className="text-4xl" />
      <form onSubmit={salvar} className="my-auto w-full max-w-md space-y-4 py-12">
        <h1 className="font-display text-[clamp(2.2rem,5vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.03em]">Senha nova</h1>
        <label className="block text-base font-semibold">
          Pelo menos 6 caracteres
          <input type="password" required minLength={6} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)}
            className="mt-2 w-full rounded-[12px] border-2 border-transparent bg-white px-4 py-3.5 text-lg font-normal text-jabuticaba outline-none focus:border-manga" />
        </label>
        {erro && <p role="alert" className="rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold">{erro}</p>}
        <button disabled={enviando} className="w-full rounded-[12px] bg-manga px-5 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:opacity-60">
          {enviando ? "Salvando…" : "Salvar e abrir o painel"}
        </button>
      </form>
    </main>
  );
}
