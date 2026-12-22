"use client";
import { useTempoMinimo } from "@/lib/useTempoMinimo";
import { Carregando } from "@/components/Carregando";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, CreditCard, Minus, Plus, QrCode } from "lucide-react";
import { VERSAO_TERMOS } from "@/lib/legal";
import { documentoValido, formatarDocumento, formatarTelefone, telefoneValido } from "@/lib/documento";

const ETAPAS = ["Sua casa", "Plano", "Seus dados", "Pagamento"];
import { Acento, Logo } from "@/components/Marca";
import { Grao, Manchas } from "@/components/landing/Decor";
import { CampoCupom, EscolhaPeriodo, EscolhaPlano } from "@/components/Planos";
import { CHAVE_PLANO, lerCupomSalvo, lerPlanoSalvo, precoComCupom, precoPlano, reais, salvarCupom, type Cupom, PLANOS, type Periodo, type PlanoId } from "@/lib/planos";
import { api } from "@/lib/client";
import { supabaseBrowser, supabaseLigado } from "@/lib/supabaseBrowser";
import type { MyRestaurant } from "@/lib/types";

type Casas = { local: boolean; admin?: boolean; restaurants: MyRestaurant[] };

export default function MinhasCasas() {
  const router = useRouter();
  const [casas, setCasas] = useState<Casas | null>(null);
  const viuFrigideira = useTempoMinimo();
  const [erro, setErro] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [mesas, setMesas] = useState(10);
  const [escolha, setEscolha] = useState<{ plano: PlanoId; periodo: Periodo }>(() =>
    typeof window === "undefined" ? { plano: "mesa", periodo: "mensal" } : lerPlanoSalvo());
  const [cupom, setCupomEstado] = useState<Cupom | null>(() => (typeof window === "undefined" ? null : lerCupomSalvo()));
  function setCupom(c: Cupom | null) {
    setCupomEstado(c);
    salvarCupom(c);
  }
  // o cupom de desconto só vale no mensal; no anual fica guardado mas não entra
  const cupomOk = cupom?.descontoCents && escolha.periodo === "anual" ? null : cupom;
  function escolher(novo: { plano: PlanoId; periodo: Periodo }) {
    setEscolha(novo);
    localStorage.setItem(CHAVE_PLANO, JSON.stringify(novo));
  }
  const [criando, setCriando] = useState(false);
  const trava = useRef(false);

  useEffect(() => {
    api<Casas>("/api/casas")
      .then((c) => {
        // Uma casa só: vai direto pro painel dela (menos quando veio do botão "Minhas casas").
        const querLista = new URLSearchParams(window.location.search).has("lista");
        if (c.restaurants.length === 1 && !querLista) router.replace(`/painel/${c.restaurants[0].slug}`);
        else setCasas(c);
      })
      .catch((e) => {
        if (e.status === 401) router.replace("/entrar?volta=/painel");
        else setErro(e.message);
      });
  }, [router]);

  /** Mudou o número de mesas: se passou do limite do Mesa, o plano vira Salão sozinho. */
  function mudarMesas(n: number) {
    setMesas(n);
    if (Number.isFinite(n) && n > PLANOS.mesa.limiteMesas && escolha.plano === "mesa") escolher({ ...escolha, plano: "salao" });
  }
  const [etapa, setEtapa] = useState(1);
  const [aceite, setAceite] = useState(false);
  const [dados, setDados] = useState<{ nome: string; documento: string; telefone: string; metodo: "pix" | "cartao" }>({ nome: "", documento: "", telefone: "", metodo: "pix" });

  /** Confere a etapa e segue; na última, cria a casa. */
  function avancar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (etapa === 1) {
      if (nome.trim().length < 2) return setErro("Dê um nome pro restaurante");
      if (qtd > PLANOS.mesa.limiteMesas && escolha.plano === "mesa") escolher({ ...escolha, plano: "salao" });
      return setEtapa(2);
    }
    if (etapa === 2) {
      if (qtd > PLANOS[escolha.plano].limiteMesas) return setErro(`O plano ${PLANOS[escolha.plano].nome} vai até ${PLANOS[escolha.plano].limiteMesas} mesas. Escolha o Salão.`);
      return setEtapa(3);
    }
    if (etapa === 3) {
      const n = dados.nome.trim();
      if (n.length < 5 || !n.includes(" ")) return setErro("Escreva o nome completo de quem paga");
      if (!documentoValido(dados.documento)) return setErro("CPF ou CNPJ inválido. Confira os números.");
      if (!telefoneValido(dados.telefone)) return setErro("Celular com DDD, ex.: (11) 98765-4321");
      return setEtapa(4);
    }
    void criar();
  }

  async function criar() {
    if (trava.current) return;
    trava.current = true;
    setCriando(true);
    setErro(null);
    try {
      const { slug } = await api<{ slug: string }>("/api/casas", { name: nome, tables: mesas, plan: escolha.plano, billing: escolha.periodo, cupom: cupomOk?.codigo ?? "", dados, termos: aceite ? VERSAO_TERMOS : "" });
      salvarCupom(null);
      // com cupom de dias, entra direto no painel; sem ele, vai pro checkout da InfinitePay
      if (!cupomOk?.dias) {
        const link = await api<{ url: string }>(`/api/painel/${slug}/assinatura`, { action: "pagar" }).catch(() => null);
        if (link?.url) {
          window.history.replaceState(null, "", `/painel/${slug}`); // voltar do checkout cai no painel, não no cadastro
          window.location.href = link.url;
          return;
        }
      }
      // sem link (InfinitePay fora do ar), o painel abre travado com o botão de pagar
      router.replace(`/painel/${slug}`);
    } catch (err) {
      setErro((err as Error).message);
      trava.current = false;
      setCriando(false);
    }
  }

  async function sair() {
    if (supabaseLigado) await supabaseBrowser().auth.signOut();
    router.replace("/entrar");
  }

  const qtd = Math.min(200, Math.max(1, Number.isFinite(mesas) ? mesas : 1));
  const campo = "mt-2 w-full rounded-[12px] border-2 border-loucca-3 bg-loucca px-4 py-3.5 font-sans text-lg font-normal outline-none placeholder:text-tinta-2/70 focus:border-jabuticaba";

  // Resumo da assinatura: o que vai ser cobrado hoje e depois
  const preco = precoPlano(escolha.plano, escolha.periodo);
  const diasGratis = cupomOk?.dias ?? 0;
  const comDesconto = cupomOk?.descontoCents ? precoComCupom(escolha.plano, cupomOk) : null;
  const resumo = (
    <div className="rounded-[24px] bg-jabuticaba-2 p-6 text-white">
      <p className="font-display text-2xl font-extrabold tracking-[-0.02em]">Sua assinatura</p>
      <dl className="mt-5 space-y-3 text-base">
        <div className="flex justify-between gap-4"><dt className="text-white/70">Casa</dt><dd className="truncate font-semibold">{nome || "—"}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-white/70">Mesas</dt><dd className="preco font-semibold">{qtd}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-white/70">Plano</dt><dd className="font-semibold">{PLANOS[escolha.plano].nome} · {escolha.periodo}</dd></div>
        {cupomOk && <div className="flex justify-between gap-4"><dt className="text-white/70">Cupom</dt><dd className="font-semibold text-manga">{cupomOk.codigo}</dd></div>}
        {etapa >= 4 && <div className="flex justify-between gap-4"><dt className="text-white/70">Pagamento</dt><dd className="font-semibold">{dados.metodo === "pix" ? "Pix" : "Cartão de crédito"}</dd></div>}
      </dl>
      <div className="mt-6 rounded-[16px] bg-manga p-4 text-jabuticaba">
        <p className="text-base">{diasGratis ? `${diasGratis} ${diasGratis === 1 ? "dia" : "dias"} grátis, depois ` : ""}{escolha.periodo === "anual" ? (diasGratis ? "pelo ano todo" : "Pelo ano todo") : diasGratis ? "por mês" : "Por mês"}</p>
        <p className="preco text-4xl font-extrabold tracking-[-0.03em]">{reais(comDesconto ?? preco.cobradoCents)}</p>
        <p className="mt-1 text-sm">
          {comDesconto !== null && cupomOk ? `com o cupom, por ${cupomOk.meses} ${cupomOk.meses === 1 ? "mês" : "meses"}; depois ${reais(preco.cobradoCents)} por mês`
            : escolha.periodo === "anual" ? `sai ${reais(preco.porMesCents)} por mês · economia de ${reais(preco.economiaCents)}` : "cobrado todo mês, cancela quando quiser"}
        </p>
      </div>
    </div>
  );
  const amostra = Math.min(qtd, 11);

  return (
    <main className="relative isolate flex flex-1 flex-col overflow-hidden bg-jabuticaba text-white">
      <Manchas variante="direita" />
      <Grao suave />
      <header className="relative z-[2] mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6 md:px-8">
        <Link href="/" aria-label="Início"><Logo className="text-3xl md:text-4xl" /></Link>
        {casas && viuFrigideira && !casas.local && <Link href="/conta" className="link-linha font-display text-base font-bold hover:text-manga">Conta</Link>}
        {casas?.admin && viuFrigideira && <Link href="/admin" className="link-linha font-display text-base font-bold hover:text-manga">Admin</Link>}
        {casas && viuFrigideira && !casas.local && <button onClick={sair} className="link-linha font-display text-base font-bold hover:text-manga">Sair</button>}
      </header>

      <div className="relative z-[2] mx-auto my-auto w-full max-w-6xl px-5 py-10 md:px-8 md:py-16">
        {(!casas || !viuFrigideira) && !erro && <Carregando texto="Abrindo as suas casas…" className="py-16" />}
        {erro && !casas && <p role="alert" className="max-w-xl rounded-[12px] bg-goiabada px-4 py-3 text-lg font-semibold">{erro}</p>}

        {casas && viuFrigideira && casas.restaurants.length > 0 && (
          <section className="max-w-xl">
            <h1 className="font-display text-[clamp(2.2rem,5vw,3.4rem)] font-extrabold leading-[1] tracking-[-0.035em]">{casas.restaurants.length > 1 ? "Qual casa?" : "Sua casa"}</h1>
            <ul className="mt-6 space-y-2">
              {casas.restaurants.map((r) => (
                <li key={r.slug}>
                  <Link href={`/painel/${r.slug}`} className="flex items-center gap-3 rounded-[16px] bg-jabuticaba-2 px-5 py-4 font-display text-xl font-bold transition hover:bg-jabuticaba-3 active:scale-[0.99]">
                    <Acento className="w-6 text-manga" /> {r.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {casas && viuFrigideira && (
          <div className={`grid items-start gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16 ${casas.restaurants.length > 0 ? "mt-16" : ""}`}>
            <form onSubmit={avancar} className="rounded-[24px] bg-white p-6 text-jabuticaba sm:p-8">
              {/* As etapas: dá pra voltar em qualquer uma já feita */}
              <ol className="flex gap-1 min-[420px]:gap-1.5" aria-label="Etapas">
                {ETAPAS.map((nomeEtapa, k) => {
                  const n = k + 1, feita = n < etapa, atual = n === etapa;
                  return (
                    <li key={nomeEtapa} className="min-w-0 flex-auto min-[420px]:flex-1">
                      <button type="button" disabled={!feita} onClick={() => setEtapa(n)} aria-current={atual ? "step" : undefined}
                        className="w-full text-left disabled:cursor-default">
                        <span className={`block h-1.5 rounded-full ${atual ? "bg-manga" : feita ? "bg-jabuticaba" : "bg-loucca-2"}`} />
                        <span className={`mt-1.5 block truncate text-xs min-[420px]:text-sm ${atual ? "font-bold" : feita ? "font-semibold text-jabuticaba underline-offset-2 hover:underline" : "text-tinta-2"}`}>{nomeEtapa}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              {etapa === 1 && (
                <>
                  <h1 className="mt-7 font-display text-[clamp(2.1rem,4.6vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.035em]">
                    {casas.restaurants.length ? "Cadastrar outra casa" : "Vamos montar a sua casa"}
                  </h1>
                  <p className="mt-3 text-lg text-tinta-2">Com o nome e o número de mesas a gente já gera o QR de cada uma. O cardápio você monta depois.</p>

                  <label htmlFor="nome-casa" className="mt-8 block font-display text-lg font-bold">Nome do restaurante</label>
                  <input id="nome-casa" required minLength={2} maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Bar do Zé"
                    className={campo} />

                  <span id="qtd-mesas" className="mt-6 block font-display text-lg font-bold">Quantas mesas?</span>
                  <div className="mt-2 flex flex-wrap items-center gap-3" role="group" aria-labelledby="qtd-mesas">
                    <div className="flex items-center rounded-[12px] border-2 border-loucca-3 bg-loucca">
                      <button type="button" aria-label="Menos uma mesa" onClick={() => mudarMesas(Math.max(1, qtd - 1))}
                        className="grid size-12 place-items-center rounded-[10px] transition hover:bg-loucca-2 active:scale-90"><Minus className="size-5" strokeWidth={3} /></button>
                      <input type="number" inputMode="numeric" required min={1} max={200} value={mesas} aria-label="Número de mesas"
                        onChange={(e) => mudarMesas(Number(e.target.value))}
                        className="preco w-16 bg-transparent text-center text-2xl font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                      <button type="button" aria-label="Mais uma mesa" onClick={() => mudarMesas(Math.min(200, qtd + 1))} disabled={qtd >= 200}
                        className="grid size-12 place-items-center rounded-[10px] transition hover:bg-loucca-2 active:scale-90 disabled:opacity-30"><Plus className="size-5" strokeWidth={3} /></button>
                    </div>
                    <div className="flex gap-1.5">
                      {[6, 10, 15, 25].map((n) => (
                        <button key={n} type="button" onClick={() => mudarMesas(n)}
                          className={`preco rounded-[10px] px-3.5 py-2.5 text-lg font-bold transition active:scale-95 ${qtd === n ? "bg-jabuticaba text-white" : "bg-loucca-2 hover:bg-loucca-3"}`}>{n}</button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {etapa === 2 && (
                <>
                  <h1 className="mt-7 font-display text-[clamp(2.1rem,4.6vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.035em]">Escolha o plano</h1>
                  <p className="mt-3 text-lg text-tinta-2">Sem taxa por pedido. Dá pra trocar de plano depois.</p>
                  <div className="mt-6">
                    <EscolhaPeriodo periodo={escolha.periodo} onChange={(periodo) => escolher({ ...escolha, periodo })} />
                  </div>
                  <div className="mt-4">
                    <EscolhaPlano plano={escolha.plano} periodo={escolha.periodo} cupom={cupomOk} mesas={qtd} onChange={(plano) => escolher({ ...escolha, plano })} />
                  </div>
                  {qtd > PLANOS.mesa.limiteMesas && (
                    <p className="mt-3 rounded-[12px] bg-[#fff3d6] px-4 py-3 text-base">
                      Com {qtd} mesas, só o Salão (o Mesa vai até {PLANOS.mesa.limiteMesas}).
                    </p>
                  )}
                  <div className="mt-5">
                    <CampoCupom cupom={cupom} periodo={escolha.periodo} onChange={setCupom} />
                  </div>
                </>
              )}

              {etapa === 3 && (
                <>
                  <h1 className="mt-7 font-display text-[clamp(2.1rem,4.6vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.035em]">Seus dados</h1>
                  <p className="mt-3 text-lg text-tinta-2">De quem paga a assinatura. Vão na nota fiscal e na cobrança.</p>
                  <label className="mt-7 block font-display text-lg font-bold">Nome completo
                    <input required autoComplete="name" maxLength={120} value={dados.nome} onChange={(e) => setDados({ ...dados, nome: e.target.value })}
                      placeholder="Como está no documento" className={campo} />
                  </label>
                  <label className="mt-5 block font-display text-lg font-bold">CPF ou CNPJ
                    <input required inputMode="numeric" value={dados.documento} onChange={(e) => setDados({ ...dados, documento: formatarDocumento(e.target.value) })}
                      placeholder="000.000.000-00" className={`${campo} preco`} />
                  </label>
                  <label className="mt-5 block font-display text-lg font-bold">Celular com WhatsApp
                    <input required inputMode="tel" autoComplete="tel-national" value={dados.telefone} onChange={(e) => setDados({ ...dados, telefone: formatarTelefone(e.target.value) })}
                      placeholder="(11) 98765-4321" className={`${campo} preco`} />
                  </label>
                </>
              )}

              {etapa === 4 && (
                <>
                  <h1 className="mt-7 font-display text-[clamp(2.1rem,4.6vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.035em]">Pagamento</h1>
                  <p className="mt-3 text-lg text-tinta-2">Como prefere pagar a mensalidade?</p>
                  <div role="radiogroup" aria-label="Forma de pagamento" className="mt-6 grid gap-3 sm:grid-cols-2">
                    {([["pix", "Pix", "Todo mês chega o Pix no WhatsApp e no e-mail.", QrCode], ["cartao", "Cartão de crédito", "Cobrado sozinho todo mês, sem se preocupar.", CreditCard]] as const).map(([id, titulo, texto, Icone]) => {
                      const on = dados.metodo === id;
                      return (
                        <button key={id} type="button" role="radio" aria-checked={on} onClick={() => setDados({ ...dados, metodo: id })}
                          className={`flex flex-col gap-2 rounded-[16px] p-4 text-left ring-2 transition active:scale-[0.99] ${on ? "bg-manga ring-manga" : "bg-loucca ring-loucca-3 hover:ring-jabuticaba/40"}`}>
                          <span className="flex items-center justify-between">
                            <span className={`grid size-10 place-items-center rounded-[10px] ${on ? "bg-jabuticaba text-manga" : "bg-white"}`}><Icone className="size-5" /></span>
                            <span className={`grid size-6 place-items-center rounded-full ${on ? "bg-jabuticaba text-manga" : "ring-2 ring-loucca-3"}`}>{on && <Check className="size-4" strokeWidth={3} />}</span>
                          </span>
                          <span className="font-display text-xl font-extrabold">{titulo}</span>
                          <span className="text-sm text-tinta-2">{texto}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-5 lg:hidden">{resumo}</div>
                  <label className="flex items-start gap-3 text-base mt-6">
                  <input type="checkbox" required checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1 size-5 shrink-0 accent-manga" />
                  <span>Li e aceito os <Link href="/termos" target="_blank" className="font-semibold underline underline-offset-4 hover:text-goiabada">Termos de uso</Link> e a <Link href="/privacidade" target="_blank" className="font-semibold underline underline-offset-4 hover:text-goiabada">Política de privacidade</Link>.</span>
                </label>
                </>
              )}

              {erro && <p role="alert" className="mt-5 rounded-[12px] bg-goiabada px-4 py-3 text-base font-semibold text-white">{erro}</p>}
              <div className="mt-8 flex gap-3">
                {etapa > 1 && (
                  <button type="button" onClick={() => { setErro(null); setEtapa(etapa - 1); }}
                    className="flex items-center gap-2 rounded-[12px] bg-loucca-2 px-5 py-4 font-display text-lg font-bold transition hover:bg-loucca-3 active:scale-[0.98]">
                    <ArrowLeft className="size-5" /> Voltar
                  </button>
                )}
                <button disabled={criando}
                  className="flex flex-1 items-center justify-center gap-2.5 rounded-[12px] bg-manga px-6 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:opacity-60">
                  <Acento className="w-5 text-jabuticaba" />
                  {etapa < 4 ? "Continuar" : criando ? (diasGratis ? "Montando…" : "Abrindo o pagamento…") : diasGratis ? `Começar ${diasGratis} ${diasGratis === 1 ? "dia" : "dias"} grátis` : "Criar casa e pagar"}
                </button>
              </div>
            </form>

            {/* Do lado: as plaquinhas na primeira etapa, o resumo da assinatura depois */}
            <div aria-hidden={etapa === 1} className="hidden lg:block">
              {etapa === 1 ? (
                <>
                  <p className="font-display text-3xl font-extrabold leading-[1.05] tracking-[-0.03em]">
                    {qtd} {qtd === 1 ? "plaquinha" : "plaquinhas"} com QR,<br />prontas pra imprimir.
                  </p>
                  <div className="mt-6 grid grid-cols-4 gap-3">
                    {Array.from({ length: amostra }, (_, i) => (
                      <div key={i} className={`flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-[14px] bg-white p-3 text-jabuticaba transition ${i % 2 ? "rotate-[2deg]" : "-rotate-[2deg]"}`}>
                        <div className="grid size-12 grid-cols-3 gap-0.5">
                          {[1, 0, 1, 0, 1, 1, 1, 1, 0].map((b, k) => <span key={k} className={b ? "bg-jabuticaba" : ""} />)}
                        </div>
                        <span className="font-display text-lg font-extrabold">Mesa {i + 1}</span>
                      </div>
                    ))}
                    {qtd > amostra && (
                      <div className="flex aspect-[3/4] items-center justify-center rounded-[14px] bg-manga font-display text-2xl font-extrabold text-jabuticaba">+{qtd - amostra}</div>
                    )}
                  </div>
                </>
              ) : resumo}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
