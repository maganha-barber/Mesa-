import { handle } from "@/lib/http";
import { getTableView } from "@/lib/store";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return handle(() => getTableView(token));
}
