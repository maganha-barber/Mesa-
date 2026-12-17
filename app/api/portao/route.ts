import { createHash } from "node:crypto";
import { ApiError } from "@/lib/erros";
import { handle } from "@/lib/http";
import { ipDe, limitar } from "@/lib/limite";
import { aparelhoConfiavel, conferirRecaptcha, lembrarAparelho } from "@/lib/recaptchaServer";

/*
 * Portão antes de entrar, criar conta e pedir senha nova: confere o reCAPTCHA e segura quem tenta demais.
 * Cada criar conta e senha nova manda e-mail; um robô disparando isso estoura a cota de e-mail.
 */
const REGRAS = {
  entrar: { ip: [20, 600], email: [10, 600] },  // 20 tentativas por IP em 10 min; 10 na mesma conta
  criar: { ip: [5, 3600], email: [3, 3600] },   // 5 contas por IP por hora
  senha: { ip: [5, 3600], email: [3, 3600] },   // 3 e-mails de senha nova por conta por hora
} as const;

export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    const acao = String(body.acao ?? "") as keyof typeof REGRAS;
    const regra = REGRAS[acao];
    if (!regra) throw new ApiError("Ação desconhecida");
    const email = String(body.email ?? "").trim().toLowerCase().slice(0, 200);
    const msg = acao === "entrar" ? "Muitas tentativas de entrar. Espere 10 minutos." : "Muitos pedidos seguidos. Espere uma hora e tente de novo.";
    await limitar(`portao-${acao}-ip:${ipDe(req)}`, regra.ip[0], regra.ip[1], msg);
    if (email) await limitar(`portao-${acao}-email:${createHash("sha256").update(email).digest("hex")}`, regra.email[0], regra.email[1], msg);
    // aparelho que já passou na caixinha nos últimos 30 dias não precisa marcar de novo
    if (!(await aparelhoConfiavel())) {
      await conferirRecaptcha(body.recaptcha);
      await lembrarAparelho();
    }
    return { ok: true };
  });
}

/** A tela de entrar pergunta se precisa mostrar a caixinha. */
export async function GET() {
  return handle(async () => ({ caixa: !(await aparelhoConfiavel()) }));
}
