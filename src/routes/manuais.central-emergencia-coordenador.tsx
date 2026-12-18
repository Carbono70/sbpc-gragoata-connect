import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Radio, ShieldCheck, Users } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { papeisComAcessoAoManual, MANUAIS } from "@/lib/manuais";
import { ReceberNotificacoesSection } from "@/components/manuais/ReceberNotificacoesSection";

const META = MANUAIS.find((m) => m.slug === "central-emergencia-coordenador")!;

export const Route = createFileRoute("/manuais/central-emergencia-coordenador")({
  head: () => ({
    meta: [
      { title: `${META.titulo} — SBPC 2026 na UFF` },
      { name: "description", content: META.resumo },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={papeisComAcessoAoManual(META)}>
      <ManualCoordEmergencia />
    </RequireAuth>
  ),
});

function ManualCoordEmergencia() {
  return (
    <PageLayout
      title={META.titulo}
      intro="Guia rápido para quem coordena a Central de Emergências."
    >
      <div className="space-y-8 text-sm leading-relaxed text-foreground">
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Radio className="h-5 w-5" aria-hidden /> O que este perfil faz
          </h2>
          <p>
            O coordenador da Central de Emergências atua no mesmo painel do operador
            (<code>/central-emergencia</code>), com foco na articulação entre o sistema e o
            acionamento real de brigadistas, resgate e apoio às famílias.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Users className="h-5 w-5" aria-hidden /> Rotina sugerida
          </h2>
          <ol className="list-decimal space-y-2 pl-6">
            <li>
              Ao abrir o painel, verifique <strong>Emergências em aberto</strong> e{" "}
              <strong>Crianças perdidas aguardando validação</strong>. Todo chamado nessas listas
              precisa de ação imediata.
            </li>
            <li>
              Confirme com o time de rádio/telefone que cada emergência aceita está sendo atendida
              no campo — o aplicativo apenas registra a decisão.
            </li>
            <li>
              Para criança perdida, confirme que a mensagem WhatsApp foi enviada e que o Ponto de
              Encontro foi comunicado ao solicitante.
            </li>
            <li>
              Ao final do turno, valide se todos os chamados foram <strong>validados</strong>,{" "}
              <strong>descartados</strong>, <strong>aceitos</strong> ou <strong>rejeitados</strong>{" "}
              com justificativa.
            </li>
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Decisões típicas</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Escalar:</strong> emergência médica sem cobertura de brigadista disponível;
              acionar o serviço de atendimento externo por telefone.
            </li>
            <li>
              <strong>Rejeitar/descartar:</strong> quando confirmada a improcedência do chamado.
              Sempre com justificativa — o solicitante vê o motivo.
            </li>
            <li>
              <strong>Comunicação cruzada:</strong> alinhe com a Central de Acessibilidade se um
              chamado deveria ser tratado lá (ex.: participante com mobilidade reduzida sem
              emergência clínica).
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Painel Acompanhamento (administração)</h2>
          <p>
            Em <code>/admin</code>, o painel <strong>Acompanhamento</strong> mostra dois kanbans ao
            vivo (um por central), com link direto para cada uma. Para a Central de Emergências as
            etapas são: <em>Registradas</em> (aguardando validação),{" "}
            <em>Equipe acionada</em> (em busca / equipe a caminho) e <em>Encerradas</em>
            (concluídas ou canceladas). São os mesmos chamados do painel operacional, apenas com
            nomes de etapa resumidos.
          </p>
        </section>


        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden /> O que não fazer
          </h2>
          <div className="rounded-md border-2 border-amber-500 bg-amber-50 p-4 dark:bg-amber-900/30">
            <ul className="list-disc space-y-2 pl-6">
              <li>Não silencie os alertas sonoros sem necessidade real.</li>
              <li>
                Não valide criança perdida ou aceite emergência sem a confirmação operacional (voz
                ou rádio).
              </li>
              <li>Não use dados sensíveis fora dos canais oficiais da equipe.</li>
            </ul>
          </div>
        </section>

        <ReceberNotificacoesSection />

        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <ShieldCheck className="h-5 w-5" aria-hidden /> Precisa de ajuda?
          </h2>
          <p className="text-muted-foreground">
            Escale para a coordenação geral do evento. Registre protocolo (SBPC-xxxx), horário e o
            que aconteceu.
          </p>
        </section>
      </div>
    </PageLayout>
  );
}
