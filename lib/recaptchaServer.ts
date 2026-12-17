import "server-only";
import { ApiError } from "./erros";

// Confere no Google a caixinha "Não sou um robô" (reCAPTCHA v2). Sem RECAPTCHA_SECRET_KEY fica desligado.
export async function conferirRecaptcha(token: unknown) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return;
  if (typeof token !== "string" || !token) throw new ApiError("Marque a caixinha \"Não sou um robô\".", 403);
  let ok: boolean;
  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    const j = await res.json();
    ok = !!j.success;
    if (!ok) console.warn("[recaptcha] barrado", j["error-codes"]);
  } catch {
    ok = true; // Google fora do ar não pode travar o login
  }
  if (!ok) throw new ApiError("A confirmação de robô expirou. Marque a caixinha de novo.", 403);
}
