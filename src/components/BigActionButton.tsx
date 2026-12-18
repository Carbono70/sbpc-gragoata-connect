import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

type Tone = "primary" | "accent" | "destructive" | "neutral" | "medical" | "child" | "locate" | "access" | "transport";

type Action = {
  label: string;
  to: string;
  description?: string;
  ariaLabel?: string;
  tone?: Tone;
  icon?: ReactNode;
};

const toneClasses: Record<Tone, string> = {
  primary:
    "bg-primary text-primary-foreground hover:brightness-110 focus-visible:brightness-110",
  accent: "bg-accent text-accent-foreground hover:brightness-95",
  destructive: "bg-destructive text-destructive-foreground hover:brightness-105",
  neutral: "bg-card text-card-foreground border border-border hover:bg-secondary",
  // Variantes paleta da avaliação técnica — fundo + ícone com tom mais escuro.
  // text-card-on-color é um token semântico (branco sobre cor); no modo alto
  // contraste, data-tone faz o fundo virar preto e o texto continua legível.
  medical: "bg-card-medical text-card-on-color hover:brightness-105",
  child: "bg-card-child text-card-on-color hover:brightness-105",
  locate: "bg-card-locate text-card-on-color hover:brightness-105",
  access: "bg-card-access text-card-on-color hover:brightness-105",
  transport: "bg-card-transport text-card-on-color hover:brightness-105",
};

const iconBgClasses: Record<Tone, string> = {
  primary: "bg-black/15",
  accent: "bg-black/10",
  destructive: "bg-black/15",
  neutral: "bg-secondary",
  medical: "bg-card-medical-icon",
  child: "bg-card-child-icon",
  locate: "bg-card-locate-icon",
  access: "bg-card-access-icon",
  transport: "bg-card-transport-icon",
};

// Tons que precisam ser tratados como "card colorido" no modo alto contraste.
// Marcamos com data-tone para que o CSS de acessibilidade aplique fundo preto
// + texto branco sem precisar enumerar cada classe utilitária.
const dataToneByTone: Partial<Record<Tone, string>> = {
  medical: "medical",
  child: "child",
  locate: "locate",
  access: "access",
  transport: "transport",
};

export function BigActionButton({ label, to, description, ariaLabel, tone = "neutral", icon }: Action) {
  return (
    <Link
      to={to}
      aria-label={ariaLabel ?? label}
      data-tone={dataToneByTone[tone]}
      className={`group flex min-h-[88px] w-full items-center gap-4 rounded-2xl px-5 py-5 text-left shadow-sm transition focus-visible:scale-[1.01] active:scale-[0.99] ${toneClasses[tone]}`}
    >
      {icon ? (
        <span
          aria-hidden="true"
          className={`flex size-12 shrink-0 items-center justify-center rounded-xl text-current ${iconBgClasses[tone]}`}
        >
          {icon}
        </span>
      ) : null}
      <span className="flex flex-col">
        <span className="text-lg font-semibold leading-tight">{label}</span>
        {description ? (
          <span className="mt-1 text-sm opacity-90">{description}</span>
        ) : null}
      </span>
      <span aria-hidden="true" className="ml-auto text-2xl leading-none opacity-70 group-hover:translate-x-0.5 transition">
        →
      </span>
    </Link>
  );
}

