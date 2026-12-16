"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Eye, EyeOff, KeyRound } from "lucide-react";
import { Acento, Logo } from "@/components/Marca";
import { AcentoReticula, Grao, Manchas } from "@/components/landing/Decor";
import { Carregando } from "@/components/Carregando";
import { supabaseBrowser } from "@/lib/supabaseBrowser";

/** O que a senha já cumpre: aparece marcando enquanto a pessoa digita. */
function regras(s: string) {
  return [
    { ok: s.length >= 6, texto: "Pelo menos 6 caracteres" },
    { ok: /[a-zA-Z]/.test(s) && /\d/.test(s), texto: "Letras e números" },
    { ok: s.length >= 10, texto: "10 ou mais deixa bem mais forte" },
  ];
}

/** Chega aqui pelo link de "esqueci a senha" do e-mail (a sessão já foi aberta no /auth/callback). */
export default function NovaSenha() {
  const router = useRouter();
  const [estado, setEstado] = useState<"conferindo" | "pronto" | "expirou" | "salvo">("conferindo");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [repetir, setRepetir] = useState("");
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Sem sessão o link já venceu ou foi usado: melhor avisar antes de a pessoa digitar.
  useEffect(() => {
    supabaseBrowser().auth.getSession().then(({ data }: { data: { session: { user: { email?: string } } | null } }) => {
      if (data.session) { setEmail(data.session.user.email ?? ""); setEstado("pronto"); }
      else setEstado("expirou");
    });
  }, []);

  const checks = regras(senha);
  const forca = checks.filter((c) => c.ok).length;
  const iguais = repetir.length > 0 && repetir === senha;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (senha.length < 6) return setErro("A senha precisa de pelo menos 6 caracteres");
    if (senha !== repetir) return setErro("As duas senhas estão diferentes");
    setEnviando(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password: senha });
    setEnviando(false);
    if (!error) {
      setEstado("salvo");
      setTimeout(() => router.replace("/painel"), 1600);
      return;
    }
    const m = error.message.toLowerCase();
    if (m.includes("session")) setEstado("expirou");
    else if (m.includes("different from the old")) setErro("Essa é a senha antiga. Escolha uma diferente.");
    else if (m.includes("weak") || m.includes("at least")) setErro("Senha fraca demais. Use letras e números, com 6 ou mais caracteres.");
    else setErro(error.message);
  }

  const campo = "w-full rounded-[12px] border-2 border-transparent bg-white py-3.5 pl-4 pr-12 text-lg font-normal text-jabuticaba outline-none focus:border-manga";

  return (
    <main className="grid flex-1 bg-jabuticaba text-white lg:grid-cols-2">
      {/* Mesma identidade da tela de entrar */}
      <div aria-hidden className="relative isolate hidden overflow-hidden bg-[#2c0d24] lg:flex lg:flex-col lg:justify-center lg:px-12 xl:px-16">
        <Manchas variante="abertura" />
        <AcentoReticula className="-left-[8vw] top-[6%] h-[46vh] w-[40vw] opacity-70" />
        <Grao />
        <div className="relative z-[2] grid size-40 place-items-center rounded-[36px] bg-manga text-jabuticaba shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]">
          <KeyRound className="size-20" strokeWidth={2.2} />
        </div>
        <p className="relative z-[2] mt-12 max-w-md font-display text-5xl font-extrabold leading-[1] tracking-[-0.035em]">
          Senha nova, casa no mesmo lugar.
        </p>
        <p className="relative z-[2] mt-5 max-w-md text-lg text-white/80">
          Cardápio, mesas, pedidos e Finanças continuam do jeitinho que estavam. Só a chave muda.
        </p>
      </div>

      <div className="flex flex-col px-6 py-8 md:px-14">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="Início"><Logo className="text-4xl" /></Link>
          <Link href="/entrar" className="flex items-center gap-2 rounded-[12px] px-3.5 py-2 text-base font-semibold text-white/90 transition hover:bg-jabuticaba-2 hover:text-white active:scale-95">
            <ArrowLeft className="size-4" /> Voltar pra entrar
          </Link>
        </div>

        <div className="my-auto w-full max-w-md py-12">
          {estado === "conferindo" && <Carregando texto="Conferindo o link…" />}

          {estado === "expirou" && (
            <>
              <h1 className="font-display text-[clamp(2.2rem,5vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.03em]">Esse link já venceu</h1>
              <p className="mt-3 text-lg text-white/80">
                O link do e-mail vale por 1 hora e só funciona uma vez. Peça outro e use o mais novo que chegar.
              </p>
              <Link href="/entrar?modo=esqueci"
                className="mt-8 flex w-full items-center justify-center gap-2.5 rounded-[12px] bg-manga px-5 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98]">
                <Acento className="w-5 text-jabuticaba" /> Mandar um link novo
              </Link>
            </>
          )}

          {estado === "salvo" && (
            <div role="status">
              <span className="grid size-16 place-items-center rounded-full bg-manga text-jabuticaba"><Check className="size-9" strokeWidth={3} /></span>
              <h1 className="mt-6 font-display text-[clamp(2.2rem,5vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.03em]">Senha trocada</h1>
              <p className="mt-3 text-lg text-white/80">Abrindo o painel da sua casa…</p>
            </div>
          )}

          {estado === "pronto" && (
            <form onSubmit={salvar}>
              <h1 className="font-display text-[clamp(2.2rem,5vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.03em]">Criar uma senha nova</h1>
              <p className="mt-3 text-lg text-white/80">
                {email ? <>Para a conta <b className="text-white">{email}</b>.</> : "Escolha a senha que vai usar daqui pra frente."}
              </p>

              {/* O e-mail vai junto (escondido) pro gerenciador de senhas salvar no lugar certo */}
              <input type="email" autoComplete="username" value={email} readOnly hidden />

              <label className="mt-8 block text-base font-semibold">
                Senha nova
                <span className="relative mt-2 block">
                  <input type={ver ? "text" : "password"} required minLength={6} autoComplete="new-password" autoFocus value={senha}
                    onChange={(e) => setSenha(e.target.value)} className={campo} />
                  <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Esconder a senha" : "Mostrar a senha"}
                    className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-[8px] text-jabuticaba/70 hover:bg-loucca hover:text-jabuticaba">
                    {ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </span>
              </label>

              {/* Força: três tracinhos que enchem, e o que falta escrito */}
              <div className="mt-3 flex gap-1.5" aria-hidden>
                {[1, 2, 3].map((n) => (
                  <span key={n} className={`h-1.5 flex-1 rounded-full transition ${forca >= n ? (forca === 1 ? "bg-goiabada" : "bg-manga") : "bg-white/15"}`} />
                ))}
              </div>
              <ul className="mt-3 space-y-1.5 text-base">
                {checks.map((c) => (
                  <li key={c.texto} className={`flex items-center gap-2 transition ${c.ok ? "text-white" : "text-white/55"}`}>
                    <span className={`grid size-5 place-items-center rounded-full ${c.ok ? "bg-manga text-jabuticaba" : "ring-2 ring-white/25"}`}>{c.ok && <Check className="size-3.5" strokeWidth={3.5} />}</span>
                    {c.texto}
                  </li>
                ))}
              </ul>

              <label className="mt-6 block text-base font-semibold">
                Repita a senha
                <span className="relative mt-2 block">
                  <input type={ver ? "text" : "password"} required autoComplete="new-password" value={repetir}
                    onChange={(e) => setRepetir(e.target.value)} className={campo} />
                  {iguais && <Check aria-label="As senhas batem" className="absolute right-3.5 top-1/2 size-5 -translate-y-1/2 text-[#1f8a4c]" strokeWidth={3} />}
                </span>
              </label>
              {repetir.length > 0 && !iguais && repetir.length >= senha.length && <p className="mt-2 text-base text-[#ffb3c4]">As senhas ainda estão diferentes.</p>}

              {erro && <p role="alert" className="mt-5 rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold">{erro}</p>}

              <button disabled={enviando}
                className="mt-7 flex w-full items-center justify-center gap-2.5 rounded-[12px] bg-manga px-5 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:opacity-60">
                <Acento className="w-5 text-jabuticaba" />
                {enviando ? "Salvando…" : "Salvar e abrir o painel"}
              </button>
            </form>
          )}
        </div>

        <p className="text-base text-white/75">
          Não pediu pra trocar? Pode fechar esta página: a senha antiga continua valendo.
        </p>
      </div>
    </main>
  );
}
