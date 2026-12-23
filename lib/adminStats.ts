/* Números do painel de admin, calculados a partir dos dados crus do banco. */
import type { Cancelamento } from "./cancelamento";
import { semPagar, situacao, testeDaCasa, type Situacao } from "./assinatura";
import { MESA_EXTRA_CENTS, MESES_PAGOS_NO_ANO, PLANOS, precoPlano } from "./planos";

export interface AdminDados {
  restaurants: { id: string; slug: string; name: string; isDemo: boolean; plan: "mesa" | "salao"; billing: "mensal" | "anual"; mesasExtras: number; createdAt: string | null; paidUntil: string | null; cancelaEm: string | null; billingName: string; billingPhone: string; cupomAte: string | null; cupomDescontoCents: number; suspeita: string | null }[];
  tables: { id: string; restaurantId: string; number: number; token: string }[];
  orders: { restaurantId: string; tableId: string; status: string; totalCents: number; createdAt: string }[];
  members: { restaurantId: string; userId: string; role: string }[];
  emails: Record<string, string>;
  payments: { restaurantId: string; amountCents: number; paidAmountCents: number | null; status: string; paidAt: string | null; createdAt: string; captureMethod: string | null }[];
  cancelamentos: Cancelamento[];
}

/** Uma conta = pedidos seguidos da mesma mesa sem intervalo maior que 2 horas. */
export const INTERVALO_CONTA_MS = 2 * 3600_000;

export interface MesaStats { id: string; number: number; token: string; contas: number; pedidos: number; faturadoCents: number; ultimoPedido: string | null }
export interface CasaStats {
  id: string; slug: string; name: string; isDemo: boolean; plano: string; billing: string; createdAt: string | null;
  donos: string[]; pagador: string; telefone: string;
  cupomAte: string | null; cupomDescontoCents: number; suspeita: string | null;
  /** cancelamento em curso ou que encerrou a casa */
  cancelamento: Cancelamento | null;
  situacao: Situacao;
  /** preço de tabela do plano, por mês */
  mensalCents: number;
  /** já fez algum pagamento de verdade (o teste de R$ 1 não conta) */
  jaPagou: boolean;
  /** em dia sem nunca ter pago: liberada pelo admin ou pelo teste de R$ 1 */
  cortesia: boolean;
  /** pedidos das últimas 2 horas */
  pedidosAgora: number;
  mesas: MesaStats[]; contas: number; pedidos: number; cancelados: number; faturadoCents: number; ultimoPedido: string | null;
  pagamentos: AdminDados["payments"]; recebidoCents: number;
}

/** Quanto a casa paga por mês hoje, já com o cupom (que só vale no mensal). */
export const valorPorMes = (c: Pick<CasaStats, "mensalCents" | "billing" | "cupomAte" | "cupomDescontoCents">, agora = Date.now()) =>
  Math.max(0, c.mensalCents - (c.billing === "mensal" && c.cupomAte && Date.parse(c.cupomAte) > agora ? c.cupomDescontoCents : 0));

export const TESTE_CENTS = 100;
export interface PagamentoAdmin { casa: string; slug: string; valorCents: number; paga: boolean; teste: boolean; metodo: string | null; criadoEm: string; pagoEm: string | null }
export interface ContaAdmin { email: string; casas: string[]; admin: boolean }

const mesBR = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);

export function calcularAdmin(d: AdminDados, desde: string, admins: Set<string>, agora = Date.now()) {
  const porCasa = new Map<string, AdminDados["orders"]>();
  for (const o of d.orders) (porCasa.get(o.restaurantId) ?? porCasa.set(o.restaurantId, []).get(o.restaurantId)!).push(o);

  const casas: CasaStats[] = d.restaurants.map((r) => {
    const pedidosCasa = (porCasa.get(r.id) ?? []).slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const validos = pedidosCasa.filter((o) => o.status !== "cancelado");
    const mesas: MesaStats[] = d.tables.filter((t) => t.restaurantId === r.id).sort((a, b) => a.number - b.number).map((t) => {
      const ps = validos.filter((o) => o.tableId === t.id);
      let contas = 0, anterior = -Infinity;
      for (const o of ps) { const at = Date.parse(o.createdAt); if (at - anterior > INTERVALO_CONTA_MS) contas++; anterior = at; }
      return { id: t.id, number: t.number, token: t.token, contas, pedidos: ps.length, faturadoCents: ps.reduce((s, o) => s + o.totalCents, 0), ultimoPedido: ps.at(-1)?.createdAt ?? null };
    });
    const pagamentos = d.payments.filter((p) => p.restaurantId === r.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const p = precoPlano(r.plan, r.billing);
    const s = situacao({ paidUntil: r.paidUntil, cancelaEm: r.cancelaEm, testeAte: testeDaCasa(r.createdAt, r.cupomAte, r.cupomDescontoCents) }, agora);
    const jaPagou = pagamentos.some((x) => x.status === "paga" && x.amountCents > TESTE_CENTS);
    return {
      id: r.id, slug: r.slug, name: r.name, isDemo: r.isDemo, plano: PLANOS[r.plan].nome, billing: r.billing, createdAt: r.createdAt,
      donos: d.members.filter((m) => m.restaurantId === r.id).map((m) => d.emails[m.userId] ?? m.userId.slice(0, 8)),
      pagador: r.billingName, telefone: r.billingPhone,
      cupomAte: r.cupomAte, cupomDescontoCents: r.cupomDescontoCents, suspeita: r.suspeita,
      cancelamento: r.cancelaEm ? d.cancelamentos.find((c) => c.restaurantId === r.id && !c.desfeitoEm) ?? null : null,
      situacao: s, mensalCents: p.porMesCents + (r.plan === "mesa" ? Math.round(r.mesasExtras * MESA_EXTRA_CENTS * (r.billing === "anual" ? MESES_PAGOS_NO_ANO / 12 : 1)) : 0), jaPagou, cortesia: !jaPagou && !semPagar(s) && (s.tipo === "ativa" || s.tipo === "vencendo"),
      pedidosAgora: validos.filter((o) => agora - Date.parse(o.createdAt) < INTERVALO_CONTA_MS).length,
      mesas, contas: mesas.reduce((s, m) => s + m.contas, 0), pedidos: validos.length, cancelados: pedidosCasa.length - validos.length,
      faturadoCents: validos.reduce((s, o) => s + o.totalCents, 0), ultimoPedido: validos.at(-1)?.createdAt ?? null,
      pagamentos, recebidoCents: pagamentos.filter((x) => x.status === "paga").reduce((s, x) => s + (x.paidAmountCents ?? x.amountCents), 0),
    };
  }).sort((a, b) => Number(a.isDemo) - Number(b.isDemo) || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

  const reais = casas.filter((c) => !c.isDemo);
  const emDia = reais.filter((c) => c.situacao.tipo === "ativa" || c.situacao.tipo === "vencendo");
  const pagantes = emDia.filter((c) => c.jaPagou);
  const doPeriodo = (iso: string | null) => !!iso && iso >= desde;
  const nomes = new Map(casas.map((c) => [c.id, c]));
  const pagamentos: PagamentoAdmin[] = d.payments.filter((p) => nomes.has(p.restaurantId)).map((p) => ({
    casa: nomes.get(p.restaurantId)!.name, slug: nomes.get(p.restaurantId)!.slug, valorCents: p.status === "paga" ? p.paidAmountCents ?? p.amountCents : p.amountCents,
    paga: p.status === "paga", teste: p.amountCents <= TESTE_CENTS, metodo: p.captureMethod, criadoEm: p.createdAt, pagoEm: p.paidAt,
  })).sort((a, b) => (b.pagoEm ?? b.criadoEm).localeCompare(a.pagoEm ?? a.criadoEm));
  const pagos = pagamentos.filter((p) => p.paga);
  const devolvidos = d.cancelamentos.filter((c) => c.devolverCents > 0 && c.devolvidoEm);
  const devolvido = (cs: Cancelamento[]) => cs.reduce((s, c) => s + c.devolverCents, 0);
  // os últimos 6 meses, contando o atual
  const [ano, mes] = mesBR(new Date(agora).toISOString()).split("-").map(Number);
  const porMes = Array.from({ length: 6 }, (_, i) => {
    const m = new Date(Date.UTC(ano, mes - 6 + i, 1)).toISOString().slice(0, 7);
    return { mes: m, cents: pagos.filter((p) => p.pagoEm && mesBR(p.pagoEm) === m).reduce((s, p) => s + p.valorCents, 0) - devolvido(devolvidos.filter((c) => mesBR(c.devolvidoEm!) === m)) };
  });
  const contasLogin: ContaAdmin[] = Object.entries(d.emails).map(([id, email]) => ({
    email, admin: admins.has(email.toLowerCase()),
    casas: d.members.filter((m) => m.userId === id).flatMap((m) => nomes.get(m.restaurantId)?.name ?? []),
  })).sort((a, b) => a.casas.length - b.casas.length || a.email.localeCompare(b.email));
  return {
    casas, pagamentos, porMes, contasLogin,
    /** cancelamentos com dinheiro a devolver, o mais antigo primeiro; a casa pode já ter sido apagada */
    devolucoes: d.cancelamentos.filter((c) => c.devolverCents > 0 && !c.devolvidoEm && !c.desfeitoEm).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)),
    totais: {
      casas: reais.length,
      pagantes: pagantes.length,
      cortesias: emDia.length - pagantes.length,
      agora: reais.filter((c) => c.pedidosAgora > 0).length,
      recebidoPeriodoCents: pagos.filter((p) => doPeriodo(p.pagoEm)).reduce((s, p) => s + p.valorCents, 0) - devolvido(devolvidos.filter((c) => doPeriodo(c.devolvidoEm))),
      pendentes: reais.filter((c) => semPagar(c.situacao)).length,
      atrasadas: reais.filter((c) => c.situacao.tipo === "atrasada" || (c.situacao.tipo === "bloqueada" && !c.situacao.nuncaPagou && !c.situacao.cancelou)).length,
      mrrCents: pagantes.reduce((s, c) => s + valorPorMes(c, agora), 0),
      recebidoCents: reais.reduce((s, c) => s + c.recebidoCents, 0) - devolvido(devolvidos),
      pedidos: reais.reduce((s, c) => s + c.pedidos, 0),
      contas: reais.reduce((s, c) => s + c.contas, 0),
      faturadoCents: reais.reduce((s, c) => s + c.faturadoCents, 0),
    },
  };
}
