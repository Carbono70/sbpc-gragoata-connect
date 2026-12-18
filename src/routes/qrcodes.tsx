import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/RequireAuth";
import { QRCodesCadastroSimples } from "@/components/QRCodesCadastroSimples";
import { ROLES_QRCODE, useAuth } from "@/lib/auth";

export const Route = createFileRoute("/qrcodes")({
  head: () => ({
    meta: [
      { title: "Cadastro de QR codes — SBPC" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: QrCodesPage,
});

function QrCodesPage() {
  const auth = useAuth();
  return (
    <RequireAuth roles={ROLES_QRCODE}>
      <div className="min-h-dvh bg-background">
        <header className="border-b border-border bg-card">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-display text-lg font-semibold text-foreground">
                SBPC · Cadastro de QR codes
              </p>
              <p className="text-xs text-muted-foreground">
                {auth.username ? `Logado como ${auth.username}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await supabase.auth.signOut();
                location.href = "/auth";
              }}
              className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-secondary"
            >
              Sair
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-4xl px-4 py-6">
          <QRCodesCadastroSimples />
        </main>
      </div>
    </RequireAuth>
  );
}
