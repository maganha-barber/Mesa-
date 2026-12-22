"use client";
import { useEffect } from "react";

/** Se uma tela quebrar, a pessoa vê o que fazer em português e tenta de novo, sem perder a mesa nem o painel. */
export default function Erro({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main role="alert" className="flex flex-1 flex-col items-center justify-center bg-jabuticaba px-5 py-16 text-center text-white">
      <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em]">Essa tela travou</h1>
      <p className="mt-4 max-w-md text-lg text-white/85">Os pedidos já enviados estão guardados. Toque pra abrir de novo.</p>
      <button type="button" onClick={() => retry()} className="mt-8 rounded-[12px] bg-manga px-7 py-4 font-display text-lg font-bold text-jabuticaba transition active:scale-[0.97]">Tentar de novo</button>
      <button type="button" onClick={() => location.reload()} className="mt-4 p-3 font-semibold underline underline-offset-4">Recarregar a página</button>
    </main>
  );
}
