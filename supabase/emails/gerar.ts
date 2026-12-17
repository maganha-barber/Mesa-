/* Gera os modelos de e-mail do Supabase a partir do molde (lib/emailLayout.ts).
 * Rode: npx tsx supabase/emails/gerar.ts — depois cole cada .html em Authentication → Emails no Supabase. */
import fs from "node:fs";
import path from "node:path";
import { moldeEmail } from "../../lib/emailLayout";

const URL = "{{ .ConfirmationURL }}";
const MOTIVO = "Este e-mail foi enviado para {{ .Email }} porque alguém usou este endereço no Mesaí. Se não foi você, pode ignorar.";

const modelos: Record<string, { assunto: string; html: string }> = {
  "confirmar-cadastro": {
    assunto: "Confirme seu e-mail no Mesaí",
    html: moldeEmail({
      titulo: "Confirme o seu e-mail",
      previa: "Falta um clique pra criar a conta da sua casa no Mesaí.",
      texto: ["Que bom ter você no Mesaí! Falta só confirmar este e-mail pra criar a conta da sua casa."],
      passos: ["<b>Confirme o e-mail</b> no botão abaixo.", "<b>Cadastre a casa:</b> nome do restaurante e quantas mesas.", "<b>Imprima as plaquinhas</b> com o QR de cada mesa e monte o cardápio."],
      botao: { texto: "Confirmar meu e-mail", url: URL },
      aviso: "O link vale por 24 horas. Depois disso, é só pedir outro na tela de entrar.",
      linkReserva: true,
      motivo: MOTIVO,
    }),
  },
  "link-de-acesso": {
    assunto: "Seu link pra entrar no Mesaí",
    html: moldeEmail({
      titulo: "Seu link pra entrar",
      previa: "Entre no painel do Mesaí sem digitar a senha.",
      texto: ["Toque no botão pra entrar no painel do Mesaí sem digitar a senha."],
      botao: { texto: "Entrar no painel", url: URL },
      aviso: "O link vale por 1 hora e só funciona uma vez. Se não foi você que pediu, ninguém entra sem ele: pode ignorar este e-mail.",
      linkReserva: true,
      motivo: MOTIVO,
    }),
  },
  "redefinir-senha": {
    assunto: "Criar uma senha nova no Mesaí",
    html: moldeEmail({
      titulo: "Criar uma senha nova",
      previa: "Toque no botão e escolha a senha nova da sua conta.",
      texto: ["Recebemos um pedido pra trocar a senha da sua conta no Mesaí. Toque no botão e escolha a senha nova."],
      botao: { texto: "Criar senha nova", url: URL },
      aviso: "O link vale por 1 hora. Se não foi você que pediu, sua senha continua a mesma: pode ignorar este e-mail.",
      linkReserva: true,
      motivo: MOTIVO,
    }),
  },
  "trocar-email": {
    assunto: "Confirme o e-mail novo no Mesaí",
    html: moldeEmail({
      titulo: "Confirme o e-mail novo",
      previa: "Confirme pra passar a entrar no Mesaí com o endereço novo.",
      texto: ["Pediram pra trocar o e-mail da conta do Mesaí de <b>{{ .Email }}</b> para <b>{{ .NewEmail }}</b>.", "Confirme pra passar a entrar com o endereço novo."],
      botao: { texto: "Confirmar e-mail novo", url: URL },
      aviso: "Se não foi você que pediu a troca, não confirme e troque sua senha.",
      linkReserva: true,
      motivo: MOTIVO,
    }),
  },
};

const pasta = path.resolve("supabase/emails");
const assuntos: string[] = [];
for (const [nome, m] of Object.entries(modelos)) {
  fs.writeFileSync(path.join(pasta, `${nome}.html`), m.html);
  assuntos.push(`${nome}: ${m.assunto}`);
}
fs.writeFileSync(path.join(pasta, "ASSUNTOS.txt"), assuntos.join("\n") + "\n");
console.log(assuntos.join("\n"));
