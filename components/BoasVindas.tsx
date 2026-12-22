"use client";
/**
 * A primeira tela da mesa: boas-vindas da casa e, se ela tem rodízio, a escolha entre rodízio e à la carte.
 * Volta a aparecer quando o garçom fecha a conta (a mesa abre uma conta nova pro próximo cliente).
 * No tablet mostra também o QR da mesa: quem está junto pode pedir do próprio celular, na mesma conta.
 */
import { useEffect, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { linkDaMesa } from "@/lib/teste";
import { Acento } from "@/components/Marca";
import { brl } from "@/lib/types";
import type { Rodizio } from "@/lib/rodizio";
import { BOAS_VINDAS_PADRAO, type TextosBoasVindas } from "@/lib/boasVindas";

export function BoasVindas({ nome, tagline, capa, endereco, horario, mesa, rodizio, textos, previa = false, onCarta, onRodizio }: {
  nome: string; tagline: string; capa: string; endereco: string; horario: string; mesa: number;
  rodizio: Rodizio | null; textos?: TextosBoasVindas | null;
  /** dentro do painel: ocupa só a caixa da prévia, sem tela cheia */
  previa?: boolean; onCarta: () => void; onRodizio: () => void;
}) {
  const t = textos ?? BOAS_VINDAS_PADRAO;
  const [qr, setQr] = useState("");
  // casa com rodízio: "Ver o cardápio" abre a pergunta rodízio ou à la carte
  const [escolhendo, setEscolhendo] = useState(false);
  useEffect(() => {
    QRCode.toString(previa ? "https://www.xn--mesa-ypa.com" : linkDaMesa(decodeURIComponent(window.location.pathname.split("/")[2] ?? "")), { type: "svg", margin: 0, color: { dark: "#161616", light: "#ffffff" } }).then(setQr).catch(() => {});
  }, [previa]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Boas-vindas ao ${nome}`} className={`${previa ? "absolute" : "fixed"} inset-0 z-40 flex flex-col overflow-y-auto bg-jabuticaba text-white`}>
      {capa && <Image src={capa} alt="" fill priority sizes="100vw" className="object-cover" />}
      <div className="absolute inset-0 bg-jabuticaba" style={{ opacity: t.escuro / 100 }} />
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between gap-10 px-6 py-8 md:px-10 md:py-12">
        <span className="flex w-fit items-center gap-2 rounded-[12px] bg-manga px-3.5 py-2 font-display text-xl font-extrabold text-sobre-manga">
          <Acento className="w-5 text-jabuticaba" /> Mesa {mesa}
        </span>

        <div className="grid items-end gap-10 lg:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            {t.saudacao && <p className="font-display text-xl font-bold text-manga md:text-2xl">{t.saudacao}</p>}
            <h1 className="mt-1 font-display text-[clamp(2.6rem,8vw,5.5rem)] font-extrabold leading-[0.95] tracking-[-0.03em]">{t.titulo || nome}</h1>
            {tagline && <p className="mt-3 text-lg text-white/85 md:text-xl">{tagline}</p>}
            {t.texto && <p className="mt-4 max-w-xl text-base text-white/85 md:text-lg">{t.texto}</p>}

            <button onClick={() => (rodizio ? setEscolhendo(true) : onCarta())}
              className="mt-8 flex items-center gap-3 rounded-[16px] bg-manga px-7 py-5 font-display text-2xl font-extrabold text-sobre-manga transition hover:bg-manga-hover active:scale-[0.98]">
              <Acento className="w-7 text-jabuticaba" /> {t.botao}
            </button>
          </div>

          {qr && t.qr && (
            <div className="hidden w-60 shrink-0 rounded-[20px] bg-white p-5 text-center text-jabuticaba lg:block">
              <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="mt-3 font-display text-lg font-bold leading-tight">Peça também pelo seu celular</p>
              <p className="text-sm text-tinta-2">Aponte a câmera: cai na mesma mesa e na mesma conta.</p>
            </div>
          )}
        </div>

        {(endereco || horario) && <p className="text-sm text-white/70">{[endereco, horario].filter(Boolean).join(" · ")}</p>}
      </div>

      {escolhendo && rodizio && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6" onClick={() => setEscolhendo(false)}>
          <div role="dialog" aria-modal="true" aria-label="Rodízio ou à la carte" onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-t-[24px] bg-loucca p-6 text-jabuticaba sm:rounded-[24px] sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-3xl font-extrabold leading-tight tracking-[-0.02em]">{t.pergunta}</h2>
              <button onClick={() => setEscolhendo(false)} aria-label="Voltar" className="shrink-0 rounded-[12px] px-3 py-2 font-display font-bold text-tinta-2 hover:bg-loucca-2">Voltar</button>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button onClick={onRodizio} className="flex flex-col items-start gap-2 rounded-[20px] bg-manga p-6 text-left text-sobre-manga transition active:scale-[0.98]">
                <span className="font-display text-3xl font-extrabold leading-none">{rodizio.nome}</span>
                <span className="text-base">{rodizio.detalhe || "À vontade, pede quantas vezes quiser"}</span>
                <span className="mt-auto pt-3"><span className="preco text-3xl font-extrabold">{brl(rodizio.precoCents)}</span> <span className="text-base font-semibold">por pessoa</span></span>
                <span className="font-display text-lg font-bold">Quantas pessoas? →</span>
              </button>
              <button onClick={onCarta} className="flex flex-col items-start gap-2 rounded-[20px] bg-white p-6 text-left text-jabuticaba transition active:scale-[0.98]">
                <span className="font-display text-3xl font-extrabold leading-none">À la carte</span>
                <span className="text-base text-tinta-2">Escolha prato por prato, pelo preço de cada um</span>
                <span className="mt-auto pt-3 font-display text-lg font-bold">Ver o cardápio →</span>
              </button>
            </div>
            <p className="mt-4 text-base text-tinta-2">Uns no rodízio, outros à la carte? Tudo bem: escolha o rodízio só pra quem vai, e quem não vai pede pela aba À la carte, na mesma conta.</p>
          </div>
        </div>
      )}
    </div>
  );
}
