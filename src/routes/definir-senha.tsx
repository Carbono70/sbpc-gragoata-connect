import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/definir-senha")({
  head: () => ({
    meta: [
      { title: "Definir senha — SBPC 2026 na UFF" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: DefinirSenhaPage,
});

function parseHashError(hash: string): string | null {
  if (!hash || hash.length < 2) return null;
  const p = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  const err = p.get("error") || p.get("error_code");
  if (!err) return null;
  const desc = p.get("error_description");
  if (p.get("error_code") === "otp_expired" || err === "access_denied") {
    return "Este link expirou ou já foi utilizado. Peça ao administrador para reenviar.";
  }
  return desc ? decodeURIComponent(desc.replace(/\+/g, " ")) : err;
}

function DefinirSenhaPage() {
  const navigate = useNavigate();
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      // 1) Erro embutido no hash (link expirado / já usado).
      const hashErr = parseHashError(typeof window !== "undefined" ? window.location.hash : "");
      if (hashErr) {
        if (mounted) { setLinkError(hashErr); setChecking(false); }
        return;
      }

      // 2) Fluxo PKCE novo: ?token_hash=...&type=invite|recovery
      if (typeof window !== "undefined") {
        const qs = new URLSearchParams(window.location.search);
        const tokenHash = qs.get("token_hash");
        const type = qs.get("type") as "invite" | "recovery" | "signup" | "email_change" | null;
        if (tokenHash && type) {
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: type as any,
          });
          // Limpa a query para não reprocessar em re-renders / F5.
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete("token_hash");
            url.searchParams.delete("type");
            window.history.replaceState({}, "", url.toString());
          } catch { /* noop */ }
          if (!mounted) return;
          if (error) {
            setLinkError("Este link expirou ou já foi utilizado. Peça ao administrador para reenviar.");
            setChecking(false);
            return;
          }
          if (data.session) {
            setHasSession(true);
            setEmail(data.session.user.email ?? null);
            setChecking(false);
            return;
          }
        }
      }

      // 3) Fluxo antigo: hash #access_token=... detectado pelo supabase-js.
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      if (data.session) {
        setHasSession(true);
        setEmail(data.session.user.email ?? null);
      }
      setChecking(false);
    };

    init();

    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      if (s) { setHasSession(true); setEmail(s.user.email ?? null); setChecking(false); }
    });
    return () => { mounted = false; sub.subscription.unsubscribe(); };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (pwd.length < 8) { setErr("Use ao menos 8 caracteres."); return; }
    if (pwd !== pwd2) { setErr("As senhas não coincidem."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pwd });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setOk(true);
    setTimeout(() => navigate({ to: "/auth", replace: true }), 1800);
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <main className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h1 className="font-display text-2xl font-bold">Definir senha</h1>
        {checking ? (
          <p className="mt-3 text-sm text-muted-foreground">Validando link…</p>
        ) : linkError ? (
          <>
            <p className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {linkError}
            </p>
            <p className="mt-4 text-sm">
              <Link to="/auth" className="text-primary hover:underline">Voltar para entrar</Link>
            </p>
          </>
        ) : !hasSession ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              Este link precisa ser aberto a partir do email de convite ou de redefinição de senha.
              Se o link expirou, peça ao administrador para reenviar.
            </p>
            <p className="mt-4 text-sm">
              <Link to="/auth" className="text-primary hover:underline">Voltar para entrar</Link>
            </p>
          </>
        ) : ok ? (
          <p className="mt-3 rounded-md bg-emerald-100 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">
            Senha definida com sucesso. Redirecionando para a tela de entrada…
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              {email ? <>Definindo senha para <strong>{email}</strong>.</> : "Escolha uma senha para acessar o sistema."}
            </p>
            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Nova senha</span>
                <input type="password" autoComplete="new-password" required minLength={8}
                  value={pwd} onChange={(e) => setPwd(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2" />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Confirme a senha</span>
                <input type="password" autoComplete="new-password" required minLength={8}
                  value={pwd2} onChange={(e) => setPwd2(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2" />
              </label>
              {err ? <p role="alert" className="text-sm text-destructive">{err}</p> : null}
              <button type="submit" disabled={busy}
                className="w-full rounded-md bg-primary px-4 py-2.5 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
                {busy ? "Salvando…" : "Salvar senha"}
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
