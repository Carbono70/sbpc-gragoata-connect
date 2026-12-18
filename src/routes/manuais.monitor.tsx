import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, BookOpen, CheckCircle2, Clock, Play, ShieldCheck, ThumbsDown, ThumbsUp } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { papeisComAcessoAoManual, MANUAIS } from "@/lib/manuais";
import { ReceberNotificacoesSection } from "@/components/manuais/ReceberNotificacoesSection";

const META = MANUAIS.find((m) => m.slug === "monitor")!;

export const Route = createFileRoute("/manuais/monitor")({
  head: () => ({
    meta: [
      { title: `${META.titulo} — SBPC 2026 na UFF` },
      { name: "description", content: META.resumo },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={papeisComAcessoAoManual(META)}>
      <ManualMonitor />
    </RequireAuth>
  ),
});

function ManualMonitor() {
  return (
    <PageLayout
      title={META.titulo}
      intro="Guia rápido para monitores de acessibilidade, Libras e cuidador que realizam atendimentos em campo."
    >
      <div className="space-y-8 text-sm leading-relaxed text-foreground">
        <section aria-labelledby="s-oque" className="space-y-3">
          <h2 id="s-oque" className="flex items-center gap-2 text-xl font-semibold">
            <BookOpen className="h-5 w-5" aria-hidden /> O que este perfil faz
          </h2>
          <p>
            O monitor é responsável por atender, em campo, as solicitações de acessibilidade
            (apoio geral, intérprete de Libras ou cuidador) designadas pela Central de
            Acessibilidade. Cada chamado precisa ser <strong>aceito</strong> ou{" "}
            <strong>rejeitado</strong> pelo monitor. Após a aceitação, o atendimento deverá
            ser realizado até sua conclusão.
          </p>
        </section>

        <section aria-labelledby="s-onde" className="space-y-2">
          <h2 id="s-onde" className="text-xl font-semibold">Como entrar no aplicativo</h2>
          <p>
            Após o login — que você pode fazer em <code>ajudasbpc.uff.br/auth</code> ou pela página
            principal, na <strong>Área restrita</strong> —, você é levado para{" "}
            <code>/atendente</code>, onde vê a fila com todos os chamados atribuídos a você.
          </p>
        </section>

        <section aria-labelledby="s-fluxo" className="space-y-3">
          <h2 id="s-fluxo" className="flex items-center gap-2 text-xl font-semibold">
            <Play className="h-5 w-5" aria-hidden /> Passo a passo do fluxo principal
          </h2>
          <ol className="list-decimal space-y-2 pl-6">
            <li>
              Ao iniciar o turno, clique em <strong>“Entrar em serviço”</strong>. A Central só
              poderá designar chamados para você enquanto estiver <strong>em serviço</strong>.
            </li>
            <li>
              Quando um chamado chegar, ele aparece no topo da fila. Antes de responder, leia os
              dados do participante, tipo de apoio e localização.
            </li>
            <li>
              Toque em <strong className="text-emerald-700">Aceitar chamado</strong> se você pode
              atender agora. O chamado passa para o status “em atendimento”.
            </li>
            <li>
              Caso não seja possível atender (fora da sua área, ocupado com outro caso,
              indisponibilidade), toque em <strong className="text-red-700">Rejeitar</strong> e
              informe uma justificativa curta. O chamado volta para a triagem da central
              destacado em amarelo para ser redesignado.
            </li>
            <li>
              Ao encontrar o participante, execute o atendimento. Quando terminar, toque em{" "}
              <strong>Concluir</strong>. Seu status volta automaticamente para{" "}
              <em>Em serviço</em>.
            </li>
            <li>
              Ao final do turno, use <strong>“Sair de serviço”</strong>. Assim, você deixará de
              receber novas designações.
            </li>
          </ol>
        </section>

        <section aria-labelledby="s-casos" className="space-y-3">
          <h2 id="s-casos" className="flex items-center gap-2 text-xl font-semibold">
            <Clock className="h-5 w-5" aria-hidden /> Casos especiais
          </h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Relógios de alerta na central:</strong> a Central acompanha três tempos
              diferentes, hoje configurados assim (os administradores podem alterar esses valores
              a qualquer momento):
              <ul className="mt-1 list-disc space-y-1 pl-6">
                <li>
                  <strong>3 minutos</strong> — chamado na triagem ainda sem designação.
                </li>
                <li>
                  <strong>5 minutos</strong> — chamado já designado e ainda não aceito. É este que
                  afeta você: passado esse tempo, o card fica destacado em{" "}
                  <strong className="text-red-700">vermelho</strong> e o operador pode reatribuir
                  o chamado a outro monitor.
                </li>
                <li>
                  <strong>30 minutos</strong> — atendimento em andamento há muito tempo sem
                  conclusão.
                </li>
              </ul>
            </li>
            <li>
              <strong>Reatribuição pela central:</strong> um chamado pode sair da sua fila se o
              operador decidir passá-lo a outro monitor. Isso é normal — não representa nenhuma
              advertência.
            </li>
            <li>
              <strong>Rejeição com justificativa:</strong> escreva o motivo com clareza (ex.:
              “estou atendendo outro chamado no bloco H”). O motivo fica registrado no histórico
              da solicitação.
            </li>
            <li>
              <strong>Escolha do monitor:</strong> o sistema não separa os chamados por subtipo de
              monitor. Na tela de designação, monitores de acessibilidade, de Libras e cuidadores
              aparecem juntos, e é o operador da Central quem escolhe o monitor adequado ao apoio
              pedido.
            </li>
            <li>
              <strong>Mais de um chamado ao mesmo tempo:</strong> a Central pode designar um novo
              chamado mesmo enquanto você está em atendimento. Só quem está{" "}
              <em>Fora de serviço</em> deixa de receber designações.
            </li>
          </ul>
        </section>



        <section aria-labelledby="s-nao" className="space-y-3">
          <h2 id="s-nao" className="flex items-center gap-2 text-xl font-semibold">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden /> O que não fazer
          </h2>
          <div className="rounded-md border-2 border-amber-500 bg-amber-50 p-4 dark:bg-amber-900/30">
            <ul className="list-disc space-y-2 pl-6">
              <li>Não deixe chamados abertos ao sair do turno — conclua ou peça reatribuição.</li>
              <li>Não use “Rejeitar” sem justificativa; a central precisa saber o motivo.</li>
              <li>
                Não compartilhe dados pessoais dos participantes fora do aplicativo (nome,
                telefone, condição de saúde).
              </li>
            </ul>
          </div>
        </section>

        <ReceberNotificacoesSection />

        <section aria-labelledby="s-ajuda" className="space-y-2">
          <h2 id="s-ajuda" className="flex items-center gap-2 text-xl font-semibold">
            <ShieldCheck className="h-5 w-5" aria-hidden /> Precisa de ajuda?
          </h2>
          <p className="text-muted-foreground">
            Fale com a Central de Acessibilidade pelo canal combinado da equipe. Registre
            protocolo (SBPC-xxxx), horário e o que aconteceu.
          </p>
        </section>
      </div>
    </PageLayout>
  );
}

// evita warning de import não utilizado quando os ícones forem removidos em ajustes futuros
void CheckCircle2; void ThumbsDown; void ThumbsUp;
