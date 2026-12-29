"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { DemoNotice, StepProgress } from "@/components/AppShell";
import { safeAuthError } from "@/lib/auth-flow";
import { isSupabaseConfigured, siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { signUpSchema } from "@/lib/validation/schemas";

function strength(password: string): number {
  let score = 0;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return score;
}

export function SignUpForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const score = useMemo(() => strength(password), [password]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = signUpSchema.safeParse({
      fullName, email, password, confirmPassword, acceptTerms,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Confira os dados.");
      return;
    }
    if (!isSupabaseConfigured) {
      router.push("/verificar-email");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.fullName },
        emailRedirectTo: `${siteUrl}/auth/callback`,
      },
    });
    setLoading(false);
    if (authError) {
      setError(safeAuthError(authError.message));
      return;
    }
    router.push(`/verificar-email?email=${encodeURIComponent(parsed.data.email)}`);
  }

  return (
    <section className="sheet">
      <StepProgress current={1} total={4} label="Sua conta" />
      <h2>Crie sua conta</h2>
      <p className="lead">
        Use um e-mail que você acessa de verdade — pode ser Gmail. Vamos
        confirmar ele antes de qualquer coisa.
      </p>
      {!isSupabaseConfigured && <DemoNotice />}
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="fullName">Nome completo</label>
          <input id="fullName" type="text" autoComplete="name"
            placeholder="Seu nome e sobrenome" value={fullName}
            onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" inputMode="email"
            placeholder="voce@gmail.com" value={email}
            onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="password">Crie uma senha forte</label>
          <div className="password-wrap">
            <input id="password" type={show ? "text" : "password"}
              autoComplete="new-password" value={password}
              onChange={(e) => setPassword(e.target.value)} required
              aria-describedby="password-hint" />
            <button type="button" className="password-toggle"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Ocultar senha" : "Mostrar senha"}>
              {show ? "Ocultar" : "Mostrar"}
            </button>
          </div>
          <div className="strength" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i < score ? "on" : undefined} />
            ))}
          </div>
          <p className="hint" id="password-hint">
            Pelo menos 12 caracteres, com maiúscula, minúscula, número e
            símbolo. Nunca reutilize a senha do seu e-mail.
          </p>
        </div>
        <div className="field">
          <label htmlFor="confirmPassword">Repita a senha</label>
          <input id="confirmPassword" type={show ? "text" : "password"}
            autoComplete="new-password" value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)} required />
        </div>
        <label className="switch-row">
          <input type="checkbox" checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)} />
          <span>
            Aceito os termos de uso e entendo que o código de verificação no
            autenticador é obrigatório para acessar meu perfil.
          </span>
        </label>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <button className="btn" type="submit" disabled={loading}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? "Criando conta…" : "Criar conta e confirmar e-mail"}
        </button>
      </form>
      <p className="foot-note">
        Já tem conta? <Link href="/entrar">Entrar</Link>
      </p>
    </section>
  );
}
