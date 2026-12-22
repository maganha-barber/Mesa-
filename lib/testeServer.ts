import "server-only";
import { cookies, headers } from "next/headers";
import { limitar } from "./limite";
import * as memoria from "./store-memoria";
import * as supa from "./store-supabase";
import { hasSupabase } from "./supabaseAdmin";
import { COOKIE_TESTE, HORAS_TESTE, lerTokenDeTeste, sidValido } from "./teste";

/*
 * A casa de exemplo roda na memória, com o que cada visitante fez guardado numa linha só da tabela "guardados".
 * Os pedidos de um não aparecem pro outro, nada disso entra nas tabelas de pedidos das casas, e a linha some sozinha.
 */
const chave = (sid: string) => `teste:${sid}`;
const cofre = () => (hasSupabase() ? supa : memoria);
const MAX_PEDIDOS = 60;

/** É a casa de exemplo? O primeiro dado de cada função é o endereço da casa, o id dela ou o token da mesa. */
export const ehTeste = (a: unknown): a is string => typeof a === "string" && (a === "demo" || a === memoria.ID_DEMO || lerTokenDeTeste(a) !== null);

const ip = async () => ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim() || "sem-ip";

type Guardado = { em: number; banco: memoria.Db };

/** Um de cada vez por visitante: dois toques seguidos não apagam o que o outro acabou de gravar. */
const filas = new Map<string, Promise<unknown>>();

export async function noTeste<T>(alvo: string, fn: (alvo: string) => Promise<T>): Promise<T> {
  const t = lerTokenDeTeste(alvo);
  const doCookie = (await cookies()).get(COOKIE_TESTE)?.value;
  const sid = t?.sid ?? (sidValido(doCookie) ? doCookie : null);
  if (!sid) return rodar(alvo, null, fn);
  const vez = (filas.get(sid) ?? Promise.resolve()).catch(() => {}).then(() => rodar(alvo, sid, fn));
  filas.set(sid, vez);
  try { return await vez; } finally { if (filas.get(sid) === vez) filas.delete(sid); }
}

async function rodar<T>(alvo: string, sid: string | null, fn: (alvo: string) => Promise<T>): Promise<T> {
  const t = lerTokenDeTeste(alvo);
  const salvo = sid ? ((await cofre().lerGuardado(chave(sid))) as Guardado | null) : null;
  const vale = salvo && Date.now() - salvo.em < HORAS_TESTE * 3600_000;
  const banco = vale ? structuredClone(salvo.banco) : memoria.bancoDeTeste();
  // os links das mesas levam o teste junto: o celular que lê o QR entra no mesmo teste
  for (const m of banco.tables) m.token = sid ? `demo-${m.number}~${sid}` : `demo-${m.number}`;
  const antes = JSON.stringify(banco);
  const saida = await memoria.comBanco(banco, () => fn(t ? (sid ? `${t.mesa}~${sid}` : t.mesa) : alvo));
  if (sid && JSON.stringify(banco) !== antes) {
    if (!vale) {
      await limitar(`teste-novo:${await ip()}`, 60, 3600, "Muitos testes seguidos. Espere um pouco e tente de novo.");
    }
    banco.orders = banco.orders.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-MAX_PEDIDOS);
    banco.calls = banco.calls.slice(-MAX_PEDIDOS);
    await cofre().guardar(chave(sid), { em: Date.now(), banco } satisfies Guardado);
  }
  return saida;
}

/** Chave dos limites por mesa. Na casa de exemplo cada visitante tem a sua conta, senão um gasta o limite do outro. */
export async function chaveDaMesa(token: string) {
  const t = lerTokenDeTeste(token);
  if (!t) return token;
  const doCookie = (await cookies()).get(COOKIE_TESTE)?.value;
  return `${t.mesa}~${t.sid ?? (sidValido(doCookie) ? doCookie : await ip())}`;
}

/** Cron diário: apaga os testes parados. */
export const limparTestes = () => cofre().limparGuardados("teste:", new Date(Date.now() - HORAS_TESTE * 3600_000).toISOString());
