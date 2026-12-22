"use client";
import { CaixaRobo, type CaixaRoboRef } from "@/components/CaixaRobo";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Acento, Logo } from "@/components/Marca";
import { VERSAO_TERMOS } from "@/lib/legal";
import { TabletHero } from "@/components/landing/TabletHero";
import { AcentoReticula, Grao, Manchas } from "@/components/landing/Decor";
import { supabaseBrowser, supabaseLigado } from "@/lib/supabaseBrowser";
import { api } from "@/lib/client";
import { RECAPTCHA_SITE_KEY } from "@/lib/recaptcha";
import { CHAVE_PLANO, lerPlanoSalvo } from "@/lib/planos";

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
    return /^\/(?![\/\\])/.test(v) ? v : "/painel"; // "//x" e "/\\x" sairiam do site
  })();

  const [modo, setModo] = useState<Modo>(() => { const m = params.get("modo"); return m === "criar" || m === "esqueci" ? m : "entrar"; });
  // Plano que veio do botão da landing (?plano=salao&periodo=anual): fica guardado e já aparece marcado na etapa do plano.
  useEffect(() => {
    const pl = params.get("plano"), pe = params.get("periodo");
    if (!pl && !pe) return;
    const salvo = lerPlanoSalvo();
    localStorage.setItem(CHAVE_PLANO, JSON.stringify({
      plano: pl === "salao" || pl === "mesa" ? pl : salvo.plano,
      periodo: pe === "anual" || pe === "mensal" ? pe : salvo.periodo,
    }));
  }, [params]);
  const [email, setEmail] = useState("");
  const [aceite, setAceite] = useState(false);
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(params.get("erro") === "link" ? "Esse link expirou. Peça outro." : null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const trava = useRef(false);
  const [robo, setRobo] = useState("");
  // aparelho que já passou na caixinha nos últimos 30 dias não vê ela de novo
  const [pedeCaixa, setPedeCaixa] = useState(!!RECAPTCHA_SITE_KEY);
  useEffect(() => {
    if (!RECAPTCHA_SITE_KEY) return;
    api<{ caixa: boolean }>("/api/portao").then((r) => setPedeCaixa(r.caixa)).catch(() => {});
  }, []);
  const caixa = useRef<CaixaRoboRef>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    trava.current = true;
    setEnviando(true);
    setErro(null);
    setAviso(null);
    try {
      const acao = modo === "entrar" ? "entrar" : modo === "criar" ? "criar" : "senha";
      if (pedeCaixa && !robo) throw new Error("Marque a caixinha \"Não sou um robô\".");
      try { await api("/api/portao", { acao, email, recaptcha: robo }); setPedeCaixa(false); } // passou: o aparelho fica confiável e a caixinha some
      catch (e) { if ((e as { status?: number }).status === 403) setPedeCaixa(true); throw e; } // os 30 dias venceram
      finally { caixa.current?.limpar(); } // cada confirmação vale uma vez só
      const sb = supabaseBrowser();
      const callback = `${window.location.origin}/auth/callback?next=${encodeURIComponent(volta)}`;
      if (modo === "entrar") {
        const { error } = await sb.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
        router.replace(volta);
        router.refresh();
      } else if (modo === "criar") {
        const { data, error } = await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: callback, data: { termos_versao: VERSAO_TERMOS, termos_aceitos_em: new Date().toISOString() } } });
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
    <main data-clarity-mask="true" className="grid flex-1 bg-jabuticaba text-white lg:grid-cols-2">
      {/* A identidade da landing: grão, manchas, retícula de acentos e o tablet com o cardápio */}
      <div aria-hidden className="relative isolate hidden overflow-hidden bg-[#2c0d24] lg:flex lg:flex-col lg:justify-center lg:px-12 xl:px-16">
        <Manchas variante="abertura" />
        <AcentoReticula className="-left-[8vw] top-[6%] h-[46vh] w-[40vw] opacity-70" />
        <Grao />
        <div className="relative z-[2] [zoom:0.78] xl:[zoom:0.88]">
          <TabletHero />
        </div>
        <p className="relative z-[2] mt-14 max-w-md font-display text-4xl font-extrabold leading-[1] tracking-[-0.03em] text-white">
          Tudo que as mesas pedem, numa tela só.
        </p>
      </div>

      <div className="flex flex-col px-6 py-8 md:px-14">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="Início"><Logo className="text-4xl" /></Link>
          <Link href="/" className="flex items-center gap-2 rounded-[12px] px-3.5 py-2 text-base font-semibold text-white/90 transition hover:bg-jabuticaba-2 hover:text-white active:scale-95">
            <ArrowLeft className="size-4" /> Voltar ao início
          </Link>
        </div>

        <div className={`my-auto w-full py-12 ${modo === "criar" ? "max-w-xl" : "max-w-md"}`}>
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
                  <span className="relative mt-2 block">
                    <input type={verSenha ? "text" : "password"} required minLength={6} autoComplete={modo === "criar" ? "new-password" : "current-password"}
                      value={senha} onChange={(e) => setSenha(e.target.value)}
                      className="w-full rounded-[12px] border-2 border-transparent bg-white py-3.5 pl-4 pr-14 text-lg font-normal text-jabuticaba outline-none focus:border-manga" />
                    <button type="button" onClick={() => setVerSenha((v) => !v)} aria-label={verSenha ? "Esconder a senha" : "Mostrar a senha"}
                      className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-[8px] text-jabuticaba/70 hover:bg-loucca hover:text-jabuticaba">
                      {verSenha ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                    </button>
                  </span>
                </label>
              )}

              {modo === "criar" && (
                <label className="flex items-start gap-3 text-base">
                  <input type="checkbox" required checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1 size-5 shrink-0 accent-manga" />
                  <span>Li e aceito os <Link href="/termos" target="_blank" className="font-semibold underline underline-offset-4 hover:text-manga">Termos de uso</Link> e a <Link href="/privacidade" target="_blank" className="font-semibold underline underline-offset-4 hover:text-manga">Política de privacidade</Link>.</span>
                </label>
              )}

              {erro && <p role="alert" className="rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold">{erro}</p>}
              {aviso && <p role="status" className="flex gap-3 rounded-[12px] bg-jabuticaba-2 px-4 py-3 text-base"><Acento className="mt-1 w-5 shrink-0 text-manga" />{aviso}</p>}

              {pedeCaixa && <CaixaRobo ref={caixa} onToken={setRobo} />}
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

        <div className="flex flex-wrap items-center justify-between gap-4 text-base text-white/75">
          <Link href="/painel/demo" className="hover:text-manga">Só quero ver o painel de exemplo →</Link>
          <span className="flex gap-4"><Link href="/termos" className="hover:text-manga">Termos</Link><Link href="/privacidade" className="hover:text-manga">Privacidade</Link></span>
        </div>
      </div>
    </main>
  );
}
