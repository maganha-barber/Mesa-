import "server-only";
import { createHash } from "node:crypto";

/* O cupom vale uma vez por CPF/CNPJ, por celular e por conta. Guarda só o hash (igual ao da migração 12). */
export const hashDoc = (doc: string) => createHash("sha256").update(`mesai-cupom|doc:${doc}`).digest("hex");
export const hashTel = (tel: string) => createHash("sha256").update(`mesai-cupom|tel:${tel}`).digest("hex");

export const CUPOM_JA_USADO =
  "Esse cupom já foi usado por este CPF/CNPJ, celular ou conta. Ele vale uma vez só por pessoa. Volte na etapa do plano e tire o cupom pra continuar.";

export const hashIp = (ip: string) => createHash("sha256").update(`mesai-cupom|ip:${ip}`).digest("hex");

/** "Tetsuya Sushi 2", "tetsuya-sushi" e "Tetsúya Sushi!" viram a mesma chave (igual à migração 12). */
export function chaveNome(nome: string) {
  return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/[0-9]+$/, "");
}

/** IP de quem chamou (a Vercel põe no x-forwarded-for). */
export function ipDe(req: Request) {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
}
