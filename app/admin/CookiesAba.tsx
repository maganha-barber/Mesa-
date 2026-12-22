"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ExternalLink, Flame, ListFilter, RefreshCw, Users, Video } from "lucide-react";
import { api } from "@/lib/client";
import type { ResumoClarity } from "@/lib/clarity-tipos";
import type { Evento } from "@/lib/leads";
import { Barras, Cartao, nomePeriodo, Numero, Numeros, quando, Vazio, type DadosLeads } from "./partes";

const int = (n: number | null) => (n === null ? "—" : Math.round(n).toLocaleString("pt-BR"));
const dec = (n: number | null) => (n === null ? "—" : (Math.round(n * 10) / 10).toLocaleString("pt-BR"));
const pct = (n: number | null) => (n === null ? "—" : `${dec(n)}%`);
const tempo = (s: number | null) => (s === null ? "—" : s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}min ${String(Math.round(s % 60)).padStart(2, "0")}s`);
const NOMES: Record<string, string> = { brazil: "Brasil", outros: "Não informado",  mobile: "Celular", pc: "Computador", desktop: "Computador", tablet: "Tablet", "/": "Página inicial", "/entrar": "Entrar e cadastro", "/termos": "Termos", "/privacidade": "Privacidade", "/creditos": "Créditos" };
const fatias = (l: { nome: string; n: number }[]) => l.map((x) => ({ nome: NOMES[x.nome.toLowerCase()] ?? x.nome, n: x.n, texto: `${int(x.n)} ${x.n === 1 ? "visita" : "visitas"}` }));
const TRAVAS = [
  ["raiva", "Cliques de raiva", "clicou várias vezes seguidas no mesmo lugar"],
  ["mortos", "Cliques mortos", "clicou em algo que não é botão nem link"],
  ["voltou", "Voltou na hora", "abriu um link e voltou logo"],
  ["rolou", "Rolou demais", "subiu e desceu procurando alguma coisa"],
  ["erro", "Clique com erro", "clicou e deu erro na página"],
] as const;
const ATALHOS = [
  { aba: "impressions", nome: "Gravações", texto: "Veja como cada pessoa navegou: onde clicou, até onde rolou e onde desistiu.", Icone: Video },
  { aba: "heatmaps", nome: "Mapas de calor", texto: "Em cada página, onde mais clicam e até onde a maioria rola.", Icone: Flame },
  { aba: "dashboard", nome: "Filtrar visitas", texto: "Só quem veio do Instagram, só celular, só uma página: use os filtros no topo.", Icone: ListFilter },
];

/** Cookies: quem aceitou e o que o Microsoft Clarity viu dessas visitas. */
export function CookiesAba({ l, dias }: { l: DadosLeads | null; dias: number }) {
  const [c, setC] = useState<ResumoClarity | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const ler = useCallback(async (forcar: boolean) => {
    setLendo(true);
    try { setC(await api<ResumoClarity>("/api/admin/cookies", forcar ? {} : undefined)); setErro(null); }
    catch (e) { setErro((e as Error).message); }
    finally { setLendo(false); }
  }, []);
  useEffect(() => { void Promise.resolve().then(() => ler(false)); }, [ler]);

  const soma = (ev: Evento) => (l?.funil ?? []).reduce((s, x) => s + (x.evento === ev ? x.n : 0), 0);
  const sim = soma("cookies_sim"), nao = soma("cookies_nao"), total = sim + nao;
  const projeto = (aba: string) => `https://clarity.microsoft.com/projects/view/${c?.id}/${aba}`;
  const n = c?.numeros;
  return (
    <div className="space-y-3">
      <Numeros>
        <Numero destaque rotulo={`Aceitaram · ${nomePeriodo(dias)}`} valor={int(sim)} detalhe={total ? `${Math.round((sim / total) * 100)}% de quem respondeu` : "Ninguém respondeu ainda"} />
        <Numero rotulo="Recusaram" valor={int(nao)} detalhe="Não aparecem no Clarity" />
        <Numero rotulo="Visitas ao site" valor={int(soma("visita"))} detalhe="Todas, com ou sem cookies" />
        <Numero rotulo="Clarity" valor={!c ? "…" : c.id ? "Ligado" : "Desligado"} detalhe={!c ? "Conferindo" : c.id ? `Projeto ${c.id}` : "Falta o ID do projeto"} />
      </Numeros>
      {(erro || c?.aviso) && <p role="alert" className="rounded-[12px] bg-manga/40 px-4 py-3 font-semibold">{erro ?? c?.aviso}</p>}

      {c && !c.id && (
        <Cartao titulo="Ligar o Clarity">
          <p>Sem ele, o aviso de cookies nem aparece no site.</p>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            <li>Entre em <a href="https://clarity.microsoft.com" target="_blank" rel="noopener" className="font-semibold underline underline-offset-4">clarity.microsoft.com</a> e crie um projeto com o endereço do Mesaí.</li>
            <li>Copie o ID em <b>Settings › Overview › Project ID</b>.</li>
            <li>Na Vercel, crie a variável <code className="rounded bg-loucca-2 px-1.5">NEXT_PUBLIC_CLARITY_ID</code> com esse ID e publique de novo.</li>
          </ol>
        </Cartao>
      )}
      {c?.id && !c.temToken && (
        <Cartao titulo="Trazer os números pra cá">
          <p>O Clarity já está gravando. Pra ver o resumo nesta tela:</p>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            <li>No Clarity, abra <b>Settings › Data Export</b> e gere um token.</li>
            <li>Na Vercel, crie a variável <code className="rounded bg-loucca-2 px-1.5">CLARITY_API_TOKEN</code> com ele e publique de novo.</li>
          </ol>
        </Cartao>
      )}
      {c?.id && (
        <div className="flex flex-wrap items-center gap-2">
          <a href={projeto("dashboard")} target="_blank" rel="noopener" className="flex items-center gap-1.5 rounded-[10px] bg-jabuticaba px-3.5 py-2.5 font-semibold text-white">Abrir o Clarity <ExternalLink className="size-4" /></a>
          {c.temToken && <button onClick={() => ler(true)} disabled={lendo} className="flex items-center gap-2 rounded-[10px] bg-white px-3.5 py-2.5 font-semibold disabled:opacity-50"><RefreshCw className={`size-4 ${lendo ? "animate-spin" : ""}`} /> {lendo ? "Lendo…" : "Atualizar números"}</button>}
          {n && <span className="text-sm text-tinta-2">Últimos 3 dias · lido em {quando(n.em)} · atualiza sozinho a cada 12 horas</span>}
        </div>
      )}
      {c?.temToken && !n && !c.aviso && <Vazio>O Clarity ainda não tem visitas pra mostrar.</Vazio>}
      {n && <>
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          <Numero rotulo="Visitas gravadas" valor={int(n.visitas)} detalhe={n.robos ? `E ${int(n.robos)} de robôs, à parte` : "Nos últimos 3 dias"} />
          <Numero rotulo="Pessoas" valor={int(n.pessoas)} detalhe="Pessoas diferentes" />
          <Numero rotulo="Páginas por visita" valor={dec(n.paginasPorVisita)} detalhe="Em média" />
          <Numero rotulo="Tempo no site" valor={tempo(n.tempoAtivoSeg)} detalhe="Ativo, em média" />
          <Numero rotulo="Até onde rolam" valor={pct(n.rolagemPct)} detalhe="Da página, em média" />
        </section>
        <Cartao titulo="Onde a pessoa trava" lado={<span className="text-sm text-tinta-2">% das visitas em que aconteceu</span>}>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {TRAVAS.map(([k, nome, explica]) => {
              const t = n.travas[k], alto = (t.pct ?? 0) >= 5;
              return (
                <li key={k} className={`rounded-[14px] p-4 ${alto ? "bg-manga/40" : "bg-loucca"}`}>
                  <span className="preco block font-display text-2xl font-extrabold">{pct(t.pct)}</span>
                  <b className="mt-1 block">{nome}</b><span className="block text-sm text-tinta-2">{explica}</span>
                  {t.visitas !== null && <span className="preco mt-1.5 block text-sm">{t.visitas} {t.visitas === 1 ? "visita" : "visitas"}</span>}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-sm text-tinta-2">De 5% pra cima fica em amarelo: vale assistir às gravações dessas visitas.</p>
        </Cartao>
        <div className="grid gap-3 lg:grid-cols-2">
          {([["Páginas mais vistas", n.paginas], ["De onde vieram", n.origens], ["Celular ou computador", n.aparelhos], ["Campanhas", n.campanhas], ["Sistema", n.sistemas], ["Navegador", n.navegadores], ["País", n.paises]] as const).map(([nome, l]) => (
            <Cartao key={nome} titulo={nome}><Barras linhas={fatias(l)} vazio={nome === "Campanhas" ? "Nenhuma visita veio de link com campanha (utm_campaign)." : "Sem dados ainda."} /></Cartao>
          ))}
        </div>
      </>}
      {c?.id && (
        <section aria-label="Abrir no Clarity" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {ATALHOS.map(({ aba, nome, texto, Icone }) => (
            <a key={aba} href={projeto(aba)} target="_blank" rel="noopener" className="flex flex-col rounded-[18px] bg-white p-5 transition hover:bg-loucca-2">
              <Icone className="size-6 text-goiabada" /><b className="mt-3 font-display text-lg">{nome}</b><span className="mt-1 text-sm text-tinta-2">{texto}</span>
              <span className="mt-auto flex items-center gap-1.5 pt-3 font-semibold">Abrir no Clarity <ExternalLink className="size-4" /></span>
            </a>
          ))}
          <a href="#leads" className="flex flex-col rounded-[18px] bg-white p-5 transition hover:bg-loucca-2">
            <Users className="size-6 text-goiabada" /><b className="mt-3 font-display text-lg">Quem é cada lead</b><span className="mt-1 text-sm text-tinta-2">O Clarity não mostra quem é a pessoa. Nome e WhatsApp ficam em Leads.</span>
            <span className="mt-auto flex items-center gap-1.5 pt-3 font-semibold">Ir pra Leads <ArrowRight className="size-4" /></span>
          </a>
        </section>
      )}
    </div>
  );
}
