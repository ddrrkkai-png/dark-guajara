import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { CATALOG_META } from "@/lib/catalog";

export default function HomePage() {
  return (
    <AppShell active="/">
      <section className="hero">
        <h1>
          Sua conta, protegida como <em>cofre</em>.
        </h1>
        <p>
          E-mail e senha, confirmação na caixa de entrada e código de
          verificação no celular. Depois, seu endereço de Guajará-Mirim
          escolhido na lista oficial — sem texto solto, sem achismo.
        </p>
        <div className="trust-row" aria-label="Camadas de proteção">
          <span className="trust-chip">Senha forte</span>
          <span className="trust-chip">E-mail confirmado</span>
          <span className="trust-chip">Código no autenticador</span>
          <span className="trust-chip">Dados isolados por usuário</span>
        </div>
      </section>

      <section className="sheet">
        <h2>Comece em fases, sem pressa</h2>
        <p className="lead">
          São 4 etapas curtas: conta, confirmação do e-mail, código de
          verificação e perfil com telefone e endereço. O catálogo já traz{" "}
          {CATALOG_META.neighborhoodCount} localidades e{" "}
          {CATALOG_META.streetPairCount} combinações de bairro e rua de
          Guajará-Mirim, do cadastro oficial do IBGE (Censo 2022).
        </p>
        <Link className="btn" href="/criar-conta">
          Criar minha conta
        </Link>
        <Link className="btn btn-ghost" href="/entrar">
          Já tenho conta
        </Link>
        <p className="foot-note">
          Instale na tela inicial pelo menu do navegador para usar como
          aplicativo, em tela cheia.
        </p>
      </section>
    </AppShell>
  );
}
