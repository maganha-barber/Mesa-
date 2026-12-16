"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Acento, Logo } from "@/components/Marca";
import { supabaseBrowser, supabaseLigado } from "@/lib/supabaseBrowser";

type Modo = "entrar" | "criar" | "esqueci";

const MENSAGENS: Record<string, string> = {
  "Invalid login credentials": "E-mail ou senha não batem.",
  "Email not confirmed": "Falta confirmar o e-mail. Abra o link que mandamos.",
  "User already registered": "Esse e-mail já tem conta. Entre com a senha.",
  "Password should be at least 6 characters.": "A senha precisa de pelo menos 6 caracteres.",
};
const traduz = (m: string) => MENSAGENS[m] ?? (m.includes("rate limit") ? "Muitas tentativas. Espere um pouco." : m);

export default function Entrar() {
  const router = useRouter();
  const params = useSearchParams();
  const volta = (() => {
    const v = params.get("volta") ?? "/painel";
    return v.startsWith("/") && !v.startsWith("//") ? v : "/painel";
  })();

  const [modo, setModo] = useState<Modo>("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(params.get("erro") === "link" ? "Esse link expirou. Peça outro." : null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const trava = useRef(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    trava.current = true;
    setEnviando(true);
    setErro(null);
    setAviso(null);
    try {
      const sb = supabaseBrowser();
      const callback = `${window.location.origin}/auth/callback?next=${encodeURIComponent(volta)}`;
      if (modo === "entrar") {
        const { error } = await sb.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
        router.replace(volta);
        router.refresh();
      } else if (modo === "criar") {
        const { data, error } = await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: callback } });
        if (error) throw error;
        if (data.session) { router.replace(volta); router.refresh(); }
        else setAviso(`Mandamos um link pra ${email}. Abra pra confirmar e já cai no painel.`);
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback?next=/conta/senha` });
        if (error) throw error;
        setAviso(`Se ${email} tiver conta, chega um link pra criar uma senha nova.`);
      }
    } catch (err) {
      setErro(traduz((err as Error).message));
    } finally {
      trava.current = false;
      setEnviando(false);
    }
  }

  return (
    <main className="grid flex-1 bg-jabuticaba text-white lg:grid-cols-2">
      {/* O que chega no painel: o motivo de entrar */}
      <div aria-hidden className="relative hidden overflow-hidden bg-manga text-jabuticaba lg:flex lg:flex-col lg:justify-center lg:px-16">
        <Acento className="absolute -right-24 -top-10 w-[620px] text-[#ffc233]" />
        <div className="relative w-full max-w-md space-y-4">
          <div className="rounded-[18px] bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-display text-2xl font-extrabold"><Acento className="w-6 text-manga-escura" /> Mesa 7</span>
              <span className="text-base">agora</span>
            </div>
            <p className="mt-2 text-lg"><b className="font-display">2×</b> Chope Pilsen · <b className="font-display">1×</b> Bruschetta</p>
          </div>
          <div className="ml-10 rounded-[18px] bg-goiabada p-5 text-white">
            <span className="flex items-center gap-3 font-display text-2xl font-extrabold"><Acento className="w-7 animate-aceno text-manga" /> Mesa 3 chamou</span>
            <p className="mt-1 text-lg text-white/85">esperando há 40 s</p>
          </div>
          <div className="rounded-[18px] bg-jabuticaba p-5 text-white">
            <span className="font-display text-2xl font-extrabold">Lasanha pronta</span>
            <p className="mt-1 text-lg text-white/85">levar na mesa 12</p>
          </div>
        </div>
        <p className="relative mt-12 max-w-md font-display text-4xl font-extrabold leading-[1] tracking-[-0.03em]">Tudo que as mesas pedem, numa tela só.</p>
      </div>

      <div className="flex flex-col px-6 py-8 md:px-14">
        <Link href="/" aria-label="Início"><Logo className="text-4xl" /></Link>

        <div className="my-auto w-full max-w-md py-12">
          <h1 className="font-display text-[clamp(2.2rem,5vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.03em]">
            {modo === "entrar" ? "Abrir o painel da casa" : modo === "criar" ? "Criar a conta da casa" : "Esqueci a senha"}
          </h1>
          <p className="mt-3 text-lg text-white/80">
            {modo === "entrar" && "Pedidos, chamados e cardápio do seu restaurante."}
            {modo === "criar" && "Depois você dá o nome da casa e quantas mesas tem. As plaquinhas saem prontas."}
            {modo === "esqueci" && "Mandamos um link pro seu e-mail pra criar uma senha nova."}
          </p>

          {!supabaseLigado ? (
            <div className="mt-8 rounded-[16px] bg-jabuticaba-2 p-5">
              <p className="text-lg">Modo local: o Supabase ainda não está ligado, então não tem login. Tudo fica na memória do servidor.</p>
              <Link href="/painel" className="mt-4 inline-flex items-center gap-2 rounded-[12px] bg-manga px-5 py-3 font-display text-lg font-bold text-jabuticaba">
                <Acento className="w-5 text-jabuticaba" /> Entrar mesmo assim
              </Link>
            </div>
          ) : (
            <form onSubmit={enviar} className="mt-8 space-y-4">
              <label className="block text-base font-semibold">
                E-mail
                <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  className="mt-2 w-full rounded-[12px] border-2 border-transparent bg-white px-4 py-3.5 text-lg font-normal text-jabuticaba outline-none focus:border-manga" />
              </label>
              {modo !== "esqueci" && (
                <label className="block text-base font-semibold">
                  Senha
                  <input type="password" required minLength={6} autoComplete={modo === "criar" ? "new-password" : "current-password"}
                    value={senha} onChange={(e) => setSenha(e.target.value)}
                    className="mt-2 w-full rounded-[12px] border-2 border-transparent bg-white px-4 py-3.5 text-lg font-normal text-jabuticaba outline-none focus:border-manga" />
                </label>
              )}

              {erro && <p role="alert" className="rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold">{erro}</p>}
              {aviso && <p role="status" className="flex gap-3 rounded-[12px] bg-jabuticaba-2 px-4 py-3 text-base"><Acento className="mt-1 w-5 shrink-0 text-manga" />{aviso}</p>}

              <button disabled={enviando}
                className="flex w-full items-center justify-center gap-2 rounded-[12px] bg-manga px-5 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:opacity-60">
                {enviando ? "Um instante…" : modo === "entrar" ? "Entrar" : modo === "criar" ? "Criar conta" : "Mandar o link"}
              </button>
            </form>
          )}

          {supabaseLigado && (
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-base">
              {modo !== "entrar" && <button onClick={() => { setModo("entrar"); setErro(null); setAviso(null); }} className="font-semibold underline-offset-4 hover:text-manga hover:underline">Já tenho conta</button>}
              {modo !== "criar" && <button onClick={() => { setModo("criar"); setErro(null); setAviso(null); }} className="font-semibold underline-offset-4 hover:text-manga hover:underline">Criar conta</button>}
              {modo !== "esqueci" && <button onClick={() => { setModo("esqueci"); setErro(null); setAviso(null); }} className="text-white/75 underline-offset-4 hover:text-manga hover:underline">Esqueci a senha</button>}
            </div>
          )}
        </div>

        <Link href="/painel/demo" className="text-base text-white/75 hover:text-manga">Só quero ver o painel de exemplo →</Link>
      </div>
    </main>
  );
}
