"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, Check, Eye, EyeOff, LogOut, Mail, KeyRound, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Marca";
import { Carregando } from "@/components/Carregando";
import { api } from "@/lib/client";
import { supabaseBrowser, supabaseLigado } from "@/lib/supabaseBrowser";

type Conta = { email: string; admin: boolean; casas: { slug: string; name: string }[] };

export function Configuracoes() {
  return <Suspense fallback={<Tela><Carregando texto="Abrindo a sua conta…" /></Tela>}><Conteudo /></Suspense>;
}

function Tela({ children }: { children: React.ReactNode }) {
  return <main className="flex flex-1 items-center justify-center bg-jabuticaba p-8">{children}</main>;
}

function Conteudo() {
  const router = useRouter();
  const q = useSearchParams();
  const [conta, setConta] = useState<Conta | null>(null);

  useEffect(() => {
    (async () => {
      if (!supabaseLigado) return router.replace("/painel");
      const { data } = await supabaseBrowser().auth.getUser();
      if (!data.user) return router.replace("/entrar?volta=/conta");
      const r = await api<{ admin?: boolean; restaurants: { slug: string; name: string }[] }>("/api/casas").catch(() => ({ admin: false, restaurants: [] }));
      setConta({ email: data.user.email ?? "", admin: !!r.admin, casas: r.restaurants });
    })();
  }, [router]);

  async function sair() {
    await supabaseBrowser().auth.signOut();
    router.replace("/entrar");
  }

  if (!conta) return <Tela><Carregando texto="Abrindo a sua conta…" /></Tela>;
  const voltar = conta.casas.length === 1 ? `/painel/${conta.casas[0].slug}` : "/painel?lista=1";

  return (
    <main className="flex flex-1 flex-col bg-loucca">
      <header className="bg-jabuticaba text-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-5 gap-y-3 px-5 py-3.5">
          <Link href={voltar} aria-label="Voltar pro painel"><Logo className="text-[1.9rem]" /></Link>
          <span className="text-white/70">Configurações</span>
          <Link href={voltar} className="ml-auto flex items-center gap-2 rounded-[12px] px-3.5 py-2 font-semibold transition hover:bg-jabuticaba-2 active:scale-95">
            <ArrowLeft className="size-4" /> Voltar pro painel
          </Link>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <h1 className="font-display text-[clamp(2rem,4.5vw,2.8rem)] font-extrabold leading-[1] tracking-[-0.03em]">Sua conta</h1>
        <p className="mt-2 text-lg text-tinta-2">Você entra no Mesaí com <b className="text-tinta">{conta.email}</b>.</p>

        {q.get("email") === "trocado" && (
          <p role="status" className="mt-5 flex items-center gap-2 rounded-[14px] bg-[#d5efdf] px-4 py-3 font-semibold text-[#14532d]"><Check className="size-5" /> E-mail trocado. Daqui pra frente, entre com {conta.email}.</p>
        )}

        {conta.admin && (
          <Link href="/admin" className="mt-6 flex items-center gap-4 rounded-[18px] bg-jabuticaba p-5 text-white transition hover:bg-jabuticaba-2">
            <span className="grid size-12 place-items-center rounded-[14px] bg-manga text-jabuticaba"><ShieldCheck className="size-6" /></span>
            <span className="flex-1"><b className="block font-display text-xl">Painel de admin</b><span className="text-white/75">Todas as casas, assinaturas e números do Mesaí</span></span>
          </Link>
        )}

        <TrocarEmail atual={conta.email} />
        <TrocarSenha email={conta.email} />

        <button onClick={sair} className="mt-6 flex items-center gap-2 rounded-[12px] px-4 py-3 font-semibold text-goiabada transition hover:bg-white">
          <LogOut className="size-4" /> Sair da conta
        </button>
      </div>
    </main>
  );
}

const campo = "mt-2 w-full rounded-[12px] border-2 border-loucca-3 bg-loucca px-4 py-3.5 text-lg outline-none focus:border-jabuticaba";
const botao = "mt-5 rounded-[12px] bg-jabuticaba px-5 py-3.5 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-[0.98] disabled:opacity-60";

function Cartao({ icone, titulo, texto, children }: { icone: React.ReactNode; titulo: string; texto: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 rounded-[20px] bg-white p-5 sm:p-7">
      <div className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-manga text-jabuticaba">{icone}</span>
        <div><h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">{titulo}</h2><p className="mt-1 text-tinta-2">{texto}</p></div>
      </div>
      {children}
    </section>
  );
}

function Aviso({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <p role={ok ? "status" : "alert"} className={`mt-4 rounded-[12px] px-4 py-3 font-semibold ${ok ? "bg-[#d5efdf] text-[#14532d]" : "bg-goiabada/10 text-goiabada"}`}>{children}</p>;
}

function TrocarEmail({ atual }: { atual: string }) {
  const [novo, setNovo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; msg: string } | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const email = novo.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setRes({ ok: false, msg: "Escreva um e-mail válido" });
    if (email === atual.toLowerCase()) return setRes({ ok: false, msg: "Esse já é o seu e-mail" });
    setEnviando(true); setRes(null);
    const { error } = await supabaseBrowser().auth.updateUser({ email }, { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/conta?email=trocado")}` });
    setEnviando(false);
    if (error) {
      const m = error.message.toLowerCase();
      return setRes({ ok: false, msg: m.includes("already") ? "Esse e-mail já tem conta no Mesaí" : m.includes("rate") ? "Muitos pedidos seguidos. Espere alguns minutos e tente de novo." : error.message });
    }
    setNovo("");
    setRes({ ok: true, msg: `Mandamos um link pra ${email}. Abra e confirme pra trocar. Até lá, continue entrando com ${atual}.` });
  }

  return (
    <Cartao icone={<Mail className="size-5" />} titulo="Trocar e-mail" texto="O e-mail novo só vale depois que você confirmar pelo link que chega nele.">
      <form onSubmit={enviar} className="mt-5">
        <label className="block font-semibold">E-mail novo
          <input type="email" autoComplete="email" value={novo} onChange={(e) => setNovo(e.target.value)} className={campo} placeholder="voce@restaurante.com" />
        </label>
        <button disabled={enviando} className={botao}>{enviando ? "Mandando…" : "Mandar link de confirmação"}</button>
        {res && <Aviso ok={res.ok}>{res.msg}</Aviso>}
      </form>
    </Cartao>
  );
}

function TrocarSenha({ email }: { email: string }) {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [repetir, setRepetir] = useState("");
  const [ver, setVer] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; msg: string } | null>(null);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setRes(null);
    if (nova.length < 6) return setRes({ ok: false, msg: "A senha nova precisa de pelo menos 6 caracteres" });
    if (nova !== repetir) return setRes({ ok: false, msg: "As duas senhas novas estão diferentes" });
    setEnviando(true);
    const sb = supabaseBrowser();
    // confere a senha atual antes de trocar (quem pegou o tablet logado não troca a senha do dono)
    const conf = await sb.auth.signInWithPassword({ email, password: atual });
    if (conf.error) { setEnviando(false); return setRes({ ok: false, msg: "A senha atual não confere" }); }
    const { error } = await sb.auth.updateUser({ password: nova });
    setEnviando(false);
    if (error) {
      const m = error.message.toLowerCase();
      return setRes({ ok: false, msg: m.includes("different from the old") ? "A senha nova é igual à atual. Escolha outra." : m.includes("weak") || m.includes("at least") ? "Senha fraca demais. Use letras e números, com 6 ou mais caracteres." : error.message });
    }
    setAtual(""); setNova(""); setRepetir("");
    setRes({ ok: true, msg: "Senha trocada. Use a nova da próxima vez que entrar." });
  }

  const olho = (
    <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Esconder as senhas" : "Mostrar as senhas"} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-[8px] text-tinta-2 hover:bg-white">
      {ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
    </button>
  );
  return (
    <Cartao icone={<KeyRound className="size-5" />} titulo="Trocar senha" texto="Esqueceu a atual? Saia e use “Esqueci a senha” na tela de entrar.">
      <form onSubmit={salvar} className="mt-5 space-y-4">
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <label className="block font-semibold">Senha atual
          <span className="relative block"><input type={ver ? "text" : "password"} autoComplete="current-password" required value={atual} onChange={(e) => setAtual(e.target.value)} className={campo} />{olho}</span>
        </label>
        <label className="block font-semibold">Senha nova
          <input type={ver ? "text" : "password"} autoComplete="new-password" required minLength={6} value={nova} onChange={(e) => setNova(e.target.value)} className={campo} />
        </label>
        <label className="block font-semibold">Repita a senha nova
          <input type={ver ? "text" : "password"} autoComplete="new-password" required value={repetir} onChange={(e) => setRepetir(e.target.value)} className={campo} />
        </label>
        <button disabled={enviando} className={botao}>{enviando ? "Trocando…" : "Trocar senha"}</button>
        {res && <Aviso ok={res.ok}>{res.msg}</Aviso>}
      </form>
    </Cartao>
  );
}
