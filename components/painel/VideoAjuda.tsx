"use client";
import { useRef } from "react";
import { Play } from "lucide-react";

/** Vídeo de ajuda do painel, com botões que pulam pra cada parte. Só baixa quando alguém aperta o play. */
export function VideoAjuda({ arquivo, descricao, partes }: { /** nome em public/video, sem extensão */ arquivo: string; descricao: string; partes: readonly (readonly [string, number])[] }) {
  const video = useRef<HTMLVideoElement>(null);
  function irPara(s: number) {
    const v = video.current;
    if (!v) return;
    v.currentTime = s;
    void v.play().catch(() => { /* o navegador pode pedir o toque no play */ });
  }
  return (
    <>
      <video ref={video} controls playsInline preload="none" poster={`/video/${arquivo}.jpg`} aria-label={descricao}
        className="aspect-video w-full rounded-[14px] bg-jabuticaba">
        <source src={`/video/${arquivo}.mp4`} type="video/mp4" />
      </video>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {partes.map(([nome, s]) => (
          <button key={nome} type="button" onClick={() => irPara(s)}
            className="flex items-center gap-1.5 rounded-[10px] bg-loucca-2 px-3.5 py-2.5 font-display font-bold transition hover:bg-loucca-3 active:scale-95">
            <Play className="size-4" /> {nome}
          </button>
        ))}
      </div>
    </>
  );
}
