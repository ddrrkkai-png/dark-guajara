import { createClient } from "@/lib/supabase/client";

/**
 * Decide a próxima fase depois do login com senha:
 * - sem autenticador configurado  -> /configurar-codigo
 * - com autenticador, sessão aal1 -> /codigo (digitar o código)
 * - sessão aal2 (código já validado) -> /perfil
 */
export async function nextStepAfterLogin(): Promise<string> {
  const supabase = createClient();
  const { data: aal } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === "aal2") return "/perfil";
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const hasTotp = (factors?.totp ?? []).some((f) => f.status === "verified");
  if (!hasTotp) return "/configurar-codigo";
  return "/codigo";
}

/** Mensagens seguras: nunca revelar se o e-mail existe ou não. */
export function safeAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "E-mail ou senha incorretos. Confira e tente de novo.";
  if (m.includes("email not confirmed"))
    return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (m.includes("already registered") || m.includes("already exists"))
    return "Se este e-mail ainda não tiver conta, você receberá um link de confirmação. Se já tiver, é só entrar.";
  if (m.includes("invalid totp") || m.includes("invalid code"))
    return "Código incorreto ou expirado. Gere um novo no autenticador.";
  return "Não foi possível concluir agora. Tente novamente em instantes.";
}
