import { AppShell } from "@/components/AppShell";
import { TotpSetup } from "@/components/TotpSetup";

export default function ConfigurarCodigoPage() {
  return (
    <AppShell active="/perfil">
      <section className="hero">
        <h1>Segunda chave da conta</h1>
        <p>Senha você sabe. Código você tem. Os dois juntos, só você.</p>
      </section>
      <TotpSetup />
    </AppShell>
  );
}
