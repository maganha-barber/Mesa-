"use client";
import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { imprimirComanda, lerImpressao, marcarImpressas, pegarNovas, salvarImpressao, type AjusteImpressao, type Papel } from "@/lib/comanda";
import type { Order } from "@/lib/types";

/** Botão e ajustes da impressão. Fica montado em todas as abas do painel: o pedido imprime mesmo com o dono olhando as Finanças. */
export function Impressao({ slug, orders, visivel, className }: { slug: string; orders: Order[]; visivel: boolean; className: string }) {
  const [ajuste, setAjuste] = useState<AjusteImpressao>(() => lerImpressao(slug));
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!ajuste.ligada) return;
    void pegarNovas(slug, orders).then((novas) => novas.forEach((o) => imprimirComanda(o, ajuste.papel)));
  }, [slug, orders, ajuste]);

  function mudar(novo: AjusteImpressao) {
    if (novo.ligada && !ajuste.ligada) marcarImpressas(slug, orders);
    salvarImpressao(slug, novo);
    setAjuste(novo);
  }
  const teste = () => imprimirComanda({
    tableNumber: 7, createdAt: new Date().toISOString(),
    lines: [{ itemId: "teste", name: "Teste de impressão", priceCents: 0, qty: 1, note: "se você está lendo, deu certo" }],
  }, ajuste.papel);

  return (
    <>
      {visivel && <button onClick={() => setAberto(true)} className={className}><Printer className="size-5" /> {ajuste.ligada ? "Imprimindo sozinho" : "Impressão"}</button>}
      <Sheet open={aberto} onClose={() => setAberto(false)} title="Impressão da comanda">
        <button role="switch" aria-checked={ajuste.ligada} onClick={() => mudar({ ...ajuste, ligada: !ajuste.ligada })}
          className="flex w-full items-center justify-between gap-4 rounded-[16px] bg-white p-4 text-left">
          <span>
            <span className="block font-display text-xl font-bold">Imprimir sozinho</span>
            <span className="block text-base text-tinta-2">O pedido chegou, a comanda sai. Vale só neste aparelho: ligue no computador da impressora e deixe o painel aberto.</span>
          </span>
          <span aria-hidden className={`relative h-8 w-14 shrink-0 rounded-full transition ${ajuste.ligada ? "bg-jabuticaba" : "bg-loucca-3"}`}>
            <span className={`absolute top-1 size-6 rounded-full bg-white transition-[left] ${ajuste.ligada ? "left-7" : "left-1"}`} />
          </span>
        </button>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-white p-4">
          <span className="font-display text-lg font-bold">Largura da bobina</span>
          <div role="group" aria-label="Largura da bobina" className="flex gap-1 rounded-[12px] bg-loucca-2 p-1">
            {([80, 58] as Papel[]).map((p) => (
              <button key={p} aria-pressed={ajuste.papel === p} onClick={() => mudar({ ...ajuste, papel: p })}
                className={`rounded-[9px] px-4 py-2 font-display font-bold ${ajuste.papel === p ? "bg-jabuticaba text-white" : ""}`}>{p} mm</button>
            ))}
          </div>
        </div>
        <button onClick={teste} className="mt-3 flex w-full items-center justify-center gap-2 rounded-[12px] bg-manga px-5 py-3.5 font-display text-lg font-bold text-sobre-manga transition active:scale-[0.99]">
          <Printer className="size-5" /> Imprimir um teste
        </button>
        <h3 className="mt-6 font-display text-xl font-extrabold">Pra sair sem perguntar nada</h3>
        <p className="mt-1 text-base text-tinta-2">Normalmente o navegador abre a janela de impressão a cada pedido. No Windows, com o Chrome, dá pra pular essa janela:</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-base">
          <li>Deixe a térmica como impressora padrão do Windows.</li>
          <li>Feche todas as janelas do Chrome.</li>
          <li>Clique com o botão direito no atalho do Chrome e abra <b>Propriedades</b>.</li>
          <li>No fim do campo <b>Destino</b>, dê um espaço e escreva <code className="rounded-[6px] bg-white px-1.5 py-0.5">--kiosk-printing</code></li>
          <li>Abra o painel por esse atalho e faça o teste aqui em cima.</li>
        </ol>
      </Sheet>
    </>
  );
}
