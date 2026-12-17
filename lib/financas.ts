/**
 * Finanças do painel: soma os pedidos de um período e compara com o mesmo trecho logo antes
 * (hoje até agora × ontem até a mesma hora; últimos 7 dias × os 7 anteriores…).
 * Pedido cancelado e conta fechada sem pagamento não contam como venda, mas aparecem separados.
 */
import type { Order } from "./types";

export const PERIODOS = ["hoje", "7", "30", "90"] as const;
export type Periodo = (typeof PERIODOS)[number];
export const NOME_PERIODO: Record<Periodo, string> = { hoje: "Hoje", "7": "7 dias", "30": "30 dias", "90": "90 dias" };
export const COMPARA_COM: Record<Periodo, string> = { hoje: "ontem até esta hora", "7": "os 7 dias antes", "30": "os 30 dias antes", "90": "os 90 dias antes" };

/** O restaurante está no Brasil: o dia vira à meia-noite de Brasília (UTC−3, sem horário de verão). */
const FUSO_MS = -3 * 3600_000;
const DIA_MS = 86_400_000;
const local = (ms: number) => new Date(ms + FUSO_MS); // ler com getUTC*
export const diaLocal = (ms: number) => local(ms).toISOString().slice(0, 10);

export function janela(p: Periodo, agora = Date.now()) {
  const meiaNoite = Math.floor((agora + FUSO_MS) / DIA_MS) * DIA_MS - FUSO_MS;
  const inicio = p === "hoje" ? meiaNoite : meiaNoite - (Number(p) - 1) * DIA_MS;
  const dur = p === "hoje" ? DIA_MS : Number(p) * DIA_MS;
  return { inicio, fim: agora, antesInicio: inicio - dur, antesFim: agora - dur };
}

export interface Totais { vendidoCents: number; pedidos: number; ticketCents: number; itens: number; cancelados: number; canceladoCents: number; naoPagos: number; naoPagoCents: number }
export interface Financas {
  periodo: Periodo;
  inicio: string;
  atual: Totais;
  anterior: Totais;
  taxaPct: number;
  /** barras: por hora (hoje) ou por dia */
  serie: { rotulo: string; chave: string; vendidoCents: number; pedidos: number }[];
  porHora: number[]; // vendido por hora do dia, 0–23
  porDiaSemana: number[]; // vendido por dia da semana, dom=0
  pratos: { nome: string; qtd: number; vendidoCents: number }[];
  mesas: { numero: number; pedidos: number; vendidoCents: number }[];
  pedidos: Order[];
}

/** Entrou dinheiro: nem cancelado nem conta fechada sem pagamento. */
export const vendeu = (o: Order) => o.status !== "cancelado" && !o.unpaidReason;
export const naoPago = (o: Order) => o.status !== "cancelado" && !!o.unpaidReason;

function totais(os: Order[]): Totais {
  const ok = os.filter(vendeu);
  const np = os.filter(naoPago);
  const canc = os.filter((o) => o.status === "cancelado");
  const vendido = ok.reduce((s, o) => s + o.totalCents, 0);
  return {
    vendidoCents: vendido,
    pedidos: ok.length,
    ticketCents: ok.length ? Math.round(vendido / ok.length) : 0,
    itens: ok.reduce((s, o) => s + o.lines.reduce((n, l) => n + l.qty, 0), 0),
    cancelados: canc.length,
    canceladoCents: canc.reduce((s, o) => s + o.totalCents, 0),
    naoPagos: np.length,
    naoPagoCents: np.reduce((s, o) => s + o.totalCents, 0),
  };
}

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export function calcularFinancas(todos: Order[], periodo: Periodo, taxaPct: number, agora = Date.now()): Financas {
  const j = janela(periodo, agora);
  const t = (o: Order) => Date.parse(o.createdAt);
  const atuais = todos.filter((o) => t(o) >= j.inicio && t(o) <= j.fim).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const antes = todos.filter((o) => t(o) >= j.antesInicio && t(o) <= j.antesFim);
  const vendidos = atuais.filter(vendeu);

  // Série do gráfico: hoje por hora; senão um ponto por dia (todos os dias, mesmo sem venda).
  const serie: Financas["serie"] = [];
  if (periodo === "hoje") {
    const horaAgora = local(agora).getUTCHours();
    for (let h = 0; h <= horaAgora; h++) serie.push({ chave: String(h), rotulo: `${h}h`, vendidoCents: 0, pedidos: 0 });
    for (const o of vendidos) { const s = serie[local(t(o)).getUTCHours()]; if (s) { s.vendidoCents += o.totalCents; s.pedidos++; } }
  } else {
    const idx = new Map<string, number>();
    for (let d = j.inicio; d <= j.fim; d += DIA_MS) {
      const dl = local(d);
      const chave = diaLocal(d);
      idx.set(chave, serie.length);
      serie.push({ chave, rotulo: `${SEMANA[dl.getUTCDay()]} ${dl.getUTCDate()}/${dl.getUTCMonth() + 1}`, vendidoCents: 0, pedidos: 0 });
    }
    for (const o of vendidos) { const i = idx.get(diaLocal(t(o))); if (i !== undefined) { serie[i].vendidoCents += o.totalCents; serie[i].pedidos++; } }
  }

  const porHora = Array(24).fill(0) as number[];
  const porDiaSemana = Array(7).fill(0) as number[];
  const pratos = new Map<string, { nome: string; qtd: number; vendidoCents: number }>();
  const mesas = new Map<number, { numero: number; pedidos: number; vendidoCents: number }>();
  for (const o of vendidos) {
    const d = local(t(o));
    porHora[d.getUTCHours()] += o.totalCents;
    porDiaSemana[d.getUTCDay()] += o.totalCents;
    const m = mesas.get(o.tableNumber) ?? { numero: o.tableNumber, pedidos: 0, vendidoCents: 0 };
    m.pedidos++; m.vendidoCents += o.totalCents; mesas.set(o.tableNumber, m);
    for (const l of o.lines) {
      const p = pratos.get(l.name) ?? { nome: l.name, qtd: 0, vendidoCents: 0 };
      p.qtd += l.qty; p.vendidoCents += l.qty * l.priceCents; pratos.set(l.name, p);
    }
  }

  return {
    periodo, inicio: new Date(j.inicio).toISOString(),
    atual: totais(atuais), anterior: totais(antes), taxaPct,
    serie, porHora, porDiaSemana,
    pratos: [...pratos.values()].sort((a, b) => b.vendidoCents - a.vendidoCents).slice(0, 10),
    mesas: [...mesas.values()].sort((a, b) => b.vendidoCents - a.vendidoCents),
    pedidos: atuais.slice(0, 3000),
  };
}
