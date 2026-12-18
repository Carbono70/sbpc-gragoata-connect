import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";
import {
  CentralPageBase,
  type CentralConfig,
} from "@/components/central/CentralPageBase";
import { ROLES_CENTRAL_ACESSIBILIDADE } from "@/lib/auth";

const CONFIG: CentralConfig = {
  id: "acessibilidade",
  titulo: "Central de Acessibilidade",
  tiposAtendidos: ["acessibilidade", "transporte"],
  outraCentralRoute: "/central-emergencia",
  outraCentralLabel: "Central de Emergências",
};

export const Route = createFileRoute("/central-acessibilidade")({
  head: () => ({
    meta: [
      { title: "Central de Acessibilidade — SBPC 2026 na UFF" },
      {
        name: "description",
        content:
          "Painel da central de acessibilidade: triagem e designação de pedidos de apoio e transporte.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={ROLES_CENTRAL_ACESSIBILIDADE}>
      <CentralPageBase config={CONFIG} />
    </RequireAuth>
  ),
});
