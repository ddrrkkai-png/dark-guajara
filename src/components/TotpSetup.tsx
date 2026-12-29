"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { DemoNotice, StepProgress } from "@/components/AppShell";
import { safeAuthError } from "@/lib/auth-flow";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { totpCodeSchema } from "@/lib/validation/schemas";

export function TotpSetup() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      // Remove fatores não verificados antigos para não acumular lixo.
      const { data: factors } = await supabase.auth.mfa.listFactors();
      for (const f of factors?.all ?? []) {
        if (f.factor_type === "totp" && f.status !== "verified") {
          await supabase.auth.mfa.unenroll({ factorId: f.id });
        }
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Guajará",
      });
      if (cancelled) return;
      if (enrollError || !data) {
        setError("Não foi possível gerar o código agora. Entre de novo e tente outra vez.");
        return;
      }
      setFactorId(data.id);
      setQr(data.totp.qr_code);
      setSecret(data.totp.secret);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!totpCodeSchema.safeParse(code).success) {
      setError("O código tem 6 números.");
      return;
    }
    if (!isSupabaseConfigured) {
      router.push("/perfil");
      return;
    }
    if (!factorId) {
      setError("Aguarde o QR carregar.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code,
    });
    setLoading(false);
    if (verifyError) {
      setError(safeAuthError(verifyError.message));
      return;
    }
    router.push("/perfil");
    router.refresh();
  }

  return (
    <section className="sheet">
      <StepProgress current={3} total={4} label="Código" />
      <h2>Ative o código de verificação</h2>
      <p className="lead">
        Abra um aplicativo autenticador no celular (Google Authenticator,
        Microsoft Authenticator ou similar), escaneie o QR e digite o código
        de 6 números. Sem esse código, ninguém entra no seu perfil — nem com
        a sua senha.
      </p>
      {!isSupabaseConfigured && <DemoNotice />}
      {isSupabaseConfigured && (
        <>
          <div className="qr-box">
            {qr ? (
              // QR gerado pelo Supabase Auth para este usuário.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="QR para configurar o autenticador" />
            ) : (
              <span className="spinner" aria-label="Gerando QR" />
            )}
          </div>
          {secret && (
            <>
              <p className="hint" style={{ textAlign: "center", marginTop: 12 }}>
                Sem câmera? Digite esta chave no autenticador:
              </p>
              <div className="secret-key">{secret}</div>
            </>
          )}
        </>
      )}
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="code">Código de 6 números</label>
          <input
            id="code" type="text" inputMode="numeric" autoComplete="one-time-code"
            placeholder="000000" maxLength={6} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            style={{ textAlign: "center", fontSize: 24, letterSpacing: 8, fontWeight: 800 }}
            required
          />
        </div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <button className="btn" type="submit" disabled={loading}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? "Validando…" : "Ativar e ir para o perfil"}
        </button>
      </form>
      <p className="foot-note">
        Guarde o autenticador com cuidado: ele é a segunda chave da sua conta.
      </p>
    </section>
  );
}
