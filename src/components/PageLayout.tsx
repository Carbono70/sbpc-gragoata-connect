import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Home } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

export type PageTone =
  | "default"
  | "medical"
  | "child"
  | "access"
  | "transport";

const headerToneClasses: Record<PageTone, string> = {
  default: "bg-institutional",
  medical: "bg-card-medical text-card-on-color",
  child: "bg-card-child text-card-on-color",
  access: "bg-card-access text-card-on-color",
  transport: "bg-card-transport text-card-on-color",
};

const headerLinkHover: Record<PageTone, string> = {
  default: "hover:bg-primary/10 focus-visible:bg-primary/10",
  medical: "hover:bg-white/15 focus-visible:bg-white/15",
  child: "hover:bg-white/15 focus-visible:bg-white/15",
  access: "hover:bg-white/15 focus-visible:bg-white/15",
  transport: "hover:bg-white/15 focus-visible:bg-white/15",
};

const dataToneAttr: Partial<Record<PageTone, string>> = {
  medical: "medical",
  child: "child",
  access: "access",
  transport: "transport",
};

export function PageLayout({
  title,
  intro,
  children,
  tone = "default",
}: {
  title: string;
  intro?: string;
  children: ReactNode;
  tone?: PageTone;
}) {
  const router = useRouter();
  const [canGoBack, setCanGoBack] = useState(false);

  useEffect(() => {
    try {
      setCanGoBack(typeof window !== "undefined" && window.history.length > 1);
    } catch {
      setCanGoBack(false);
    }
  }, []);

  const hoverCls = headerLinkHover[tone];

  return (
    <div className="min-h-dvh bg-background flex flex-col overflow-x-hidden">
      <a href="#conteudo" className="skip-link">Pular para o conteúdo</a>
      <header
        data-tone={dataToneAttr[tone]}
        className={headerToneClasses[tone]}
      >
        <div className="mx-auto w-full max-w-3xl px-4 py-4 flex items-center gap-2">
          {canGoBack ? (
            <button
              type="button"
              onClick={() => router.history.back()}
              aria-label="Voltar para a tela anterior"
              className={`inline-flex items-center gap-2 rounded-lg px-2 py-2 -ml-2 ${hoverCls}`}
            >
              <ArrowLeft size={20} aria-hidden="true" />
              <span className="text-sm font-medium hidden sm:inline">Voltar</span>
            </button>
          ) : null}
          <Link
            to="/"
            aria-label="Ir para a tela inicial"
            className={`inline-flex items-center gap-2 rounded-lg px-2 py-2 ${canGoBack ? "" : "-ml-2"} ${hoverCls}`}
          >
            <Home size={20} aria-hidden="true" />
            <span className="text-sm font-medium hidden sm:inline">Início</span>
          </Link>
          <div className="ml-2 flex flex-col leading-tight min-w-0">
            <span className="text-[11px] uppercase tracking-widest opacity-80">SBPC 2026 · UFF</span>
            <span className="text-base font-semibold truncate">{title}</span>
          </div>
        </div>
      </header>

      <main id="conteudo" className="flex-1">
        <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-8">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-foreground">
            {title}
          </h1>
          {intro ? (
            <p className="mt-2 text-base text-muted-foreground max-w-prose">{intro}</p>
          ) : null}
          <div className="mt-6">{children}</div>
        </div>
      </main>

      <InstitutionalFooter />
    </div>
  );
}


/**
 * Classes utilitárias para o botão de envio principal de cada página,
 * casando com a cor do respectivo botão da home (BigActionButton).
 * Inclui `data-tone` via prop separada — aplicar no <button>.
 */
export const submitToneClasses: Record<Exclude<PageTone, "default">, string> = {
  medical: "bg-card-medical text-card-on-color hover:brightness-105",
  child: "bg-card-child text-card-on-color hover:brightness-105",
  access: "bg-card-access text-card-on-color hover:brightness-105",
  transport: "bg-card-transport text-card-on-color hover:brightness-105",
};

export function InstitutionalFooter() {
  return (
    <footer className="mt-10 border-t border-border bg-secondary/60">
      <div className="mx-auto w-full max-w-3xl px-4 py-6 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">78ª Reunião Anual da SBPC</p>
        <p className="mt-1">Universidade Federal Fluminense · Campus do Gragoatá · Niterói/RJ</p>
        <p className="mt-2">
          <a
            href="http://sbpc.uff.br"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline text-foreground"
          >
            sbpc.uff.br
          </a>
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Leitores de tela:</span>{" "}
          este aplicativo é compatível com NVDA, JAWS, VoiceOver (macOS/iOS) e
          TalkBack (Android). Use Tab no início da página para pular direto ao
          conteúdo principal.
        </p>
      </div>
    </footer>
  );
}
