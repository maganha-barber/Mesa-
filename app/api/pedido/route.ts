import { handle } from "@/lib/http";
import { placeOrder } from "@/lib/store";

export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    return placeOrder(String(body.token ?? ""), body.lines);
  });
}
