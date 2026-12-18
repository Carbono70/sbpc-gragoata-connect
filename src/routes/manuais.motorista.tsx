import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Bus, Play, ShieldCheck } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { papeisComAcessoAoManual, MANUAIS } from "@/lib/manuais";
import { ReceberNotificacoesSection } from "@/components/manuais/ReceberNotificacoesSection";

const META = MANUAIS.find((m) => m.slug === "motorista")!;

export const Route = createFileRoute("/manuais/motorista")({
  head: () => ({
    meta: [
      { title: `${META.titulo} — SBPC 2026 na UFF` },
      { name: "description", content: META.resumo },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={papeisComAcessoAoManual(META)}>
      <ManualMotorista />
    </RequireAuth>
  ),
});

function ManualMotorista() {
  return (
    <PageLayout
      title={META.titulo}
      intro="Guia rápido para motoristas do transporte adaptado do evento."
    >
      <div className="space-y-8 text-sm leading-relaxed text-foreground">
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Bus className="h-5 w-5" aria-hidden /> O que este perfil faz
          </h2>
          <p>
            O motorista recebe, pelo aplicativo, os pedidos de <strong>transporte adaptado</strong>{" "}
            entre pontos de embarque e desembarque do evento e conduz o chamado até a conclusão da
            viagem.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Como entrar no sistema</h2>
          <p>
            Você precisa se logar em{" "}
            <a
              href="http://ajudasbpc.uff.br/auth"
              className="underline"
              target="_blank"
              rel="noreferrer"
            >
              http://ajudasbpc.uff.br/auth
            </a>{" "}
            ou na página principal (
            <a
              href="http://ajudasbpc.uff.br/"
              className="underline"
              target="_blank"
              rel="noreferrer"
            >
              http://ajudasbpc.uff.br/
            </a>
            ) através do cadeado (<strong>"Área Restrita"</strong>). Seu login será no formato{" "}
            <code>contact-24eeb5aa@example.invalid</code> e sua senha será fornecida pela administração.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Configurando notificações</h2>
          <p>
            Você deve ativar as notificações no seu celular, para receber notificações. Veja a
            seção <strong>"Receber notificações no celular ou computador"</strong> mais abaixo para
            instruções. Em caso de dificuldades, busque ajuda na Central de Acessibilidade, que
            está instalada na SAI (Bloco A).
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Play className="h-5 w-5" aria-hidden /> Passo a passo do fluxo principal
          </h2>
          <ol className="list-decimal space-y-2 pl-6">
            <li>
              No início do seu trabalho, clique em <strong>“Entrar em serviço”</strong>. Enquanto
              estiver <strong>"Em serviço"</strong>, a central pode designar chamados para você.
            </li>
            <li>
              Ao receber uma designação, confira o <strong>ponto de embarque</strong>, o{" "}
              <strong>ponto de desembarque</strong> e as observações (uso de cadeira de rodas,
              acompanhante, etc.).
            </li>
            <li>
              Na tela do chamado, a <strong>visão da equipe</strong> mostra, nesta ordem: os dados
              do solicitante (nome, telefone, necessidade, acompanhantes, observações), o card{" "}
              <strong>Locais</strong> (local informado, ponto de embarque e ponto de desembarque) e a{" "}
              <strong>linha do tempo</strong>. O solicitante vê uma tela diferente, com um resumo do
              pedido e o mapa do ponto de embarque, sem linha do tempo.
            </li>

            <li>
              Toque em <strong className="text-emerald-700">Aceitar chamado</strong> se você pode
              atender. Se não puder, toque no botão vermelho{" "}
              <strong className="text-red-700">Rejeitar</strong> e informe o motivo — o chamado
              volta para a triagem destacado em <strong className="text-yellow-700">amarelo</strong>.
              Se você demorar a responder, o card fica destacado em{" "}
              <strong className="text-red-700">vermelho</strong> na central e o operador pode
              reatribuir o chamado a outro motorista.
            </li>

            <li>
              Ao chegar ao ponto de embarque e receber o passageiro, toque em{" "}
              <strong>Passageiro embarcado</strong>.
            </li>
            <li>
              Chegando ao destino, toque em <strong>Concluir transporte</strong>.
            </li>

            <li>
              Ao final do seu turno de trabalho, use <strong>“Sair de serviço”</strong>.
            </li>
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Quando o serviço fica indisponível</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Intervalo dos motoristas:</strong> todos os dias, das{" "}
              <strong>12:00 às 12:30 (horário de Brasília)</strong>, o pedido de transporte fica
              bloqueado no aplicativo. No lugar do botão, o participante vê a mensagem{" "}
              <em>“Intervalo dos motoristas - serviço retorna às 12:30”</em>. Nenhum chamado novo
              entra nesse período; chamados já em andamento devem ser concluídos normalmente.
            </li>
            <li>
              <strong>Disponibilidade do veículo:</strong> até{" "}
              <strong>27/07 às 8h</strong>, o formulário exibe o aviso de que o veículo
              acessível/adaptado só estará disponível a partir das 8 horas do dia 27/07
              (segunda-feira).
            </li>
            <li>
              <strong>Embarque igual ao desembarque:</strong> quando o sistema calcula o mesmo ponto
              para embarque e desembarque, o envio é bloqueado e o participante é orientado a pedir{" "}
              <strong>apoio para mobilidade reduzida</strong>. Por isso, trajetos muito curtos não
              chegam a você como transporte, e sim como chamado de acessibilidade.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Casos especiais</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Sem agendamento prévio:</strong> o transporte é sob demanda — não há reserva
              antecipada. A central prioriza por ordem de chegada e criticidade.
            </li>
            <li>
              <strong>Público-alvo:</strong> serviço exclusivo para pessoas em cadeira de rodas ou
              com mobilidade reduzida. Se identificar uso indevido, registre em observações e
              conclua a viagem; o operador da central acompanha.
            </li>
            <li>
              <strong>Reatribuição:</strong> se você demorar a aceitar, o operador pode passar o
              chamado para outro motorista — é normal. Procure aceitar ou rejeitar o pedido com
              agilidade.
            </li>
          </ul>
        </section>



        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden /> O que não fazer
          </h2>
          <div className="rounded-md border-2 border-amber-500 bg-amber-50 p-4 dark:bg-amber-900/30">
            <ul className="list-disc space-y-2 pl-6">
              <li>Não encerre chamados no aplicativo antes de o passageiro desembarcar.</li>
              <li>Não recuse chamados sem justificativa — a central depende do motivo para redesignar bem.</li>
              <li>Não use “Sair de serviço” com passageiro embarcado.</li>
            </ul>
          </div>
        </section>

        <ReceberNotificacoesSection />

        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <ShieldCheck className="h-5 w-5" aria-hidden /> Precisa de ajuda?
          </h2>
          <p className="text-muted-foreground">
            Fale com a Central de Acessibilidade pelo canal combinado da equipe, informando
            protocolo (SBPC-xxxx) e horário.
          </p>
        </section>
      </div>
    </PageLayout>
  );
}
