import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { PageLayout } from "@/components/PageLayout";
import { ContatosWhatsappAdmin } from "@/components/ContatosWhatsappAdmin";
import { ROLES_CENTRAL_EMERGENCIA } from "@/lib/auth";

export const Route = createFileRoute("/contatos-whatsapp-emergencia")({
  head: () => ({
    meta: [
      { title: "Contatos WhatsApp — Central de Emergências — SBPC 2026 na UFF" },
      {
        name: "description",
        content:
          "Cadastro e manutenção dos contatos WhatsApp usados pela Central de Emergências para chamados de criança perdida.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={ROLES_CENTRAL_EMERGENCIA}>
      <PageLayout
        title="Contatos WhatsApp da Central de Emergências"
        intro="Gerencie os contatos usados para difundir chamados de criança perdida via WhatsApp."
      >
        <div className="mb-4">
          <Link
            to="/central-emergencia"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium hover:bg-secondary"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Voltar à Central de Emergências
          </Link>
        </div>
        <ContatosWhatsappAdmin />
      </PageLayout>
    </RequireAuth>
  ),
});
