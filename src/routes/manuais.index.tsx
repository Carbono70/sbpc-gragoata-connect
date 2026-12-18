import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Bell } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth } from "@/lib/auth";
import { manuaisDoUsuario, ROLES_MANUAL_AMPLO, MANUAIS } from "@/lib/manuais";

export const Route = createFileRoute("/manuais/")({
  head: () => ({
    meta: [
      { title: "Manuais do sistema — SBPC 2026 na UFF" },
      {
        name: "description",
        content:
          "Manuais dos papéis do aplicativo de apoio da SBPC 2026: monitor, motorista, operadores e coordenadores das centrais.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <ManuaisIndex />
    </RequireAuth>
  ),
});

function ManuaisIndex() {
  const auth = useAuth();
  const meus = manuaisDoUsuario(auth.roles);
  const outros = MANUAIS.filter((m) => !meus.includes(m));
  const amplo = auth.roles.some((r) => ROLES_MANUAL_AMPLO.includes(r));

  return (
    <PageLayout
      title="Manuais"
      intro="Guias rápidos para cada papel do sistema. O acesso é restrito a usuários autenticados: cada manual também aparece como link na própria tela de trabalho do papel (atendente e centrais), e todos ficam reunidos na área de administração."
    >
      <div className="space-y-6">
        <Link
          to="/instrucoes-notificacoes"
          className="flex items-start gap-3 rounded-xl border-2 border-primary bg-primary/10 p-4 hover:bg-primary/20"
        >
          <Bell className="mt-0.5 h-5 w-5 flex-none text-primary" aria-hidden />
          <div className="text-sm">
            <p className="font-semibold text-foreground">
              Receber notificações no celular ou computador
            </p>
            <p className="text-muted-foreground">
              Instale o app (PWA) e ative as notificações para receber novos chamados mesmo
              com o telefone bloqueado. Ver guia passo a passo →
            </p>
          </div>
        </Link>

        <section aria-labelledby="s-meus" className="space-y-3">
          <h2 id="s-meus" className="text-lg font-semibold">
            {amplo ? "Todos os manuais" : "Manuais para o seu perfil"}
          </h2>
          {meus.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
              Nenhum manual disponível para o seu perfil no momento.
            </p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {meus.map((m) => (
                <li key={m.slug}>
                  <Link
                    to={m.rota}
                    className="flex h-full flex-col gap-1 rounded-xl border border-border bg-card p-4 hover:bg-secondary"
                  >
                    <span className="inline-flex items-center gap-2 text-sm font-semibold">
                      <BookOpen className="h-4 w-4" aria-hidden /> {m.titulo}
                    </span>
                    <span className="text-xs text-muted-foreground">{m.resumo}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {!amplo && outros.length > 0 ? (
          <section aria-labelledby="s-outros" className="space-y-2">
            <h2 id="s-outros" className="text-sm font-semibold text-muted-foreground">
              Outros manuais do sistema
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {outros.map((m) => (
                <li key={m.slug}>
                  <span className="block rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{m.titulo}</span> — restrito ao
                    papel correspondente.
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </PageLayout>
  );
}
