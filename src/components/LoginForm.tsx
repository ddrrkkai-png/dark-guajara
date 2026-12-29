"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DemoNotice, StepProgress } from "@/components/AppShell";
import { nextStepAfterLogin, safeAuthError } from "@/lib/auth-flow";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { credentialsSchema } from "@/lib/validation/schemas";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = credentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Confira os dados.");
      return;
    }
    if (!isSupabaseConfigured) {
      router.push("/codigo");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword(
      parsed.data,
    );
    if (authError) {
      setLoading(false);
      setError(safeAuthError(authError.message));
      return;
    }
    router.push(await nextStepAfterLogin());
    router.refresh();
  }

  return (
    <section className="sheet">
      <StepProgress current={1} total={4} label="Entrar" />
      <h2>Que bom te ver de novo</h2>
      <p className="lead">
        Entre com seu e-mail e senha. Na próxima fase pedimos o código do
        autenticador.
      </p>
      {!isSupabaseConfigured && <DemoNotice />}
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input
            id="email" type="email" autoComplete="email" inputMode="email"
            placeholder="voce@gmail.com" value={email}
            onChange={(e) => setEmail(e.target.value)} required
          />
        </div>
        <div className="field">
          <label htmlFor="password">Senha</label>
          <div className="password-wrap">
            <input
              id="password" type={show ? "text" : "password"}
              autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} required
            />
            <button type="button" className="password-toggle"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Ocultar senha" : "Mostrar senha"}>
              {show ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <button className="btn" type="submit" disabled={loading}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? "Conferindo…" : "Continuar"}
        </button>
      </form>
      <p className="foot-note">
        Ainda não tem conta? <Link href="/criar-conta">Criar agora</Link>
      </p>
    </section>
  );
}
