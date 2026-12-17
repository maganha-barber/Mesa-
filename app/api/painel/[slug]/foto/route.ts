import { requirePanelAccess } from "@/lib/auth";
import { handle } from "@/lib/http";
import { limitar } from "@/lib/limite";
import { ApiError, uploadPhoto } from "@/lib/store";

type Ctx = { params: Promise<{ slug: string }> };
const TIPOS = ["image/webp", "image/jpeg", "image/png"];

/** Confere os primeiros bytes do arquivo: o tipo que o navegador diz pode ser mentira. */
function imagemDeVerdade(b: Uint8Array, tipo: string) {
  const comeca = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (tipo === "image/jpeg") return comeca(0xff, 0xd8, 0xff);
  if (tipo === "image/png") return comeca(0x89, 0x50, 0x4e, 0x47);
  if (tipo === "image/webp") return comeca(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
  return false;
}

/** Recebe a foto do prato (o navegador já comprime pra webp) e guarda no Storage da casa. */
export async function POST(req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    const acesso = await requirePanelAccess(slug);
    if (acesso?.isDemo) throw new ApiError("No restaurante de exemplo não dá pra subir foto", 403);
    await limitar(`foto:${slug}`, 150, 3600, "Muitas fotos enviadas nesta hora. Espere um pouco.");
    const form = await req.formData().catch(() => null);
    const file = form?.get("foto");
    if (!(file instanceof File)) throw new ApiError("Mande uma foto");
    if (!TIPOS.includes(file.type)) throw new ApiError("A foto tem que ser JPG, PNG ou WebP");
    if (file.size > 2 * 1024 * 1024) throw new ApiError("Foto grande demais (máximo 2 MB)");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!imagemDeVerdade(bytes, file.type)) throw new ApiError("Esse arquivo não é uma foto JPG, PNG ou WebP");
    return uploadPhoto(slug, bytes, file.type);
  });
}
