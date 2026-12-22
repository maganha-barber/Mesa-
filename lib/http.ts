import "server-only";
import { NextResponse } from "next/server";
import { ApiError } from "./erros";

/** O que veio no pedido. Vazio, quebrado ou que não é objeto vira {}, e cada rota recusa com a mensagem dela. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function corpo(req: Request): Promise<Record<string, any>> {
  const b = await req.json().catch(() => null);
  return b && typeof b === "object" && !Array.isArray(b) ? b : {};
}

export async function handle<T>(fn: () => Promise<T>) {
  try {
    const data = await fn();
    return NextResponse.json(data ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Erro inesperado" }, { status: 500 });
  }
}
