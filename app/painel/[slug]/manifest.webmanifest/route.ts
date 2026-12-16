/** Manifest do painel de cada casa: o tablet da cozinha instala e abre direto no painel, sem a barra do navegador. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = encodeURIComponent(slug.slice(0, 80));
  return Response.json({
    id: `/painel/${s}`,
    name: "Painel Mesaí",
    short_name: "Cozinha",
    start_url: `/painel/${s}`,
    scope: `/painel/${s}`,
    display: "standalone",
    orientation: "any",
    background_color: "#3a1230",
    theme_color: "#3a1230",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-mask.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
