import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";
import {
  CentralPageBase,
  type CentralConfig,
} from "@/components/central/CentralPageBase";
import { ROLES_CENTRAL_EMERGENCIA } from "@/lib/auth";

const CONFIG: CentralConfig = {
  id: "emergencia",
  titulo: "Central de Emergências",
  tiposAtendidos: ["emergencia", "crianca_perdida"],
  outraCentralRoute: "/central-acessibilidade",
  outraCentralLabel: "Central de Acessibilidade",
};

export const Route = createFileRoute("/central-emergencia")({
  head: () => ({
    meta: [
      { title: "Central de Emergências — SBPC 2026 na UFF" },
      {
        name: "description",
        content:
          "Painel da central de emergências: triagem e designação de emergências médicas e crianças perdidas.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={ROLES_CENTRAL_EMERGENCIA}>
      <CentralPageBase config={CONFIG} />
    </RequireAuth>
  ),
});
