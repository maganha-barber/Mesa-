import "server-only";
import { soNumeros, telefoneValido } from "./documento";
import { ApiError } from "./erros";
import { limparFonte, type LeadInput } from "./leads";

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function validLead(b: Record<string, unknown>): LeadInput {
  const nome = texto(b.nome, 80);
  if (nome.length < 2) throw new ApiError("Escreva o seu nome");
  const telefone = soNumeros(texto(b.telefone, 30));
  if (!telefoneValido(telefone)) throw new ApiError("WhatsApp com DDD, ex.: (11) 98765-4321");
  const restaurante = texto(b.restaurante, 80);
  if (restaurante.length < 2) throw new ApiError("Escreva o nome do restaurante");
  return { nome, telefone, restaurante, cidade: texto(b.cidade, 60), fonte: limparFonte(b.fonte), campanha: limparFonte(b.campanha) };
}
