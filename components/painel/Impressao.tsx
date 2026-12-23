"use client";
import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { imprimirComanda, imprimirConta, marcarContas, marcarImpressas, pegarContas, pegarNovas, type AjusteImpressao, type Papel } from "@/lib/comanda";
import type { PanelView } from "@/lib/types";

/** Botão e ajustes da impressão. Fica montado em todas as abas do painel: o pedido imprime mesmo com o dono olhando as Finanças. */
export function Impressao({ slug, data, ajuste, onAjuste, visivel, className }: { slug: string; data: PanelView; ajuste: AjusteImpressao; onAjuste: (a: AjusteImpressao) => void; visivel: boolean; className: string }) {
  const { orders, openCalls } = data;
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!ajuste.ligada) return;
    void pegarNovas(slug, orders).then((novas) => novas.forEach((o) => imprimirComanda(o, ajuste.papel)));
  }, [slug, orders, ajuste]);
  useEffect(() => {
    if (!ajuste.contas) return;
    void pegarContas(slug, data.openCalls).then((novas) => novas.forEach((c) => imprimirConta(data, c.tableId, ajuste.papel)));
  }, [slug, data, ajuste]);

  function mudar(novo: AjusteImpressao) {
    if (novo.ligada && !ajuste.ligada) marcarImpressas(slug, orders);
    if (novo.contas && !ajuste.contas) marcarContas(slug, openCalls);
    onAjuste(novo);
  }
  const teste = () => imprimirComanda({
    tableNumber: 7, createdAt: new Date().toISOString(),
    lines: [{ itemId: "teste", name: "Teste de impressão", priceCents: 0, qty: 1, note: "se você está lendo, deu certo" }],
  }, ajuste.papel);

  return (
    <>
      {visivel && <button onClick={() => setAberto(true)} className={className}><Printer className="size-5" /> {ajuste.ligada || ajuste.contas ? "Imprimindo sozinho" : "Impressão"}</button>}
      <Sheet open={aberto} onClose={() => setAberto(false)} title="Impressão">
        <h3 className="font-display text-xl font-extrabold">Imprimir sozinho</h3>
        <p className="mb-3 mt-1 text-base text-tinta-2">Vale só neste aparelho: ligue no computador da impressora e deixe o painel aberto.</p>
        <div className="space-y-3">
          <Chave ligada={ajuste.ligada} titulo="Pedidos pra cozinha" texto="A mesa pediu, a comanda sai." onMudar={() => mudar({ ...ajuste, ligada: !ajuste.ligada })} />
          <Chave ligada={ajuste.contas} titulo="Conta pro garçom levar" texto="A mesa pediu a conta, ela sai com os itens e o total." onMudar={() => mudar({ ...ajuste, contas: !ajuste.contas })} />
        </div>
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
          <li>Toque em <b>Imprimir um teste</b>, escolha a térmica e imprima. O Chrome guarda essa escolha.</li>
          <li>Feche todas as janelas do Chrome.</li>
          <li>Clique com o botão direito no atalho do Chrome e abra <b>Propriedades</b>.</li>
          <li>No fim do campo <b>Destino</b>, dê um espaço e escreva <code className="rounded-[6px] bg-white px-1.5 py-0.5">--kiosk-printing</code></li>
          <li>Abra o painel por esse atalho e faça o teste de novo: tem que sair sem abrir janela.</li>
        </ol>
        <p className="mt-3 text-base text-tinta-2">Pode minimizar o painel ou usar outra aba, mas não feche: fechado, nada imprime.</p>
      </Sheet>
    </>
  );
}

function Chave({ ligada, titulo, texto, onMudar }: { ligada: boolean; titulo: string; texto: string; onMudar: () => void }) {
  return (
    <button role="switch" aria-checked={ligada} onClick={onMudar} className="flex w-full items-center justify-between gap-4 rounded-[16px] bg-white p-4 text-left">
      <span>
        <span className="block font-display text-lg font-bold">{titulo}</span>
        <span className="block text-base text-tinta-2">{texto}</span>
      </span>
      <span aria-hidden className={`relative h-8 w-14 shrink-0 rounded-full transition ${ligada ? "bg-jabuticaba" : "bg-loucca-3"}`}>
        <span className={`absolute top-1 size-6 rounded-full bg-white transition-[left] ${ligada ? "left-7" : "left-1"}`} />
      </span>
    </button>
  );
}
