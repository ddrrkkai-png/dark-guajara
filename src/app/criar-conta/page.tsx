import { AppShell } from "@/components/AppShell";
import { SignUpForm } from "@/components/SignUpForm";

export default function CriarContaPage() {
  return (
    <AppShell active="/criar-conta">
      <section className="hero">
        <h1>Primeira fase: sua conta</h1>
        <p>Dois minutos agora, tranquilidade depois.</p>
      </section>
      <SignUpForm />
    </AppShell>
  );
}
