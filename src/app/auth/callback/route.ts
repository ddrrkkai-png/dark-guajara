import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Troca o código do link de confirmação por sessão (cookies httpOnly). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  // Redirect apenas para caminhos internos conhecidos — nunca URL externa.
  const safeNext =
    next && ["/perfil", "/configurar-codigo", "/codigo"].includes(next)
      ? next
      : "/configurar-codigo";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
  }
  return NextResponse.redirect(`${origin}/entrar?erro=confirmacao`);
}
