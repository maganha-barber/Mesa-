import { handle } from "@/lib/http";
import { callWaiter } from "@/lib/store";

export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    return callWaiter(String(body.token ?? ""), body.type);
  });
}
