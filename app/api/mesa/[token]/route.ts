import { ApiError } from "@/lib/erros";
import { handle } from "@/lib/http";
import { validPessoas } from "@/lib/regras";
import { entrarNoRodizio, getTableView, setTablePeopleByToken } from "@/lib/store";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return handle(() => getTableView(token));
}

/** O cliente diz quantas pessoas estão na mesa (entra no couvert) ou entra no rodízio com N pessoas. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    if (body.action === "rodizio") return entrarNoRodizio(token, validPessoas(body.people));
    if (body.action !== "pessoas") throw new ApiError("Ação inválida");
    await setTablePeopleByToken(token, validPessoas(body.people));
    return { ok: true };
  });
}
