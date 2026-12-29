"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { DemoNotice, StepProgress } from "@/components/AppShell";
import { safeAuthError } from "@/lib/auth-flow";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

export function TotpVerify() {
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  function setDigit(index: number, value: string) {
    const clean = value.replace(/\D/g, "");
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split("");
      setDigits([...next, ...Array(6 - next.length).fill("")]);
      inputs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) inputs.current[index + 1]?.focus();
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const code = digits.join("");
    if (code.length !== 6) {
      setError("Digite os 6 números do autenticador.");
      return;
    }
    if (!isSupabaseConfigured) {
      router.push("/perfil");
      return;
    }
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const factor = (factors?.totp ?? []).find((f) => f.status === "verified");
    if (!factor) {
      setLoading(false);
      router.push("/configurar-codigo");
      return;
    }
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code,
    });
    setLoading(false);
    if (verifyError) {
      setError(safeAuthError(verifyError.message));
      setDigits(Array(6).fill(""));
      inputs.current[0]?.focus();
      return;
    }
    router.push("/perfil");
    router.refresh();
  }

  return (
    <section className="sheet">
      <StepProgress current={3} total={4} label="Código" />
      <h2>Digite o código</h2>
      <p className="lead">
        Abra o autenticador e informe o código atual da conta Guajará. Ele
        muda a cada 30 segundos.
      </p>
      {!isSupabaseConfigured && <DemoNotice />}
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label id="otp-label">Código de verificação</label>
          <div className="otp-row" role="group" aria-labelledby="otp-label">
            {digits.map((digit, i) => (
              <input
                key={i}
                ref={(el) => {
                  inputs.current[i] = el;
                }}
                type="text" inputMode="numeric"
                autoComplete={i === 0 ? "one-time-code" : "off"}
                aria-label={`Número ${i + 1} do código`}
                value={digit}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !digits[i] && i > 0) {
                    inputs.current[i - 1]?.focus();
                  }
                }}
              />
            ))}
          </div>
        </div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <button className="btn" type="submit" disabled={loading}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? "Validando…" : "Confirmar código"}
        </button>
      </form>
      <p className="foot-note">
        Perdeu o autenticador? Por segurança, a recuperação exige confirmar
        sua identidade de novo — fale com o suporte.
      </p>
    </section>
  );
}
