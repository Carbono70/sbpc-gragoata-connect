import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Radio, ShieldCheck, Users } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { papeisComAcessoAoManual, MANUAIS } from "@/lib/manuais";
import { ReceberNotificacoesSection } from "@/components/manuais/ReceberNotificacoesSection";

const META = MANUAIS.find((m) => m.slug === "central-acessibilidade-coordenador")!;

export const Route = createFileRoute("/manuais/central-acessibilidade-coordenador")({
  head: () => ({
    meta: [
      { title: `${META.titulo} — SBPC 2026 na UFF` },
      { name: "description", content: META.resumo },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={papeisComAcessoAoManual(META)}>
      <ManualCoordAcessibilidade />
    </RequireAuth>
  ),
});

function ManualCoordAcessibilidade() {
  return (
    <PageLayout
      title={META.titulo}
      intro="Guia rápido para quem coordena a Central de Acessibilidade."
    >
      <div className="space-y-8 text-sm leading-relaxed text-foreground">
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Radio className="h-5 w-5" aria-hidden /> O que este perfil faz
          </h2>
          <p>
            O coordenador da Central de Acessibilidade atua no mesmo painel do operador
            (<code>/central-acessibilidade</code>), com foco em <strong>visão de fila</strong>,
            balanço de atendentes e decisões sobre reatribuição e rejeição.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Users className="h-5 w-5" aria-hidden /> Rotina sugerida
          </h2>
          <ol className="list-decimal space-y-2 pl-6">
            <li>
              Abra o painel no início do turno e confira o número de monitores/motoristas em
              serviço no <strong>Painel de atendentes</strong>.
            </li>
            <li>
              Percorra as colunas na ordem: <em>Novas / Triagem</em>, <em>Designadas</em>,{" "}
              <em>Em andamento</em>. A central usa três relógios de alerta, hoje configurados em{" "}
              <strong>3 minutos</strong> (triagem sem designação), <strong>5 minutos</strong>{" "}
              (designado e ainda não aceito — card em{" "}
              <strong className="text-red-700">vermelho</strong>) e <strong>30 minutos</strong>{" "}
              (atendimento em andamento sem conclusão); os administradores podem alterar esses
              valores. Cards em <strong className="text-yellow-700">amarelo</strong> indicam
              retorno após rejeição do atendente.
            </li>


            <li>
              Reatribua chamados vermelhos para outro atendente. Se o retrabalho persistir, peça
              apoio à coordenação geral.
            </li>
            <li>
              Faça leitura das justificativas de rejeição — elas indicam padrões (ex.: falta de
              cobertura numa área do campus) que valem escalar para o admin/coordenação geral.
            </li>
            <li>
              Ao final do turno, valide o fechamento de todos os chamados <em>Em andamento</em>.
            </li>
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Decisões típicas</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Rejeitar chamado:</strong> quando duplicado, fora do escopo ou solicitante
              desistiu. Sempre com justificativa — o solicitante lê no acompanhamento do protocolo.
            </li>
            <li>
              <strong>Reatribuir:</strong> quando o atendente designado está sobrecarregado, longe
              do local ou não confirmou aceite.
            </li>
            <li>
              <strong>Escalar:</strong> quando há falta estrutural (nenhum monitor disponível para
              o tipo do pedido).
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Regras automáticas do transporte</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Horário de operação (8h–20h BRT):</strong> das 20h às 8h, todos os botões da
              home e os formulários exibem{" "}
              <em>“O horário de operação da Central de Apoio é das 8 às 20 horas”</em>; nenhum
              chamado novo entra nesse período.
            </li>
            <li>

              <strong>Intervalo dos motoristas:</strong> diariamente, das{" "}
              <strong>12:00 às 12:30 (horário de Brasília)</strong>, o pedido de transporte fica
              bloqueado no aplicativo, com a mensagem{" "}
              <em>“Intervalo dos motoristas - serviço retorna às 12:30”</em>. É esperado que não
              entrem chamados novos de transporte nesse intervalo.
            </li>
            <li>
              <strong>Embarque igual ao desembarque:</strong> nesses casos o sistema não gera
              chamado de transporte e orienta o participante a pedir{" "}
              <strong>apoio para mobilidade reduzida</strong>, que chega à fila de acessibilidade.
            </li>
            <li>
              <strong>Disponibilidade do veículo:</strong> até 27/07 às 8h, o formulário exibe o
              aviso de que o veículo acessível/adaptado só estará disponível a partir desse horário.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Painel Acompanhamento (administração)</h2>
          <p>
            A administração dispõe de um painel <strong>Acompanhamento</strong> em{" "}
            <code>/admin</code>, com dois kanbans ao vivo (um por central) e link direto para cada
            central. Para a Central de Acessibilidade, as etapas são{" "}
            <em>Novas / Triagem</em>, <em>Designadas</em>, <em>Em andamento</em> e{" "}
            <em>Encerradas</em> — esta última equivale à coluna{" "}
            <em>Concluídas (recentes)</em> do painel operacional.
          </p>
        </section>


        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden /> O que não fazer
          </h2>
          <div className="rounded-md border-2 border-amber-500 bg-amber-50 p-4 dark:bg-amber-900/30">
            <ul className="list-disc space-y-2 pl-6">
              <li>Não substitua o atendimento em campo — mantenha o foco na coordenação.</li>
              <li>Não rejeite sem justificativa, mesmo quando “óbvio”.</li>
              <li>Não altere dados pessoais dos solicitantes fora do fluxo do sistema.</li>
            </ul>
          </div>
        </section>

        <ReceberNotificacoesSection />

        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <ShieldCheck className="h-5 w-5" aria-hidden /> Precisa de ajuda?
          </h2>
          <p className="text-muted-foreground">
            Fale com o administrador do sistema para configurações, papéis e cadastros de usuários.
          </p>
        </section>
      </div>
    </PageLayout>
  );
}
