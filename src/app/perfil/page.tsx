import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ProfileForm } from "@/components/ProfileForm";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export default async function PerfilPage() {
  let initialName = "";
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/entrar?next=/perfil");
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      redirect(aal?.nextLevel === "aal2" ? "/codigo" : "/configurar-codigo");
    }
    initialName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : "";
  }
  return (
    <AppShell active="/perfil">
      <section className="hero">
        <h1>Última fase: seu perfil</h1>
        <p>Telefone e endereço certos evitam dor de cabeça depois.</p>
      </section>
      <ProfileForm initialName={initialName} />
    </AppShell>
  );
}
