import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { ApiError } from "./erros";

// Confere no Google a caixinha "Não sou um robô" (reCAPTCHA v2). Sem RECAPTCHA_SECRET_KEY fica desligado.
export async function conferirRecaptcha(token: unknown) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return;
  if (typeof token !== "string" || !token) throw new ApiError("Marque a caixinha \"Não sou um robô\".", 403);
  let ok: boolean;
  let codigos: string[] = [];
  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    const j = await res.json();
    ok = !!j.success;
    codigos = j["error-codes"] ?? [];
    if (!ok) console.warn("[recaptcha] barrado", codigos);
  } catch {
    ok = true; // Google fora do ar não pode travar o login
  }
  if (codigos.includes("invalid-input-secret") || codigos.includes("missing-input-secret")) {
    console.error("[recaptcha] RECAPTCHA_SECRET_KEY errada na Vercel: tem que ser a secreta da mesma chave (v2) da NEXT_PUBLIC_RECAPTCHA_SITE_KEY");
    throw new ApiError("A confirmação de robô está mal configurada no site. Avise o suporte do Mesaí.", 503);
  }
  // o código do Google vai junto (não é segredo) pra dar pra saber o que houve sem abrir os logs
  if (!ok) throw new ApiError(`A confirmação de robô não passou. Marque a caixinha de novo. (Google: ${codigos.join(", ") || "sem código"})`, 403);
}

/* ───── Aparelho confiável: passou na caixinha, fica 30 dias sem ela ───── */

const COOKIE = "mesai_humano";
const DIAS = 30;
const assinar = (exp: string) => createHmac("sha256", `mesai-humano|${process.env.RECAPTCHA_SECRET_KEY ?? ""}`).update(exp).digest("base64url");

/** O aparelho já passou na caixinha nos últimos 30 dias? (Sem reCAPTCHA configurado, todo mundo passa.) */
export async function aparelhoConfiavel() {
  if (!process.env.RECAPTCHA_SECRET_KEY) return true;
  const v = (await cookies()).get(COOKIE)?.value ?? "";
  const [exp, sig] = v.split(".");
  if (!exp || !sig || !(Number(exp) > Date.now())) return false;
  const certo = Buffer.from(assinar(exp)), veio = Buffer.from(sig);
  return certo.length === veio.length && timingSafeEqual(certo, veio);
}

/** Marca o aparelho como confiável (cookie assinado, só o servidor lê). */
export async function lembrarAparelho() {
  if (!process.env.RECAPTCHA_SECRET_KEY) return;
  const exp = String(Date.now() + DIAS * 86400_000);
  (await cookies()).set(COOKIE, `${exp}.${assinar(exp)}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: DIAS * 86400 });
}
