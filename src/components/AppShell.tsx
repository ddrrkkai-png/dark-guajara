import Link from "next/link";
import type { ReactNode } from "react";

export function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">G</div>
      <div>
        <div className="brand-name">Guajará</div>
        <div className="brand-sub">Guajará-Mirim · Rondônia</div>
      </div>
    </div>
  );
}

const NAV = [
  { href: "/", label: "Início", icon: "⌂" },
  { href: "/entrar", label: "Entrar", icon: "⬢" },
  { href: "/criar-conta", label: "Conta", icon: "＋" },
  { href: "/perfil", label: "Perfil", icon: "◎" },
];

export function AppShell({
  children,
  active,
}: {
  children: ReactNode;
  active: string;
}) {
  return (
    <main className="phone">
      <Brand />
      {children}
      <nav className="bottom-nav" aria-label="Navegação principal">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={active === item.href ? "active" : undefined}
            aria-current={active === item.href ? "page" : undefined}
          >
            <span className="nav-icon" aria-hidden="true">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}

export function StepProgress({
  current,
  total,
  label,
}: {
  current: number;
  total: number;
  label: string;
}) {
  return (
    <div className="steps" aria-label={`Etapa ${current} de ${total}: ${label}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`step-dot${i < current ? " done" : ""}`} />
      ))}
      <span className="step-label">
        {current}/{total} · {label}
      </span>
    </div>
  );
}

export function DemoNotice() {
  return (
    <div className="alert alert-warn" role="note">
      Pré-visualização das telas: o Supabase ainda não foi conectado, então
      nenhuma conta real é criada e nada é salvo. Conecte as variáveis do
      README para ativar o login de verdade.
    </div>
  );
}
