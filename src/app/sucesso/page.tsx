import Link from "next/link";
import { AppShell } from "@/components/AppShell";

export default function SucessoPage() {
  return (
    <AppShell active="/perfil">
      <section className="hero">
        <h1>Conta pronta e protegida</h1>
        <p>Senha, e-mail confirmado, código no autenticador e endereço catalogado.</p>
      </section>
      <section className="sheet center">
        <div className="success-badge" aria-hidden="true">✓</div>
        <h2>Tudo certo por aqui</h2>
        <p className="lead">
          Se o seu endereço foi enviado para revisão, ele só passa a valer
          depois da conferência. Você pode atualizar telefone e endereço
          quando precisar — sempre com o código de verificação.
        </p>
        <Link className="btn" href="/perfil">
          Ver meu perfil
        </Link>
        <Link className="btn btn-ghost" href="/">
          Voltar ao início
        </Link>
      </section>
    </AppShell>
  );
}
