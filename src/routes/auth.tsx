import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  usernameToEmail,
  useAuth,
  hasAnyRole,
} from "@/lib/auth";

type Search = { redirect?: string };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar — SBPC 2026 na UFF" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AuthPage,
});

// Only accept same-origin paths to prevent open-redirect attacks
// (e.g. `?redirect=//evil.example.com` would otherwise navigate off-site).
function safeRedirect(r: string | undefined): string | null {
  if (!r || typeof r !== "string") return null;
  if (!r.startsWith("/")) return null;
  if (r.startsWith("//") || r.startsWith("/\\")) return null;
  return r;
}

function defaultRouteForRoles(roles: ReturnType<typeof useAuth>["roles"]): string {
  // Área restrita agora é exclusiva de administradores.
  if (hasAnyRole(roles, ["admin", "super"])) return "/admin";
  return "/";
}


function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const auth = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth.loading && auth.session && auth.rolesLoaded) {
      const ehAdmin = hasAnyRole(auth.roles, ["admin", "super"]);
      const dest = ehAdmin
        ? (safeRedirect(redirect) ?? defaultRouteForRoles(auth.roles))
        : "/";
      navigate({ to: dest, replace: true });
    }
  }, [auth.loading, auth.session, auth.rolesLoaded, auth.roles, navigate, redirect]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: usernameToEmail(username),
      password,
    });
    setLoading(false);
    if (error) setError("Email/usuário ou senha inválidos");
  };

  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMsg(null);
    setResetBusy(true);
    const emailFinal = usernameToEmail(resetEmail);
    const { error } = await supabase.auth.resetPasswordForEmail(emailFinal, {
      redirectTo: `${window.location.origin}/definir-senha`,
    });
    setResetBusy(false);
    setResetMsg(error ? error.message : "Se o email estiver cadastrado, um link foi enviado.");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <main aria-labelledby="auth-titulo" className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h1 id="auth-titulo" className="font-display text-2xl font-bold text-foreground">Entrar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acesso para monitores, coordenadores e administração.
        </p>
        <form onSubmit={handleSubmit} className="mt-5 space-y-3" aria-describedby={error ? "auth-erro" : undefined}>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Email</span>
            <input
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              required
              aria-required="true"
              aria-invalid={error ? true : undefined}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-base"
              placeholder="contact-8d339797@example.invalid"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Senha</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              aria-required="true"
              aria-invalid={error ? true : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-base"
            />
          </label>
          {error ? (
            <p id="auth-erro" role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={loading}
            aria-busy={loading}
            className="w-full rounded-md bg-primary px-4 py-2.5 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {loading ? "Entrando…" : "Entrar"}
          </button>
        </form>

        <div className="mt-4 text-xs">
          <button type="button" onClick={() => setResetOpen((v) => !v)}
            className="text-primary hover:underline">
            Esqueci minha senha / Primeiro acesso
          </button>
        </div>

        {resetOpen ? (
          <form onSubmit={handleReset} className="mt-3 space-y-2 rounded-md border border-border bg-background/50 p-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Seu email</span>
              <input type="email" required value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder="contact-8d339797@example.invalid" />
            </label>
            {resetMsg ? <p className="text-xs text-muted-foreground">{resetMsg}</p> : null}
            <button type="submit" disabled={resetBusy}
              className="rounded-md border border-primary/40 px-3 py-1.5 text-sm text-primary hover:bg-primary/10 disabled:opacity-60">
              {resetBusy ? "Enviando…" : "Enviar link para definir senha"}
            </button>
          </form>
        ) : null}

        <p className="mt-6 text-xs text-muted-foreground">
          <Link to="/" className="text-primary hover:underline focus-visible:underline">
            Voltar para a página inicial
          </Link>
        </p>
      </main>
    </div>
  );
}
