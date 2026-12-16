import { requirePanelAccess } from "@/lib/auth";
import { handle } from "@/lib/http";
import { ApiError, uploadPhoto } from "@/lib/store";

type Ctx = { params: Promise<{ slug: string }> };
const TIPOS = ["image/webp", "image/jpeg", "image/png"];

/** Recebe a foto do prato (o navegador já comprime pra webp) e guarda no Storage da casa. */
export async function POST(req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    const acesso = await requirePanelAccess(slug);
    if (acesso?.isDemo) throw new ApiError("No restaurante de exemplo não dá pra subir foto", 403);
    const form = await req.formData().catch(() => null);
    const file = form?.get("foto");
    if (!(file instanceof File)) throw new ApiError("Mande uma foto");
    if (!TIPOS.includes(file.type)) throw new ApiError("A foto tem que ser JPG, PNG ou WebP");
    if (file.size > 2 * 1024 * 1024) throw new ApiError("Foto grande demais (máximo 2 MB)");
    return uploadPhoto(slug, new Uint8Array(await file.arrayBuffer()), file.type);
  });
}
