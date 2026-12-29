import { AppShell } from "@/components/AppShell";
import { LoginForm } from "@/components/LoginForm";

export default function EntrarPage() {
  return (
    <AppShell active="/entrar">
      <section className="hero">
        <h1>Entrar com segurança</h1>
        <p>Senha primeiro, código depois. Como em banco, sem atalho.</p>
      </section>
      <LoginForm />
    </AppShell>
  );
}
