import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Apple,
  ArrowLeftRight,
  Bell,
  Clock,
  ExternalLink,
  Monitor,
  Radio,
  ShieldCheck,
  Smartphone,
  ThumbsDown,
  Users,
} from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { papeisComAcessoAoManual, MANUAIS } from "@/lib/manuais";

const META = MANUAIS.find((m) => m.slug === "central-acessibilidade-operador")!;

export const Route = createFileRoute("/manuais/central-acessibilidade-operador")({
  head: () => ({
    meta: [
      { title: `${META.titulo} — SBPC 2026 na UFF` },
      { name: "description", content: META.resumo },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={papeisComAcessoAoManual(META)}>
      <ManualOperadorAcessibilidade />
    </RequireAuth>
  ),
});

function ManualOperadorAcessibilidade() {
  return (
    <PageLayout
      title={META.titulo}
      intro="Guia rápido para quem opera a Central de Acessibilidade."
    >
      <div className="space-y-8 text-sm leading-relaxed text-foreground">
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Radio className="h-5 w-5" aria-hidden /> O que este perfil faz
          </h2>
          <p>
            O operador da Central de Acessibilidade faz a triagem dos pedidos de acessibilidade e
            transporte adaptado, designa monitores/motoristas, acompanha o andamento em tempo real
            e reatribui ou rejeita chamados quando necessário.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Como entrar no aplicativo</h2>
          <p>
            Após o login — que você pode fazer em <code>ajudasbpc.uff.br/auth</code> ou pela página
            principal, na <strong>Área restrita</strong> —, você é levado para{" "}
            <code>/central-acessibilidade</code>, com painel em colunas: <em>Novas / Triagem</em>,{" "}
            <em>Designadas</em>, <em>Em andamento</em> e <em>Concluídas (recentes)</em>, além de
            outras informações úteis de monitoramento.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Passo a passo do fluxo principal</h2>
          <ol className="list-decimal space-y-2 pl-6">
            <li>
              Confira as <strong>Novas / Triagem</strong>. Cada card mostra tipo do pedido, local,
              nome/telefone do solicitante e observações.
            </li>
            <li>
              Toque em <strong>Designar</strong>. O sistema já lista apenas os atendentes
              compatíveis com o tipo do pedido; escolha o atendente. Em pedidos de transporte,
              selecione antes o veículo adequado (cadeira de rodas ou mobilidade reduzida) — a
              lista de motoristas se ajusta à escolha. Quando você designa um chamado, o atendente
              é notificado na tela do aplicativo.
            </li>
            <li>
              Acompanhe a coluna <strong>Designadas</strong>. O card mostra há quanto tempo o
              chamado está aguardando o aceite do atendente. Esse status significa que o atendente
              ainda não aceitou o chamado.
            </li>
            <li>
              Quando o atendente aceitar, o chamado migra automaticamente para{" "}
              <strong>Em andamento</strong>. Quando o atendente concluir o atendimento, o chamado
              vai para <em>Concluídas (recentes)</em>.
            </li>
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Clock className="h-5 w-5" aria-hidden /> Casos especiais
          </h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Relógios de alerta:</strong> a central acompanha três tempos diferentes,
              hoje configurados assim (os administradores podem alterar esses valores a qualquer
              momento):
              <ul className="mt-1 list-disc space-y-1 pl-6">
                <li>
                  <strong>3 minutos</strong> — chamado na triagem ainda sem designação.
                </li>
                <li>
                  <strong className="text-red-700">5 minutos</strong> — chamado designado e ainda
                  não aceito pelo atendente: o card fica destacado em vermelho. Considere{" "}
                  <strong>reatribuir</strong> para outro atendente.
                </li>
                <li>
                  <strong>30 minutos</strong> — atendimento em andamento há muito tempo sem
                  conclusão.
                </li>
              </ul>
            </li>
            <li>
              <strong className="text-yellow-700">Destaque amarelo no retorno:</strong> quando o
              atendente rejeita o chamado, ele volta à triagem com destaque amarelo e a
              justificativa aparece nos detalhes.
            </li>


            <li>
              <span className="inline-flex items-center gap-1 font-semibold"><ArrowLeftRight className="h-4 w-4" aria-hidden /> Reatribuir:</span>{" "}
              use quando quiser trocar o atendente designado. O histórico registra cada troca.
            </li>
            <li>
              <span className="inline-flex items-center gap-1 font-semibold"><ThumbsDown className="h-4 w-4" aria-hidden /> Rejeitar (central):</span>{" "}
              qualquer pedido pode ser rejeitado pela central. Escolha um dos{" "}
              <strong>motivos pré-definidos</strong> (Solicitação duplicada, Informações
              insuficientes, Fora do escopo da central, Chamado falso ou teste ou Outros).
              O campo de texto é opcional para detalhes adicionais e{" "}
              <strong>obrigatório apenas quando o motivo é “Outros”</strong> (mínimo de 3
              caracteres). O motivo aparece para o solicitante em{" "}
              <code>/solicitacao/&lt;protocolo&gt;</code>.
            </li>

            <li>
              <strong>Tipo de monitor certo:</strong> pedidos de Libras devem ir para monitor de
              Libras; pedidos de apoio de cuidador, para monitor cuidador; demais pedidos de
              acessibilidade, para monitor de acessibilidade.
            </li>
            <li>
              <strong>Transporte acessível:</strong> os pedidos de transporte devem ser
              encaminhados para os motoristas, e o carro selecionado deve ser o próprio para o caso
              (mobilidade reduzida ou cadeirante).
            </li>
            <li>
              <strong>Tela do chamado de transporte:</strong> a equipe (central, monitores e
              motoristas) vê os dados do solicitante, o card <strong>Locais</strong> (local
              informado, ponto de embarque e ponto de desembarque) e a linha do tempo. O
              solicitante vê outra tela: um aviso orientando dirigir-se ao ponto de embarque e
              alertando sobre possível espera por protocolos de segurança, um resumo do pedido e o
              mapa com o ponto de embarque — sem linha do tempo.
            </li>
            <li>
              <strong>Horário de operação (8h–20h, horário de Brasília):</strong> fora dessa faixa,
              todos os botões da home e os formulários de solicitação são substituídos pela
              mensagem <em>“O horário de operação da Central de Apoio é das 8 às 20 horas”</em>. A
              entrada e a saída desse modo são automáticas.
            </li>
            <li>

              <strong>Intervalo dos motoristas (12:00–12:30, horário de Brasília):</strong> todos os
              dias, nesse intervalo, o pedido de transporte fica bloqueado para o participante, que
              vê a mensagem <em>“Intervalo dos motoristas - serviço retorna às 12:30”</em>. Espere
              uma queda de chamados novos no período; chamados já abertos seguem normalmente.
            </li>
            <li>
              <strong>Embarque igual ao desembarque:</strong> quando o sistema calcula o mesmo ponto
              de embarque e desembarque, o pedido de transporte é bloqueado e o participante é
              direcionado ao formulário de <strong>apoio para mobilidade reduzida</strong>. Esses
              casos chegam à central como chamados de acessibilidade, não de transporte.
            </li>

          </ul>

        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Users className="h-5 w-5" aria-hidden /> Equipe: painéis no fim da página
          </h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Em serviço agora:</strong> resumo por categoria coordenada pela central —{" "}
              <strong>Monitores</strong>, <strong>Monitores de Libras</strong>,{" "}
              <strong>Monitores cuidadores</strong> e <strong>Motoristas</strong>. Cada linha
              mostra quantos estão disponíveis, quantos em atendimento e o total de ativos; a
              linha fica destacada quando não há ninguém disponível e existem pedidos pendentes.
              Clique na categoria para ver os nomes.
            </li>
            <li>
              <strong>Atendentes:</strong> a equipe completa da central aparece em caixas por
              categoria (Monitores, Libras, Cuidadores e Motoristas). Em cada caixa, a lista é
              ordenada por status: primeiro <strong>Em atendimento</strong>, depois{" "}
              <strong>Em serviço</strong> e por último <strong>Fora de serviço</strong>. Para os
              motoristas, aparece também o veículo (cadeira de rodas ou mobilidade reduzida).
            </li>
            <li>
              <strong>Alterar status pela central:</strong> use o botão{" "}
              <strong>Colocar fora de serviço</strong> ou <strong>Colocar em serviço</strong> ao
              lado do nome. Se o atendente estiver em atendimento, o sistema pede confirmação e os
              chamados abertos continuam atribuídos (reatribua se necessário). O atendente recebe
              aviso e push com o texto: “Seu status foi alterado. Entre em contato com a Central de
              acessibilidade”.
            </li>
            <li>
              Note que, prioritariamente, é o próprio atendente que deve manter o seu status
              (marcando se está “em serviço” ou “fora de serviço”). A funcionalidade de permitir à
              Central mudar esse status foi prevista para situações excepcionais, como a de um
              atendente que esqueceu de registrar a mudança de status, por exemplo.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden /> O que não fazer
          </h2>
          <div className="rounded-md border-2 border-amber-500 bg-amber-50 p-4 dark:bg-amber-900/30">
            <ul className="list-disc space-y-2 pl-6">
              <li>Não deixe pedidos vermelhos parados — reatribua ou rejeite com motivo.</li>
              <li>Escolha sempre o motivo de rejeição mais adequado; o solicitante lê o motivo.</li>
              <li>
                Os pedidos de emergência ou criança perdida vão para a{" "}
                <strong>Central de Emergências</strong> e não para a Central de Acessibilidade.
              </li>
            </ul>
          </div>
        </section>

        <section aria-labelledby="s-notificacoes" className="space-y-3">
          <h2 id="s-notificacoes" className="flex items-center gap-2 text-xl font-semibold">
            <Bell className="h-5 w-5" aria-hidden /> Receber notificações no celular ou computador
          </h2>
          <p>
            A interface e os fluxos da Central de Acessibilidade foram desenhados para serem
            operados em telas grandes (computador, e não celular). Para ativar as notificações,
            siga as instruções abaixo.
          </p>

          <div className="rounded-md border border-border bg-card p-3 text-xs">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <Monitor className="h-4 w-4" aria-hidden /> Computador (Chrome/Edge)
            </p>
            <ol className="mt-2 list-decimal space-y-1 pl-4">
              <li>Abra o site no Chrome ou Edge e faça login.</li>
              <li>
                Opcional: clique em <em>Instalar</em> na barra de endereço para abrir em janela
                própria.
              </li>
              <li>Toque em <strong>Ativar notif.</strong> no topo do painel e permita.</li>
              <li>Confira que o modo Não perturbe/Foco está desligado.</li>
            </ol>
          </div>

          <p>
            Em casos excepcionais de acompanhar a Central de Acessibilidade pelo celular, você deve
            autorizar as notificações no dispositivo. Para que novos chamados cheguem até você mesmo
            com o app fechado ou a tela bloqueada, é preciso <strong>instalar o aplicativo</strong>{" "}
            (PWA) no aparelho e <strong>autorizar as notificações</strong>. Faça isso em cada
            dispositivo que você usa no evento.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-card p-3 text-xs">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Smartphone className="h-4 w-4" aria-hidden /> Android (Chrome)
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-4">
                <li>Abra o site no Chrome do celular.</li>
                <li>Menu <strong>⋮</strong> → <strong>Instalar app</strong>.</li>
                <li>Abra pelo ícone e faça login.</li>
                <li>Toque em <strong>Ativar notif.</strong> no topo do painel e permita.</li>
              </ol>
            </div>

            <div className="rounded-md border border-border bg-card p-3 text-xs">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Apple className="h-4 w-4" aria-hidden /> iPhone / iPad (Safari)
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-4">
                <li>Abra o site no <strong>Safari</strong> (iOS 16.4+).</li>
                <li>
                  Botão <strong>Compartilhar</strong> → <strong>Adicionar à Tela de Início</strong>.
                </li>
                <li>
                  Abra o app <strong>somente pelo ícone</strong> da tela inicial (dentro do Safari
                  não funciona).
                </li>
                <li>Faça login e toque em <strong>Ativar notif.</strong>, escolhendo permitir.</li>
              </ol>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Se o botão <strong>Ativar notif.</strong> não aparecer, o app ainda não foi instalado ou
            o navegador/sistema não dá suporte a notificações — no iPhone/iPad é obrigatório abrir
            pelo ícone da Tela de Início.
          </p>

          <Link
            to="/instrucoes-notificacoes"
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-secondary"
          >
            <ExternalLink className="h-4 w-4" aria-hidden /> Ver guia completo passo a passo
          </Link>
        </section>

        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <ShieldCheck className="h-5 w-5" aria-hidden /> Precisa de ajuda?
          </h2>
          <p className="text-muted-foreground">
            Escale para o coordenador da central. Registre protocolo (SBPC-xxxx) e o passo em que
            travou.
          </p>
        </section>
      </div>
    </PageLayout>
  );
}
