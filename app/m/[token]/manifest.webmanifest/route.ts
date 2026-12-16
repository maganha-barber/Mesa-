/**
 * Manifest de cada mesa: "Adicionar à tela de início" abre direto nesta mesa, em tela cheia, sem a barra do navegador.
 * Não consulta o banco: o token só vira o endereço de abertura (quem não tem mesa válida vê o aviso da própria página).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = encodeURIComponent(token.slice(0, 80));
  return Response.json({
    id: `/m/${t}`,
    name: "Cardápio da mesa",
    short_name: "Cardápio",
    start_url: `/m/${t}`,
    scope: `/m/${t}`,
    display: "fullscreen",
    display_override: ["fullscreen", "standalone"],
    orientation: "any",
    background_color: "#f6f1f5",
    theme_color: "#3a1230",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-mask.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
