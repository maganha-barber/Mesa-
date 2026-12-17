/* Molde dos e-mails do Mesaí: os do Supabase (gerados por supabase/emails/gerar.ts) e os que o servidor manda (lembretes).
 * Tabelas e estilo inline porque leitor de e-mail ignora CSS moderno. Logo em PNG: Gmail não mostra SVG. */

export const SITE_EMAIL = "https://www.xn--mesa-ypa.com";
const C = { jabuticaba: "#3A1230", jabuticaba2: "#52213F", manga: "#FFB000", goiabada: "#B3284C", louca: "#F6F1F5", louca2: "#EDE2EA", tinta2: "#6B5566" };
const TITULO = "'Gabarito', 'Arial Black', Arial, Helvetica, sans-serif";
const TEXTO = "'Atkinson Hyperlegible Next', 'Atkinson Hyperlegible', Arial, Helvetica, sans-serif";

export interface MoldeEmail {
  /** aparece no <title> e como título grande */
  titulo: string;
  /** frase que o Gmail mostra ao lado do assunto */
  previa: string;
  /** parágrafos (HTML já escapado) */
  texto: string[];
  botao: { texto: string; url: string };
  /** passos numerados opcionais (HTML já escapado) */
  passos?: string[];
  /** caixa de aviso abaixo do botão (HTML já escapado) */
  aviso?: string;
  /** mostra o link por extenso caso o botão não abra */
  linkReserva?: boolean;
  /** por que a pessoa recebeu (HTML já escapado) */
  motivo: string;
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function moldeEmail(m: MoldeEmail) {
  const passos = m.passos?.length ? `
          <tr><td style="padding:8px 0 4px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.louca};border-radius:16px;">
              ${m.passos.map((p, i) => `<tr>
                <td width="52" valign="top" style="padding:${i ? 10 : 18}px 0 ${i === m.passos!.length - 1 ? 18 : 10}px 18px;">
                  <div style="width:30px;height:30px;line-height:30px;border-radius:9px;background:${i === 0 ? C.manga : C.jabuticaba};color:${i === 0 ? C.jabuticaba : "#ffffff"};font-family:${TITULO};font-weight:800;font-size:15px;text-align:center;">${i + 1}</div>
                </td>
                <td valign="middle" style="padding:${i ? 10 : 18}px 18px ${i === m.passos!.length - 1 ? 18 : 10}px 4px;font-family:${TEXTO};font-size:15px;line-height:1.45;color:${C.jabuticaba};">${p}</td>
              </tr>`).join("")}
            </table>
          </td></tr>` : "";

  const aviso = m.aviso ? `
          <tr><td style="padding:22px 0 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
              <td width="6" style="background:${C.manga};border-radius:6px;font-size:0;line-height:0;">&nbsp;</td>
              <td style="padding:4px 0 4px 14px;font-family:${TEXTO};font-size:14px;line-height:1.55;color:${C.tinta2};">${m.aviso}</td>
            </tr></table>
          </td></tr>` : "";

  const reserva = m.linkReserva ? `
          <tr><td style="padding:22px 0 0;font-family:${TEXTO};font-size:13px;line-height:1.5;color:${C.tinta2};">
            Se o botão não abrir, copie este link no navegador:<br>
            <a href="${m.botao.url}" style="color:${C.goiabada};word-break:break-all;">${m.botao.url}</a>
          </td></tr>` : "";

  return `<!DOCTYPE html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(m.titulo)}</title>
<link href="https://fonts.googleapis.com/css2?family=Gabarito:wght@800&family=Atkinson+Hyperlegible+Next:wght@400;700&display=swap" rel="stylesheet">
<style>
  @media (max-width:520px){ .pad{padding-left:24px!important;padding-right:24px!important} .h1{font-size:27px!important} }
  a{color:${C.goiabada}}
</style>
</head>
<body style="margin:0;padding:0;background:${C.louca};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(m.previa)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.louca};">
<tr><td align="center" style="padding:36px 14px 28px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">

    <!-- topo -->
    <tr><td class="pad" style="background:${C.jabuticaba};border-radius:24px 24px 0 0;padding:34px 40px 30px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td valign="middle"><a href="${SITE_EMAIL}" style="text-decoration:none;"><img src="${SITE_EMAIL}/email/logo-branca.png" width="132" height="43" alt="Mesaí" style="display:block;border:0;width:132px;height:auto;"></a></td>
        <td valign="middle" align="right" style="font-family:${TEXTO};font-size:13px;line-height:1.3;color:#d9c7d3;">Cardápio e pedido<br>direto da mesa</td>
      </tr></table>
    </td></tr>
    <tr><td style="background:${C.manga};height:8px;font-size:0;line-height:0;">&nbsp;</td></tr>

    <!-- corpo -->
    <tr><td class="pad" style="background:#ffffff;padding:38px 40px 36px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td class="h1" style="font-family:${TITULO};font-size:31px;line-height:1.1;font-weight:800;letter-spacing:-0.6px;color:${C.jabuticaba};padding:0 0 14px;">${esc(m.titulo)}</td></tr>
        ${m.texto.map((p) => `<tr><td style="font-family:${TEXTO};font-size:17px;line-height:1.55;color:${C.jabuticaba};padding:0 0 14px;">${p}</td></tr>`).join("\n        ")}
        ${passos}
        <tr><td style="padding:18px 0 0;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${C.manga};border-radius:14px;">
            <a href="${m.botao.url}" style="display:inline-block;padding:17px 30px;font-family:${TITULO};font-size:18px;font-weight:800;letter-spacing:-0.2px;color:${C.jabuticaba};text-decoration:none;border-radius:14px;">${esc(m.botao.texto)} &rarr;</a>
          </td></tr></table>
        </td></tr>
        ${aviso}
        ${reserva}
      </table>
    </td></tr>

    <!-- assinatura -->
    <tr><td class="pad" style="background:${C.louca2};border-radius:0 0 24px 24px;padding:22px 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td width="44" valign="middle"><img src="${SITE_EMAIL}/icone-192.png" width="34" height="34" alt="" style="display:block;border:0;border-radius:9px;"></td>
        <td valign="middle" style="font-family:${TEXTO};font-size:14px;line-height:1.4;color:${C.jabuticaba};"><b style="font-family:${TITULO};">Equipe Mesaí</b><br><a href="${SITE_EMAIL}" style="color:${C.goiabada};text-decoration:none;">mesaí.com</a></td>
      </tr></table>
    </td></tr>

    <!-- rodapé -->
    <tr><td style="padding:20px 18px 0;font-family:${TEXTO};font-size:12px;line-height:1.55;color:${C.tinta2};text-align:center;">
      ${m.motivo}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
`;
}
