import { type ReactNode, useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, hasAnyRole, type AppRole } from "@/lib/auth";

export function RequireAuth({
  roles,
  children,
}: {
  roles?: AppRole[];
  children: ReactNode;
}) {
  const auth = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!auth.loading && !auth.session) {
      navigate({
        to: "/auth",
        search: { redirect: typeof window !== "undefined" ? window.location.pathname : "/" },
      });
    }
  }, [auth.loading, auth.session, navigate]);

  if (auth.loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
        Carregando…
      </div>
    );
  }
  if (!auth.session) return null;

  // Área restrita disponível apenas para administradores. Os demais papéis
  // continuam cadastrados, mas não acessam nenhuma tela interna.
  if (!auth.rolesLoaded) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
        Carregando…
      </div>
    );
  }
  if (!hasAnyRole(auth.roles, ["admin", "super"])) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <h1 className="text-xl font-semibold">Acesso encerrado</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Esta área está disponível apenas para administradores.
        </p>
        <div className="mt-6 flex flex-col items-center gap-3">
          <Link
            to="/"
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Voltar para a página inicial
          </Link>
          <button
            type="button"
            onClick={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/", replace: true });
            }}
            className="text-sm text-primary hover:underline"
          >
            Sair da conta
          </button>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

