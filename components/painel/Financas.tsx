"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Download, Minus, QrCode, RefreshCw, UtensilsCrossed } from "lucide-react";
import { api } from "@/lib/client";
import { Acento } from "@/components/Marca";
import { Pagination, usePagination } from "@/components/Pagination";
import { brl, STATUS_LABEL, type Order } from "@/lib/types";
import { COMPARA_COM, NOME_PERIODO, PERIODOS, naoPago, vendeu, type Financas as Dados, type Periodo } from "@/lib/financas";

const SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const dataHora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const reaisCurto = (c: number) => (c >= 100_000_00 ? `R$ ${(c / 100_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : brl(c));

/** Variação contra o período anterior: ▲ 12% (verde de manga), ▼ 8% (goiabada), sem base = "novo". */
function Delta({ agora, antes, inverter = false, escuro = false }: { agora: number; antes: number; inverter?: boolean; escuro?: boolean }) {
  if (!antes && !agora) return <span className={`inline-flex items-center gap-1 text-sm ${escuro ? "text-white/60" : "text-tinta-2"}`}><Minus className="size-4" /> igual</span>;
  if (!antes) return <span className={`rounded-[8px] px-2 py-0.5 text-sm font-bold ${escuro ? "bg-manga text-jabuticaba" : "bg-[#fff3d6] text-manga-escura"}`}>novo</span>;
  const pct = Math.round(((agora - antes) / antes) * 100);
  if (pct === 0) return <span className={`inline-flex items-center gap-1 text-sm ${escuro ? "text-white/60" : "text-tinta-2"}`}><Minus className="size-4" /> igual</span>;
  const bom = inverter ? pct < 0 : pct > 0;
  const cor = escuro ? (bom ? "bg-manga text-jabuticaba" : "bg-goiabada text-white") : bom ? "bg-[#fff3d6] text-manga-escura" : "bg-[#f7dde4] text-goiabada";
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-[8px] px-2 py-0.5 text-sm font-bold ${cor}`}>
      {pct > 0 ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}{Math.abs(pct)}%
    </span>
  );
}

function Cartao({ titulo, valor, agora, antes, inverter, detalhe }: { titulo: string; valor: string; agora: number; antes: number; inverter?: boolean; detalhe: string }) {
  return (
    <div className="rounded-[20px] bg-white p-5">
      <p className="text-base text-tinta-2">{titulo}</p>
      <p className="preco mt-1 truncate text-3xl font-extrabold tracking-[-0.02em]">{valor}</p>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-tinta-2"><Delta agora={agora} antes={antes} inverter={inverter} /> {detalhe}</p>
    </div>
  );
}

function baixarCsv(pedidos: Order[], periodo: Periodo) {
  // começo com = + - @ o Excel leria como fórmula: o apóstrofo deixa como texto
  const esc = (v: string) => `"${v.replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`;
  const linhas = [["Data", "Mesa", "Itens", "Situação", "Motivo (cancelado ou não pago)", "Total (R$)"].join(";")];
  for (const o of pedidos) {
    linhas.push([
      dataHora(o.createdAt), String(o.tableNumber),
      esc(o.lines.map((l) => `${l.qty}x ${l.name}${l.variant ? ` (${l.variant})` : ""}`).join(", ")),
      naoPago(o) ? "Não pagou" : STATUS_LABEL[o.status], esc(naoPago(o) ? o.unpaidReason ?? "" : o.cancelReason ?? ""), (o.totalCents / 100).toFixed(2).replace(".", ","),
    ].join(";"));
  }
  // BOM pro Excel abrir os acentos certos
  const url = URL.createObjectURL(new Blob(["﻿" + linhas.join("\n")], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `pedidos-${periodo === "hoje" ? "hoje" : `${periodo}-dias`}.csv` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // o Safari cancela o download se soltar na hora
}

export function Financas({ slug, irPara }: { slug: string; irPara?: (aba: "qr" | "cardapio") => void }) {
  const [periodo, setPeriodo] = useState<Periodo>("7");
  const [dados, setDados] = useState<Dados | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<"todos" | "vendidos" | "cancelados" | "não pagos">("todos");

  const carregar = useCallback(async (p: Periodo) => {
    setCarregando(true);
    try {
      setDados(await api<Dados>(`/api/painel/${slug}/financas?periodo=${p}`));
      setErro(null);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, [slug]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- busca ao trocar o período
  useEffect(() => { carregar(periodo); }, [carregar, periodo]);

  const lista = (dados?.pedidos ?? []).filter((o) => filtro === "todos" || (filtro === "cancelados" ? o.status === "cancelado" : filtro === "não pagos" ? naoPago(o) : vendeu(o)));
  const pag = usePagination(lista, 12);

  return (
    <div className={carregando && dados ? "opacity-70 transition" : "transition"}>
      <div className="flex flex-wrap items-center gap-3">
        <div role="radiogroup" aria-label="Período" className="flex max-w-full overflow-x-auto rounded-[14px] bg-loucca-2 p-1">
          {PERIODOS.map((p) => (
            <button key={p} role="radio" aria-checked={periodo === p} onClick={() => setPeriodo(p)}
              className={`whitespace-nowrap rounded-[10px] px-3 py-2.5 font-display text-base font-bold transition active:scale-95 sm:px-4 ${periodo === p ? "bg-jabuticaba text-white" : "hover:bg-loucca-3"}`}>
              {NOME_PERIODO[p]}
            </button>
          ))}
        </div>
        <button onClick={() => carregar(periodo)} aria-label="Atualizar" className="rounded-[12px] bg-white p-3 transition hover:bg-loucca-2 active:scale-90">
          <RefreshCw className={`size-5 ${carregando ? "animate-spin" : ""}`} />
        </button>
      </div>

      {erro && <p role="alert" className="mt-4 rounded-[12px] bg-goiabada px-4 py-3 font-semibold text-white">{erro}</p>}
      {!dados ? (
        <p className="mt-10 text-center text-lg text-tinta-2">{erro ? "" : "Somando os pedidos…"}</p>
      ) : semNada(dados) && periodo !== "90" ? (
        <PrimeiraVenda periodo={periodo} irPara={irPara} ver90={() => setPeriodo("90")} />
      ) : (
        <>
          {/* Quanto entrou */}
          <section className="mt-5 grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr]">
            <div className="relative overflow-hidden rounded-[22px] bg-jabuticaba p-6 text-white lg:row-span-2">
              <Acento className="absolute -right-6 -top-4 w-40 text-jabuticaba-2" />
              <p className="relative text-base text-white/75">Vendido {periodo === "hoje" ? "hoje" : `nos últimos ${periodo} dias`}</p>
              <p className="preco relative mt-1 text-5xl font-extrabold tracking-[-0.03em] sm:text-6xl">{brl(dados.atual.vendidoCents)}</p>
              <p className="relative mt-3 flex flex-wrap items-center gap-2 text-base text-white/80">
                <Delta escuro agora={dados.atual.vendidoCents} antes={dados.anterior.vendidoCents} /> contra {COMPARA_COM[periodo]} ({brl(dados.anterior.vendidoCents)})
              </p>
              {dados.taxaPct > 0 && dados.atual.vendidoCents > 0 && (
                <p className="relative mt-5 rounded-[14px] bg-jabuticaba-2 px-4 py-3 text-base">
                  + <b className="preco">{brl(Math.round((dados.atual.vendidoCents * dados.taxaPct) / 100))}</b> de taxa de serviço ({dados.taxaPct}%), se todas as mesas pagaram
                </p>
              )}
            </div>
            <Cartao titulo="Pedidos" valor={String(dados.atual.pedidos)} agora={dados.atual.pedidos} antes={dados.anterior.pedidos} detalhe={`antes: ${dados.anterior.pedidos}`} />
            <Cartao titulo="Ticket médio" valor={brl(dados.atual.ticketCents)} agora={dados.atual.ticketCents} antes={dados.anterior.ticketCents} detalhe={`antes: ${brl(dados.anterior.ticketCents)}`} />
            <Cartao titulo="Itens vendidos" valor={String(dados.atual.itens)} agora={dados.atual.itens} antes={dados.anterior.itens} detalhe={`antes: ${dados.anterior.itens}`} />
            <Cartao titulo={dados.atual.naoPagos ? "Cancelados e não pagos" : "Cancelados"}
              valor={`${dados.atual.cancelados + dados.atual.naoPagos} · ${brl(dados.atual.canceladoCents + dados.atual.naoPagoCents)}`}
              agora={dados.atual.canceladoCents + dados.atual.naoPagoCents} antes={dados.anterior.canceladoCents + (dados.anterior.naoPagoCents ?? 0)} inverter
              detalhe={dados.atual.naoPagos ? `${dados.atual.cancelados} ${dados.atual.cancelados === 1 ? "cancelado" : "cancelados"} · ${dados.atual.naoPagos} ${dados.atual.naoPagos === 1 ? "pedido" : "pedidos"} de conta não paga (${brl(dados.atual.naoPagoCents)})` : "que deixou de entrar"} />
          </section>

          {/* Gráfico */}
          <section className="mt-6 rounded-[22px] bg-white p-5">
            <h3 className="font-display text-xl font-extrabold">{periodo === "hoje" ? "Vendas de hoje, hora a hora" : "Vendas por dia"}</h3>
            <Barras serie={dados.serie} />
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="rounded-[22px] bg-white p-5">
              <h3 className="font-display text-xl font-extrabold">Pratos que mais vendem</h3>
              {dados.pratos.length === 0 ? <Vazio /> : (
                <ol className="mt-4 space-y-3">
                  {dados.pratos.map((p, i) => (
                    <li key={p.nome}>
                      <div className="flex items-baseline gap-3 text-base">
                        <span className={`preco grid size-7 shrink-0 place-items-center rounded-[8px] text-sm font-extrabold ${i === 0 ? "bg-manga text-jabuticaba" : "bg-loucca-2"}`}>{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate font-semibold">{p.nome}</span>
                        <span className="text-tinta-2">{p.qtd}×</span>
                        <span className="preco w-28 text-right font-bold">{brl(p.vendidoCents)}</span>
                      </div>
                      <div className="ml-10 mt-1.5 h-2 rounded-full bg-loucca-2">
                        <div className="h-2 rounded-full bg-jabuticaba" style={{ width: `${(p.vendidoCents / dados.pratos[0].vendidoCents) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="rounded-[22px] bg-white p-5">
              <h3 className="font-display text-xl font-extrabold">Horário de pico</h3>
              {dados.atual.pedidos === 0 ? <Vazio /> : <Pico porHora={dados.porHora} />}
              {periodo !== "hoje" && dados.atual.pedidos > 0 && (
                <>
                  <h3 className="mt-7 font-display text-xl font-extrabold">Melhor dia da semana</h3>
                  <ul className="mt-3 space-y-1.5">
                    {dados.porDiaSemana.map((v, d) => ({ v, d })).sort((a, b) => b.v - a.v).map(({ v, d }, i) => (
                      <li key={d} className="flex items-center gap-3 text-base">
                        <span className={`w-20 ${i === 0 ? "font-bold" : ""}`}>{SEMANA[d]}</span>
                        <span className="h-3 flex-1 rounded-full bg-loucca-2">
                          <span className={`block h-3 rounded-full ${i === 0 ? "bg-manga" : "bg-jabuticaba-3"}`} style={{ width: `${(v / Math.max(1, ...dados.porDiaSemana)) * 100}%` }} />
                        </span>
                        <span className="preco w-24 text-right text-tinta-2">{reaisCurto(v)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>

          {dados.mesas.length > 0 && (
            <section className="mt-6 rounded-[22px] bg-white p-5">
              <h3 className="font-display text-xl font-extrabold">Por mesa</h3>
              <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
                {dados.mesas.map((m, i) => (
                  <div key={m.numero} className={`rounded-[14px] p-3 ${i === 0 ? "bg-manga" : "bg-loucca"}`}>
                    <p className="font-display text-lg font-extrabold">Mesa {m.numero}</p>
                    <p className="preco text-base font-bold">{brl(m.vendidoCents)}</p>
                    <p className="text-sm text-tinta-2">{m.pedidos} {m.pedidos === 1 ? "pedido" : "pedidos"}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Todos os pedidos */}
          <section className="mt-6 rounded-[22px] bg-white p-5">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="mr-auto font-display text-xl font-extrabold">Todos os pedidos <span className="preco text-tinta-2">{lista.length}</span></h3>
              <div className="flex max-w-full overflow-x-auto rounded-[12px] bg-loucca-2 p-1 text-base">
                {(["todos", "vendidos", "cancelados", "não pagos"] as const).map((f) => (
                  <button key={f} onClick={() => { setFiltro(f); pag.setPage(1); }}
                    className={`shrink-0 rounded-[9px] px-3 py-1.5 font-semibold first-letter:uppercase transition ${filtro === f ? "bg-white text-jabuticaba" : "text-tinta-2 hover:text-jabuticaba"}`}>{f}</button>
                ))}
              </div>
              <button onClick={() => baixarCsv(lista, periodo)} disabled={!lista.length}
                className="flex items-center gap-2 rounded-[12px] bg-jabuticaba px-4 py-2.5 font-display font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95 disabled:opacity-40">
                <Download className="size-4" /> Baixar planilha
              </button>
            </div>
            {lista.length === 0 ? <Vazio /> : (
              <>
                <ul className="mt-4 space-y-1.5">
                  {pag.items.map((o) => (
                    <li key={o.id} className="flex items-center gap-3 rounded-[14px] bg-loucca px-3 py-2.5 text-base">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-[10px] font-display text-lg font-extrabold ${o.status === "cancelado" ? "bg-loucca-3 text-tinta-2" : "bg-jabuticaba text-white"}`}>{o.tableNumber}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{o.lines.map((l) => `${l.qty}× ${l.name}${l.variant ? ` (${l.variant})` : ""}`).join(", ")}</span>
                        <span className="block text-sm text-tinta-2">
                          {dataHora(o.createdAt)} · Mesa {o.tableNumber}
                          {o.status === "cancelado" && o.cancelReason && <span className="font-semibold text-goiabada"> · {o.cancelReason}</span>}
                          {naoPago(o) && <span className="font-semibold text-goiabada"> · não pagou: {o.unpaidReason}</span>}
                        </span>
                      </span>
                      <span className={`preco font-bold ${vendeu(o) ? "" : "text-tinta-2 line-through"}`}>{brl(o.totalCents)}</span>
                      <span className={`hidden w-24 rounded-[8px] px-2 py-1 text-center text-sm font-semibold sm:block ${vendeu(o) ? "bg-white" : "bg-[#f7dde4] text-goiabada"}`}>{naoPago(o) ? "Não pagou" : STATUS_LABEL[o.status]}</span>
                    </li>
                  ))}
                </ul>
                <Pagination {...pag} />
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

const semNada = (d: Dados) => !d.atual.pedidos && !d.anterior.pedidos && !d.atual.cancelados && !d.anterior.cancelados && !d.atual.naoPagos && !d.anterior.naoPagos;

/** Casa sem venda no período: em vez de uma tela de zeros, o que fazer pra primeira venda chegar. */
function PrimeiraVenda({ periodo, irPara, ver90 }: { periodo: Periodo; irPara?: (aba: "qr" | "cardapio") => void; ver90: () => void }) {
  const passos = [
    { icone: <UtensilsCrossed className="size-6" />, titulo: "Monte o cardápio", texto: "Pratos com foto, preço e opções. É o que a mesa vai ver.", aba: "cardapio" as const },
    { icone: <QrCode className="size-6" />, titulo: "Coloque o QR nas mesas", texto: "Imprima os QR codes ou abra a mesa no tablet.", aba: "qr" as const },
  ];
  return (
    <section className="mt-5 grid gap-3 lg:grid-cols-[1.3fr_1fr]">
      <div className="relative overflow-hidden rounded-[24px] bg-jabuticaba p-7 text-white sm:p-9">
        <Acento className="absolute -right-8 -top-6 w-52 text-jabuticaba-2" />
        <p className="relative text-base text-white/75">{periodo === "hoje" ? "Hoje" : `Nos últimos ${periodo} dias`}</p>
        <p className="relative mt-2 max-w-md font-display text-[clamp(2rem,4vw,2.9rem)] font-extrabold leading-[1.02] tracking-[-0.03em]">A primeira venda ainda vai chegar.</p>
        <p className="relative mt-4 max-w-md text-lg text-white/85">
          Quando uma mesa pedir, aparece aqui quanto entrou, o ticket médio, os pratos campeões e o horário de pico, comparando com o período anterior.
        </p>
        <button onClick={ver90} className="relative mt-6 inline-flex items-center gap-2 rounded-[12px] bg-white/10 px-4 py-2.5 font-display font-bold transition hover:bg-white/20 active:scale-95">
          Ver os últimos 90 dias <ArrowRight className="size-4" />
        </button>
      </div>
      <div className="grid gap-3">
        {passos.map((p) => (
          <button key={p.aba} onClick={() => irPara?.(p.aba)} disabled={!irPara}
            className="group flex items-center gap-4 rounded-[22px] bg-white p-5 text-left transition hover:bg-[#fff3d6] active:scale-[0.99]">
            <span className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-manga text-jabuticaba">{p.icone}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl font-extrabold tracking-[-0.01em]">{p.titulo}</span>
              <span className="mt-0.5 block text-base text-tinta-2">{p.texto}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-tinta-2 transition group-hover:translate-x-1 group-hover:text-jabuticaba" />
          </button>
        ))}
      </div>
    </section>
  );
}

function Vazio() {
  return <p className="mt-4 rounded-[14px] bg-loucca px-4 py-8 text-center text-base text-tinta-2">Nenhum pedido nesse período.</p>;
}

/** Barras verticais. Com muitos dias, os rótulos aparecem salteados. */
function Barras({ serie }: { serie: Dados["serie"] }) {
  const max = Math.max(1, ...serie.map((s) => s.vendidoCents));
  const passo = serie.length > 45 ? 14 : serie.length > 14 ? 7 : serie.length > 12 ? 2 : 1;
  const semana = serie.length <= 7 && serie.every((s) => s.rotulo.includes(" ")); // "seg 21/12" em duas linhas, pra caber no celular
  const total = serie.reduce((s, x) => s + x.vendidoCents, 0);
  if (!total) return <Vazio />;
  return (
    <div className="mt-5">
      <div className="flex h-56 items-end gap-[3px]" role="img" aria-label={`Gráfico de vendas: ${serie.map((s) => `${s.rotulo} ${brl(s.vendidoCents)}`).join(", ")}`}>
        {serie.map((s) => {
          const melhor = s.vendidoCents === max;
          return (
            <div key={s.chave} className="group relative flex h-full flex-1 flex-col justify-end">
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-[8px] bg-jabuticaba px-2.5 py-1.5 text-sm text-white group-hover:block">
                <b>{s.rotulo}</b> · <span className="preco">{brl(s.vendidoCents)}</span> · {s.pedidos} {s.pedidos === 1 ? "pedido" : "pedidos"}
              </span>
              <div className={`min-h-[3px] rounded-t-[6px] transition-colors ${melhor ? "bg-manga" : s.vendidoCents ? "bg-jabuticaba group-hover:bg-jabuticaba-3" : "bg-loucca-2"}`}
                style={{ height: `${(s.vendidoCents / max) * 100}%` }} />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-[3px] text-xs text-tinta-2">
        {serie.map((s, i) => <span key={s.chave} className="flex-1 overflow-visible whitespace-nowrap">{i % passo !== 0 ? "" : semana ? <><span className="block">{s.rotulo.split(" ")[0]}</span>{s.rotulo.split(" ")[1]}</> : s.rotulo}</span>)}
      </div>
    </div>
  );
}

function Pico({ porHora }: { porHora: number[] }) {
  const max = Math.max(1, ...porHora);
  const pico = porHora.indexOf(max);
  // só as horas em que a casa vendeu alguma coisa, de ponta a ponta
  const primeira = porHora.findIndex((v) => v > 0);
  const ultima = 23 - [...porHora].reverse().findIndex((v) => v > 0);
  const horas = Array.from({ length: ultima - primeira + 1 }, (_, k) => primeira + k);
  return (
    <>
      <p className="mt-1 text-base text-tinta-2">O movimento mais forte é das <b className="text-jabuticaba">{pico}h às {pico + 1}h</b>.</p>
      <div className="mt-4 flex h-28 items-end gap-1">
        {horas.map((h) => (
          <div key={h} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${h}h: ${brl(porHora[h])}`}>
            <div className={`w-full rounded-t-[5px] ${h === pico ? "bg-manga" : porHora[h] ? "bg-jabuticaba-3" : "bg-loucca-2"}`} style={{ height: `${Math.max(3, (porHora[h] / max) * 100)}%` }} />
            <span className="text-xs text-tinta-2">{h}</span>
          </div>
        ))}
      </div>
    </>
  );
}
