import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/auth";

/** Volta do link do e-mail (confirmar conta, trocar senha): troca o código pela sessão e segue pro painel. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/painel";
  // só caminhos do próprio site: "//x" e "/\\x" o navegador trata como outro endereço
  const safeNext = /^\/(?![\/\\])/.test(next) && !/[\r\n]/.test(next) ? next : "/painel";
  if (code) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
  }
  return NextResponse.redirect(new URL("/entrar?erro=link", url.origin));
}
