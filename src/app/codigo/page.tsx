import { AppShell } from "@/components/AppShell";
import { TotpVerify } from "@/components/TotpVerify";

export default function CodigoPage() {
  return (
    <AppShell active="/perfil">
      <section className="hero">
        <h1>Falta o código</h1>
        <p>Sua senha já foi aceita. Agora prove que o celular é seu.</p>
      </section>
      <TotpVerify />
    </AppShell>
  );
}
