import Link from "next/link";
import { AppShell, StepProgress } from "@/components/AppShell";

export default async function VerificarEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  return (
    <AppShell active="/criar-conta">
      <section className="hero">
        <h1>Confirme seu e-mail</h1>
        <p>É a prova de que a caixa de entrada é sua mesmo.</p>
      </section>
      <section className="sheet">
        <StepProgress current={2} total={4} label="E-mail" />
        <h2>Abra sua caixa de entrada</h2>
        <p className="lead">
          Enviamos um link de confirmação
          {email ? (
            <>
              {" "}para <strong>{email}</strong>
            </>
          ) : (
            " para o e-mail cadastrado"
          )}
          . Toque no link e volte para cá: a próxima fase é o código de
          verificação no autenticador.
        </p>
        <div className="alert alert-ok" role="note">
          Não chegou em 2 minutos? Confira spam/lixo eletrônico e se o
          endereço foi digitado certo.
        </div>
        <Link className="btn" href="/entrar">
          Já confirmei, quero entrar
        </Link>
        <p className="foot-note">
          Nunca compartilhe o link de confirmação. Ninguém da equipe pede
          sua senha ou seu código.
        </p>
      </section>
    </AppShell>
  );
}
