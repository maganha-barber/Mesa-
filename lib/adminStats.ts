/* Números do painel de admin, calculados a partir dos dados crus do banco. */
import { fimDoTeste, semPagar, situacao, type Situacao } from "./assinatura";
import { PLANOS, precoPlano } from "./planos";

export interface AdminDados {
  restaurants: { id: string; slug: string; name: string; isDemo: boolean; plan: "mesa" | "salao"; billing: "mensal" | "anual"; createdAt: string | null; paidUntil: string | null; billingName: string; billingPhone: string; cupomAte: string | null; cupomDescontoCents: number; suspeita: string | null }[];
  tables: { id: string; restaurantId: string; number: number; token: string }[];
  orders: { restaurantId: string; tableId: string; status: string; totalCents: number; createdAt: string }[];
  members: { restaurantId: string; userId: string; role: string }[];
  emails: Record<string, string>;
  payments: { restaurantId: string; amountCents: number; paidAmountCents: number | null; status: string; paidAt: string | null; createdAt: string; captureMethod: string | null }[];
}

/** Uma conta = pedidos seguidos da mesma mesa sem intervalo maior que 2 horas. */
export const INTERVALO_CONTA_MS = 2 * 3600_000;

export interface MesaStats { id: string; number: number; token: string; contas: number; pedidos: number; faturadoCents: number; ultimoPedido: string | null }
export interface CasaStats {
  id: string; slug: string; name: string; isDemo: boolean; plano: string; billing: string; createdAt: string | null;
  donos: string[]; pagador: string; telefone: string;
  cupomAte: string | null; cupomDescontoCents: number; suspeita: string | null;
  situacao: Situacao; mensalCents: number;
  mesas: MesaStats[]; contas: number; pedidos: number; cancelados: number; faturadoCents: number; ultimoPedido: string | null;
  pagamentos: AdminDados["payments"]; recebidoCents: number;
}

export function calcularAdmin(d: AdminDados) {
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
    return {
      id: r.id, slug: r.slug, name: r.name, isDemo: r.isDemo, plano: PLANOS[r.plan].nome, billing: r.billing, createdAt: r.createdAt,
      donos: d.members.filter((m) => m.restaurantId === r.id).map((m) => d.emails[m.userId] ?? m.userId.slice(0, 8)),
      pagador: r.billingName, telefone: r.billingPhone,
      cupomAte: r.cupomAte, cupomDescontoCents: r.cupomDescontoCents, suspeita: r.suspeita,
      situacao: situacao({ paidUntil: r.paidUntil, testeAte: fimDoTeste(r.createdAt) }), mensalCents: p.porMesCents,
      mesas, contas: mesas.reduce((s, m) => s + m.contas, 0), pedidos: validos.length, cancelados: pedidosCasa.length - validos.length,
      faturadoCents: validos.reduce((s, o) => s + o.totalCents, 0), ultimoPedido: validos.at(-1)?.createdAt ?? null,
      pagamentos, recebidoCents: pagamentos.filter((x) => x.status === "paga").reduce((s, x) => s + (x.paidAmountCents ?? x.amountCents), 0),
    };
  }).sort((a, b) => Number(a.isDemo) - Number(b.isDemo) || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

  const reais = casas.filter((c) => !c.isDemo);
  const emDia = reais.filter((c) => c.situacao.tipo === "ativa" || c.situacao.tipo === "vencendo");
  return {
    casas,
    totais: {
      casas: reais.length,
      pagantes: emDia.length,
      pendentes: reais.filter((c) => semPagar(c.situacao)).length,
      atrasadas: reais.filter((c) => c.situacao.tipo === "atrasada" || (c.situacao.tipo === "bloqueada" && !c.situacao.nuncaPagou)).length,
      mrrCents: emDia.reduce((s, c) => s + c.mensalCents, 0),
      recebidoCents: reais.reduce((s, c) => s + c.recebidoCents, 0),
      pedidos: reais.reduce((s, c) => s + c.pedidos, 0),
      contas: reais.reduce((s, c) => s + c.contas, 0),
      faturadoCents: reais.reduce((s, c) => s + c.faturadoCents, 0),
    },
  };
}
