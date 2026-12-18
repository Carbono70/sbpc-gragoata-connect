// Server function pública: notifica a central quando o solicitante finaliza
// o formulário. Chamada logo após a criação da solicitação. Não usa
// requireSupabaseAuth para permitir envio a partir de usuário anônimo.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const TIPOS = z.enum([
  "transporte_acessivel",
  "transporte",
  "acessibilidade",
  "emergencia",
  "crianca_perdida",
]);

export const notifyNovaSolicitacao = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        protocolo: z.string().min(1).max(64),
        tipo: TIPOS,
        prioridade: z.string().max(32).optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    try {
      const { pushParaRoles, rolesDaCentralPorTipo } = await import(
        "@/lib/push-equipe.server"
      );
      const roles = rolesDaCentralPorTipo(data.tipo);
      const rotulos: Record<string, string> = {
        transporte_acessivel: "Transporte adaptado",
        transporte: "Transporte adaptado",
        acessibilidade: "Apoio à acessibilidade",
        emergencia: "Emergência médica",
        crianca_perdida: "Criança perdida",
      };
      const critico = data.tipo === "emergencia" || data.tipo === "crianca_perdida";
      await pushParaRoles(roles, {
        title: `Novo chamado — ${rotulos[data.tipo] ?? data.tipo}`,
        body: `Protocolo ${data.protocolo}${data.prioridade ? ` · ${data.prioridade}` : ""}`,
        url:
          data.tipo === "emergencia" || data.tipo === "crianca_perdida"
            ? "/central-emergencia"
            : "/central-acessibilidade",
        tag: `sbpc-novo-${data.protocolo}`,
        requireInteraction: critico,
      });
      return { ok: true };
    } catch (e: any) {
      console.warn("[notify-equipe] falha:", e?.message ?? e);
      return { ok: false };
    }
  });
