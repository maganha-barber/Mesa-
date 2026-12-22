"use client";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { linkDaMesa } from "@/lib/teste";
import { ExternalLink, Lock, Play, Printer } from "lucide-react";
import { Logo } from "@/components/Marca";
import { Pagination, usePagination } from "@/components/Pagination";
import type { Restaurant, Table } from "@/lib/types";

export function QrTablet({ restaurant, tables, act }: { restaurant: Restaurant; tables: Table[]; act: (b: Record<string, unknown>) => Promise<boolean> }) {
  const pag = usePagination(tables, 12);
  const naTela = new Set(pag.items.map((t) => t.id));
  return (
    <>
      <div className="nao-imprime mb-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col justify-between gap-4 rounded-[20px] bg-white p-5">
          <p className="text-lg">Imprima e ponha uma plaquinha em cada mesa: o cliente aponta a câmera do celular e o cardápio abre já sabendo a mesa. Ou abra o link num tablet fixo.</p>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => window.print()} className="flex items-center gap-2 rounded-[12px] bg-jabuticaba px-4 py-2.5 font-display font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">
              <Printer className="size-5" /> Imprimir plaquinhas
            </button>
            <span className="text-base text-tinta-2">{tables.length === 1 ? "1 mesa" : `Saem as ${tables.length} mesas`}</span>
            {!restaurant.isDemo && <a href="#mesas" className="font-semibold underline underline-offset-4">Adicionar mesas</a>}
          </div>
        </div>
        {restaurant.isDemo ? (
          <div className="flex flex-col gap-2 rounded-[20px] bg-jabuticaba p-5 text-white">
            <div className="flex items-center gap-2 font-display text-xl font-bold"><Lock className="size-5 text-manga" /> Senha do tablet</div>
            <p className="text-base text-white/80">Na sua casa você cria a sua. No exemplo é <b className="preco text-manga">1234</b>: abra uma mesa, toque em “Garçom · trocar de mesa” lá embaixo e teste.</p>
          </div>
        ) : <SenhaTablet tem={restaurant.hasStaffPin} onSalvar={(pin) => act({ action: "staffPin", pin })} />}
      </div>
      <TabletTravado />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {/* na impressão saem todas, não só as da página aberta */}
        {tables.map((t) => <div key={t.id} className={naTela.has(t.id) ? "flex" : "hidden print:flex"}><Plaquinha restaurant={restaurant} table={t} /></div>)}
      </div>
      <div className="nao-imprime"><Pagination {...pag} /></div>
    </>
  );
}

/** A plaquinha de mesa: o que vai impresso. */
function Plaquinha({ restaurant, table }: { restaurant: Restaurant; table: Table }) {
  const [src, setSrc] = useState("");
  const link = typeof window === "undefined" ? "" : linkDaMesa(table.token);
  useEffect(() => {
    if (link) QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: "#3a1230", light: "#ffffff" } }).then(setSrc);
  }, [link]);
  return (
    <div className="flex w-full break-inside-avoid flex-col overflow-hidden rounded-[20px] bg-jabuticaba text-white [print-color-adjust:exact]">
      <div className="flex items-center justify-between px-4 pt-4">
        <Logo className="text-2xl" />
        <span className="font-display text-xl font-bold">Mesa {table.number}</span>
      </div>
      <div className="mx-4 mt-4 rounded-[14px] bg-white p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt={`QR code da mesa ${table.number}`} className="aspect-square w-full" />
          : <div className="aspect-square w-full bg-loucca" />}
      </div>
      <p className="px-4 pt-3 font-display text-lg font-bold leading-tight">Aponte a câmera e peça daí mesmo.</p>
      <p className="px-4 pb-4 text-sm text-white/70">{restaurant.name}</p>
      <a href={link} target="_blank" rel="noreferrer" className="nao-imprime mt-auto flex items-center justify-center gap-1.5 bg-jabuticaba-2 px-4 py-2.5 text-sm font-semibold hover:underline">
        Abrir <ExternalLink className="size-3.5" />
      </a>
    </div>
  );
}

/** Senha que o garçom digita no tablet pra trocar de mesa, fechar a conta ou sair do cardápio. */
function SenhaTablet({ tem, onSalvar }: { tem: boolean; onSalvar: (pin: string) => Promise<boolean> }) {
  const [pin, setPin] = useState("");
  const [salvo, setSalvo] = useState(false);
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await onSalvar(pin)) { setPin(""); setSalvo(true); } }}
      className="flex flex-col gap-3 rounded-[20px] bg-jabuticaba p-5 text-white">
      <div className="flex items-center gap-2 font-display text-xl font-bold"><Lock className="size-5 text-manga" /> Senha do tablet</div>
      <p className="text-base text-white/80">
        {tem ? "Já tem senha. Pra trocar, digite outra." : "Crie uma senha de 4 a 8 números. O garçom usa no tablet pra trocar a mesa ou fechar a conta, e o cliente não consegue mexer."}
      </p>
      <div className="flex gap-2">
        <input value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 8)); setSalvo(false); }} inputMode="numeric" type="password"
          autoComplete="new-password" placeholder="••••" aria-label="Nova senha do tablet"
          className="preco min-w-0 flex-1 rounded-[12px] bg-jabuticaba-2 px-4 py-2.5 text-xl tracking-[0.3em] outline-none placeholder:text-white/40 focus:ring-2 focus:ring-manga" />
        <button disabled={pin.length < 4} className="rounded-[12px] bg-manga px-4 font-display font-bold text-jabuticaba transition active:scale-95 disabled:opacity-40">
          {salvo ? "Salva" : tem ? "Trocar" : "Criar"}
        </button>
      </div>
    </form>
  );
}

/** Partes do vídeo, em segundos. Mudou o vídeo, confira os tempos. */
const PARTES = [["Começo", 0], ["iPad", 25.7], ["Android", 84.5], ["Cozinha", 125.7]] as const;

/** O vídeo que mostra o tablet sendo preparado. Só baixa quando alguém aperta o play. */
function VideoTablet() {
  const video = useRef<HTMLVideoElement>(null);
  function irPara(s: number) {
    const v = video.current;
    if (!v) return;
    v.currentTime = s;
    void v.play().catch(() => { /* o navegador pode pedir o toque no play */ });
  }
  return (
    <div>
      <video ref={video} controls playsInline preload="none" poster="/video/tablet-na-mesa.jpg" aria-label="Como preparar o tablet da mesa e o da cozinha"
        className="aspect-video w-full rounded-[14px] bg-jabuticaba">
        <source src="/video/tablet-na-mesa.mp4" type="video/mp4" />
      </video>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {PARTES.map(([nome, s]) => (
          <button key={nome} type="button" onClick={() => irPara(s)}
            className="flex items-center gap-1.5 rounded-[10px] bg-loucca-2 px-3.5 py-2.5 font-display font-bold transition hover:bg-loucca-3 active:scale-95">
            <Play className="size-4" /> {nome}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-tinta-2">No vídeo, a aba das plaquinhas aparece como “Mesas”. Agora ela é esta aqui: “QR e tablet”.</p>
    </div>
  );
}

/** Passo a passo pra deixar o tablet só no cardápio: app na tela de início + trava do próprio sistema. */
function TabletTravado() {
  const [sistema, setSistema] = useState<"ipad" | "android">("ipad");
  const passos = sistema === "ipad" ? [
    ["Abra a mesa no Safari", "Toque em “Abrir” na plaquinha da mesa, neste tablet."],
    ["Ponha na tela de início", "Botão de compartilhar (quadrado com seta) → “Adicionar à Tela de Início”. O ícone abre o cardápio sem a barra do Safari."],
    ["Ligue o Acesso Guiado uma vez", "Ajustes → Acessibilidade → Acesso Guiado → ligue e crie um código (pode ser a mesma senha do tablet)."],
    ["Trave no cardápio", "Abra o ícone do cardápio e aperte 3 vezes o botão de cima (ou o Home) → Iniciar. Ninguém sai do app até digitar o código."],
  ] : [
    ["Abra a mesa no Chrome", "Toque em “Abrir” na plaquinha da mesa, neste tablet."],
    ["Instale na tela inicial", "Menu ⋮ → “Adicionar à tela inicial” → Instalar. O ícone abre o cardápio em tela cheia, sem endereço."],
    ["Ligue a fixação de apps uma vez", "Configurações → Segurança → Fixar app (ou “Fixação de tela”) → ligue e marque pedir PIN pra soltar."],
    ["Trave no cardápio", "Abra o cardápio, toque no botão de apps recentes, no ícone do cardápio → Fixar. Só sai com o PIN do tablet."],
  ];
  return (
    <section className="nao-imprime mb-6 rounded-[20px] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">Tablet travado no cardápio</h2>
          <p className="text-base text-tinta-2">Sem barra do navegador e sem o cliente sair pra outro app. Faz uma vez em cada tablet. O tablet da cozinha é igual: abra este painel nele e adicione à tela de início. No próprio tablet, o garçom também pode tocar em “Garçom” → “Deixar este tablet fixo na mesa”.</p>
        </div>
        <div role="tablist" className="flex shrink-0 gap-1 rounded-[12px] bg-loucca-2 p-1">
          {(["ipad", "android"] as const).map((v) => (
            <button key={v} role="tab" aria-selected={sistema === v} onClick={() => setSistema(v)}
              className={`rounded-[9px] px-4 py-2 font-display font-bold transition ${sistema === v ? "bg-jabuticaba text-white" : "hover:bg-loucca-3"}`}>
              {v === "ipad" ? "iPad" : "Android"}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[1.15fr_1fr]">
      <VideoTablet />
      <ol className="grid content-start gap-3 sm:grid-cols-2">
        {passos.map(([t, d], i) => (
          <li key={t} className="flex gap-3 rounded-[14px] bg-loucca p-4">
            <span className="preco grid size-8 shrink-0 place-items-center rounded-[9px] bg-manga font-extrabold text-jabuticaba">{i + 1}</span>
            <span className="min-w-0"><b className="block font-display text-lg leading-tight">{t}</b><span className="text-base text-tinta-2">{d}</span></span>
          </li>
        ))}
      </ol>
      </div>
    </section>
  );
}
