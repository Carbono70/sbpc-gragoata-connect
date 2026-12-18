import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { useOperacaoAtiva } from "../lib/inicio-operacao";
import { AccessibilityFab } from "../components/AccessibilityFab";

import { initA11y } from "../lib/a11y";
import { MODO_DEMONSTRACAO, MENSAGEM_DEMONSTRACAO } from "../lib/demonstracao";


function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "SBPC 2026 na UFF — Apoio aos participantes" },
      {
        name: "description",
        content:
          "Apoio à orientação, acessibilidade, transporte adaptado e emergência médica durante a 78ª Reunião Anual da SBPC no Campus do Gragoatá.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "SBPC Gragoatá Connect" },
      { name: "theme-color", content: "#1e7a3c" },
      { property: "og:title", content: "SBPC 2026 na UFF — Apoio aos participantes" },
      { name: "twitter:title", content: "SBPC 2026 na UFF — Apoio aos participantes" },
      {
        property: "og:description",
        content:
          "Apoio à orientação, acessibilidade, transporte adaptado e emergência médica durante a 78ª Reunião Anual da SBPC no Campus do Gragoatá.",
      },
      {
        name: "twitter:description",
        content:
          "Apoio à orientação, acessibilidade, transporte adaptado e emergência médica durante a 78ª Reunião Anual da SBPC no Campus do Gragoatá.",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon-180.png" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "icon", type: "image/png", sizes: "512x512", href: "/icon-512.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;500;600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    initA11y();
  }, []);

  // Modo impressão: quando a URL tiver ?print=1, esconde o cromo do app para
  // gerar o PDF do conteúdo (usado pelo ManuaisAdmin em /admin).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const isPrint = new URLSearchParams(window.location.search).get("print") === "1";
    if (isPrint) document.body.classList.add("print-mode");
    return () => {
      if (isPrint) document.body.classList.remove("print-mode");
    };
  }, []);

  // Impressão acionada pela interface de admin: espera o conteúdo autenticado
  // substituir a tela "Carregando…" antes de abrir o diálogo do navegador.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("print") !== "1" || params.get("autoPrint") !== "1") return;

    let cancelled = false;
    let timeoutId: number | undefined;
    const startedAt = Date.now();

    const readyToPrint = () => {
      const main = document.querySelector("main");
      const hasTitle = Boolean(main?.querySelector("h1"));
      const stillLoading = document.body.textContent?.includes("Carregando") ?? false;
      return hasTitle && !stillLoading;
    };

    const tryPrint = () => {
      if (cancelled) return;
      if (readyToPrint() || Date.now() - startedAt > 8000) {
        timeoutId = window.setTimeout(() => {
          window.focus();
          window.print();
        }, 250);
        return;
      }
      timeoutId = window.setTimeout(tryPrint, 200);
    };

    tryPrint();
    return () => {
      cancelled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  // Se um link de convite/redefinição cair fora de /definir-senha (por ex. quando
  // a Supabase faz fallback para o Site URL), redireciona preservando o hash /
  // query para que a página de definir senha consuma o token.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const { pathname, hash, search } = window.location;
    if (pathname === "/definir-senha") return;
    const hashParams = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
    const queryParams = new URLSearchParams(search);
    const type = hashParams.get("type") ?? queryParams.get("type");
    const hasAuthPayload =
      hashParams.has("access_token") ||
      hashParams.has("error_code") ||
      queryParams.has("token_hash") ||
      (type === "invite" || type === "recovery" || type === "signup" || type === "email_change");
    if (hasAuthPayload) {
      window.location.replace(`/definir-senha${search}${hash}`);
    }
  }, []);



  useEffect(() => {
    if (typeof window === "undefined") return;
    if (document.getElementById("vlibras-plugin-script")) return;
    const script = document.createElement("script");
    script.id = "vlibras-plugin-script";
    script.src = "https://vlibras.gov.br/app/vlibras-plugin.js";
    script.async = true;
    script.onload = () => {
      try {
        if (window.VLibras) {
          new window.VLibras.Widget("https://vlibras.gov.br/app");
        }
      } catch (err) {
        console.error("VLibras init failed", err);
      }
      // O plugin oficial instala `window.onload = ...` para popular o
      // botão de acesso. Como injetamos o script DEPOIS do load da página,
      // esse handler nunca dispara sozinho — precisamos chamá-lo manualmente.
      try {
        if (typeof window.onload === "function") {
          (window.onload as (e?: Event) => void)(new Event("load"));
        }
      } catch (err) {
        console.error("VLibras onload trigger failed", err);
      }
      // O CSS oficial define position:fixed sem offsets, então o wrapper
      // herda a posição estática (fora do viewport). Forçamos canto inferior
      // direito por inline-style com !important.
      const pin = () => {
        const wrapper = document.querySelector<HTMLElement>("div[vw]");
        if (!wrapper) return;
        wrapper.style.setProperty("top", "auto", "important");
        wrapper.style.setProperty("left", "auto", "important");
        wrapper.style.setProperty("bottom", "16px", "important");
        wrapper.style.setProperty("right", "16px", "important");
        wrapper.style.setProperty("margin", "0", "important");
        wrapper.style.setProperty("z-index", "2147483647", "important");
      };
      pin();
      [100, 400, 1200, 3000].forEach((ms) => window.setTimeout(pin, ms));
    };
    document.body.appendChild(script);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {MODO_DEMONSTRACAO ? (
        <div role="status" className="no-print border-b-2 border-warning bg-warning/15 px-5 py-4 text-foreground">
          <div className="mx-auto max-w-3xl">
            <p className="text-lg font-bold">Modo de demonstração — serviços encerrados</p>
            <p className="mt-1 text-sm leading-relaxed">{MENSAGEM_DEMONSTRACAO}</p>
          </div>
        </div>
      ) : <AvisoPreEvento />}
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <div className="no-print">
        <AccessibilityFab />
      </div>

      {/* VLibras — tradutor de Libras do Governo Federal.
          O CSS oficial usa position:fixed sem offsets, então fixamos bottom/right
          aqui para garantir que o botão fique visível no canto inferior direito. */}
      <div vw="true" className="enabled">
        <div vw-access-button="true" className="active"></div>
        <div vw-plugin-wrapper="true">
          <div className="vw-plugin-top-wrapper"></div>
        </div>
      </div>
      {/* Regiões aria-live globais para anúncios a leitores de tela
          (NVDA, JAWS, VoiceOver, TalkBack). Use announce() de @/lib/a11y. */}
      <div
        id="a11y-live-polite"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />
      <div
        id="a11y-live-assertive"
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      />
    </QueryClientProvider>
  );
}

function AvisoPreEvento() {
  const operacaoAtiva = useOperacaoAtiva();
  if (operacaoAtiva) return null;
  return (
    <div
      role="status"
      className="no-print bg-amber-500 text-black px-4 py-2 text-sm font-medium text-center"
    >
      Atenção: os serviços da Central de Apoio estarão disponíveis a partir do
      dia 27/7 às 8 horas. Em caso de emergências, procure a equipe de apoio do
      evento.
    </div>
  );
}
