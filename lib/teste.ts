/* O teste do site (casa de exemplo): cada visitante tem o seu. Roda no navegador e no servidor. */

export const COOKIE_TESTE = "mesai_teste";
/** Horas que um teste parado fica guardado. */
export const HORAS_TESTE = 6;
const SID = /^[a-z0-9]{16}$/;

export const sidValido = (v: unknown): v is string => typeof v === "string" && SID.test(v);

/** "demo-7~abc" → mesa "demo-7" do teste "abc". Token de casa de verdade nunca começa com "demo-" e tem 12 letras. */
export function lerTokenDeTeste(token: string) {
  const m = /^(demo-\d{1,2})(?:~([a-z0-9]{16}))?$/.exec(token);
  return m ? { mesa: m[1], sid: m[2] ?? null } : null;
}

function lerCookie() {
  const v = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE_TESTE}=`))?.split("=")[1];
  return sidValido(v) ? v : null;
}

/**
 * O teste deste navegador. Cookie de sessão, igual em todas as abas e nas duas telas da página inicial, então o pedido feito
 * na mesa aparece na cozinha. `doLink`: veio pelo QR de outro aparelho e entra no mesmo teste.
 */
export function meuTeste(doLink?: string | null) {
  const atual = lerCookie();
  if (atual && (!doLink || doLink === atual)) return atual;
  const sid = doLink ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => (b % 36).toString(36)).join("");
  document.cookie = `${COOKIE_TESTE}=${sid}; path=/; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  return sid;
}

/** Antes de falar com a casa de exemplo, garante que este navegador já tem o teste dele. */
export function prepararTeste(url: string) {
  if (/^\/api\/painel\/demo(?:$|[/?])/.test(url)) meuTeste();
  const token = /^\/api\/mesa\/([^/?]+)/.exec(url)?.[1];
  const t = token && lerTokenDeTeste(decodeURIComponent(token));
  if (t) meuTeste(t.sid);
}

/** O endereço da mesa pra outro aparelho abrir: na casa de exemplo leva o teste junto. */
export function linkDaMesa(token: string) {
  const t = lerTokenDeTeste(token);
  return `${window.location.origin}/m/${t && !t.sid ? `${t.mesa}~${meuTeste()}` : token}`;
}
