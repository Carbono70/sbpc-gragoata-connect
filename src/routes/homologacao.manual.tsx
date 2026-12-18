import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, AlertTriangle, ShieldCheck, Play, LogOut } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { ReceberNotificacoesSection } from "@/components/manuais/ReceberNotificacoesSection";

export const Route = createFileRoute("/homologacao/manual")({
  head: () => ({
    meta: [
      { title: "Manual do Homologador — SBPC 2026 na UFF" },
      {
        name: "description",
        content:
          "Guia para homologadores testarem o aplicativo de apoio da SBPC 2026 com segurança, sem contaminar dados operacionais.",
      },
      { property: "og:title", content: "Manual do Homologador — SBPC 2026" },
      {
        property: "og:description",
        content:
          "Como ativar o modo homologação, simular papéis e conduzir testes de ponta a ponta no aplicativo.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={["homologador", "admin", "super"]}>
      <ManualHomologador />
    </RequireAuth>
  ),
});

const PAPEIS: Array<{ papel: string; label: string; rota: string; descricao: string }> = [
  { papel: "monitor_acessibilidade", label: "Monitor (acessibilidade)", rota: "/monitor", descricao: "Recebe designações da Central de Acessibilidade, aceita/rejeita e conclui atendimentos." },
  { papel: "monitor_libras", label: "Monitor Libras", rota: "/monitor", descricao: "Mesmo fluxo do monitor, especializado em Libras." },
  { papel: "monitor_cuidador", label: "Monitor Cuidador", rota: "/monitor", descricao: "Mesmo fluxo do monitor, para apoio de cuidador." },
  { papel: "motorista", label: "Motorista", rota: "/atendente", descricao: "Recebe pedidos de transporte adaptado, muda status e conclui a viagem." },
  { papel: "operador_acessibilidade", label: "Operador — Central de Acessibilidade", rota: "/central-acessibilidade", descricao: "Triagem, designação e reatribuição de chamados de acessibilidade e transporte." },
  { papel: "coordenador_acessibilidade", label: "Coordenador — Central de Acessibilidade", rota: "/central-acessibilidade", descricao: "Mesmo painel do operador, com visão de coordenação." },
  { papel: "operador_emergencia", label: "Operador — Central de Emergências", rota: "/central-emergencia", descricao: "Valida/descarta criança perdida (com envio via WhatsApp) e aceita/rejeita emergências médicas." },
  { papel: "coordenador_emergencia", label: "Coordenador — Central de Emergências", rota: "/central-emergencia", descricao: "Mesmas ações do operador de emergências, com visão de coordenação." },
  { papel: "qrcode_operador", label: "Operador de QR codes", rota: "/qrcodes", descricao: "Cadastra e ajusta pontos de QR code em campo, sem passar pelo /admin." },
  { papel: "equipe_app", label: "Equipe App", rota: "/", descricao: "Perfil interno de apoio à operação do aplicativo. No sistema real, tem acesso a /admin apenas na seção Usuários, podendo gerenciar somente Monitor, Monitor Libras, Monitor Cuidador e Motorista (inclusive convite por WhatsApp e reenvio do link de definição de senha). Em homologação, a simulação cobre apenas a navegação pública." },
  { papel: "solicitante", label: "Solicitante (formulários públicos)", rota: "/", descricao: "Simula um participante do evento preenchendo os formulários públicos." },
];

function ManualHomologador() {
  return (
    <PageLayout
      title="Manual do Homologador"
      intro="Como usar o modo homologação para se familiarizar com o sistema e testar funcionalidades sem interferir na operação real."
    >
      <div className="space-y-8 text-sm leading-relaxed text-foreground">
        <section aria-labelledby="s-oque" className="space-y-3">
          <h2 id="s-oque" className="flex items-center gap-2 text-xl font-semibold">
            <BookOpen className="h-5 w-5" aria-hidden /> O que é o modo homologação
          </h2>
          <p>
            O modo homologação permite que um usuário com o papel <strong>homologador</strong> atue
            temporariamente em qualquer papel operacional do sistema (exceto administrador),
            passando por todas as telas como se fosse um monitor, motorista, operador de central,
            operador de QR code ou até mesmo um participante preenchendo um formulário público.
          </p>
          <p>
            Todos os registros criados enquanto o modo está ativo ficam marcados com{" "}
            <code className="rounded bg-muted px-1">ambiente = "homologacao"</code> no banco. Eles{" "}
            <strong>não aparecem</strong> nas telas da operação real, e a operação real não aparece
            nas suas telas quando você está em homologação. Ou seja, os dois mundos ficam
            segregados.
          </p>
        </section>

        <section aria-labelledby="s-ativar" className="space-y-3">
          <h2 id="s-ativar" className="flex items-center gap-2 text-xl font-semibold">
            <Play className="h-5 w-5" aria-hidden /> Como ativar e desativar
          </h2>
          <ol className="list-decimal space-y-2 pl-6">
            <li>
              Faça login normalmente em <code>/auth</code> com o seu usuário de homologador.
            </li>
            <li>
              No canto superior esquerdo aparecerá a faixa amarela com o botão{" "}
              <strong>“Homologação: desligada”</strong>. Clique nele para ativar — o botão passa a{" "}
              <strong>“HOMOLOGAÇÃO ATIVA”</strong>.
            </li>
            <li>
              Ao lado, aparece <em>“atuar como: escolher papel…”</em>. Escolha um dos papéis
              listados abaixo. O sistema navega automaticamente para a rota correspondente àquele
              papel.
            </li>
            <li>
              Para trocar de papel a qualquer momento, clique em <em>“atuar como”</em> novamente e
              escolha outro papel da lista.
            </li>
            <li className="flex items-start gap-2">
              <LogOut className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                Ao terminar seus testes, <strong>clique no botão “HOMOLOGAÇÃO ATIVA”</strong> para
                desligar. Isso é importante para você não se confundir depois com dados de
                homologação.
              </span>
            </li>
          </ol>
        </section>

        <section aria-labelledby="s-papeis" className="space-y-3">
          <h2 id="s-papeis" className="text-xl font-semibold">
            Papéis disponíveis para simular
          </h2>
          <p>
            Os papéis abaixo podem ser assumidos com um clique. Os papéis de{" "}
            <strong>administrador</strong> e <strong>superusuário</strong> não podem ser simulados
            em nenhuma hipótese.
          </p>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/60">
                <tr>
                  <th className="px-3 py-2 font-semibold">Papel</th>
                  <th className="px-3 py-2 font-semibold">Rota</th>
                  <th className="px-3 py-2 font-semibold">O que faz</th>
                </tr>
              </thead>
              <tbody>
                {PAPEIS.map((p) => (
                  <tr key={p.papel} className="border-t border-border align-top">
                    <td className="px-3 py-2 font-medium">{p.label}</td>
                    <td className="px-3 py-2">
                      <code className="rounded bg-muted px-1">{p.rota}</code>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{p.descricao}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Observação: o papel “equipe médica” foi descontinuado. A Central de Emergências apenas
            aceita ou rejeita o chamado; o acionamento dos brigadistas é feito fora do sistema.
          </p>
        </section>

        <section aria-labelledby="s-fluxos" className="space-y-3">
          <h2 id="s-fluxos" className="text-xl font-semibold">Fluxos sugeridos para testar</h2>

          <div className="space-y-4">
            <div>
              <h3 className="font-semibold">1. Como solicitante (participante do evento)</h3>
              <ul className="mt-1 list-disc space-y-1 pl-6">
                <li>
                  Ative o modo homologação como <em>Solicitante</em>, abra o app em{" "}
                  <code>/</code> e experimente os quatro botões da home:{" "}
                  <code>/acessibilidade</code>, <code>/transporte</code>, <code>/emergencia</code>{" "}
                  e <code>/crianca-perdida</code>.
                </li>
                <li>Preencha os formulários e guarde o número do protocolo gerado.</li>
                <li>
                  Acompanhe o andamento em <code>/solicitacao/&lt;protocolo&gt;</code> — o mesmo
                  link também é acessível pela lista em <code>/minhas-solicitacoes</code>.
                </li>
                <li>
                  <strong>Horário de operação:</strong> entre <strong>20:00 e 8:00</strong> (horário
                  de Brasília), confirme que os botões da home e os formulários de emergência,
                  criança perdida, acessibilidade e transporte são substituídos pela mensagem{" "}
                  <em>“O horário de operação da Central de Apoio é das 8 às 20 horas”</em>.
                </li>
                <li>

                  <strong>Intervalo dos motoristas:</strong> entre <strong>12:00 e 12:30</strong>{" "}
                  (horário de Brasília), confirme que o botão de transporte é substituído pela
                  mensagem <em>“Intervalo dos motoristas - serviço retorna às 12:30”</em>, tanto na
                  home quanto no formulário.
                </li>
                <li>
                  <strong>Embarque igual ao desembarque:</strong> escolha origem e destino que
                  resultem no mesmo ponto e confirme que o envio é bloqueado e que aparece o link
                  para o apoio de mobilidade reduzida (que abre o formulário de acessibilidade já
                  com a categoria selecionada).
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold">2. Como monitor ou motorista</h3>
              <ul className="mt-1 list-disc space-y-1 pl-6">
                <li>
                  Assuma um dos monitores ou o motorista. Marque-se como{" "}
                  <strong>“Entrar em serviço”</strong> para receber designações.
                </li>
                <li>
                  Quando um chamado chegar, teste <strong>aceitar</strong> e{" "}
                  <strong>rejeitar</strong> (com justificativa) — a rejeição devolve o chamado à
                  triagem em amarelo.
                </li>

                <li>Percorra os status até concluir e volte ao status disponível.</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold">3. Como operador/coordenador da Central de Acessibilidade</h3>
              <ul className="mt-1 list-disc space-y-1 pl-6">
                <li>Faça triagem de novos chamados, designe para um monitor/motorista.</li>
                <li>
                  Reatribua um chamado que estiver há mais de 5 minutos designado sem ser aceito
                  (fica destacado em vermelho).
                </li>
                <li>Rejeite um chamado com justificativa e confira o motivo no histórico.</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold">4. Como operador/coordenador da Central de Emergências</h3>
              <ul className="mt-1 list-disc space-y-1 pl-6">
                <li>
                  <strong>Criança perdida:</strong> valide ou descarte o chamado; teste o envio da
                  mensagem por WhatsApp para um contato pré-cadastrado.
                </li>
                <li>
                  <strong>Emergência médica:</strong> o chamado não tem aceitar/rejeitar. Teste{" "}
                  <strong>Copiar/WhatsApp</strong> (que gera um link temporário do chamado) e{" "}
                  <strong>Encerrar</strong> — a coordenação com os brigadistas é feita fora do
                  sistema.
                </li>
              </ul>
            </div>


            <div>
              <h3 className="font-semibold">5. Como operador de QR codes</h3>
              <ul className="mt-1 list-disc space-y-1 pl-6">
                <li>
                  Entre em <code>/qrcodes</code>, escaneie ou informe manualmente um número, e
                  cadastre o ponto. Se estiver em área externa, use a captura de GPS.
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section aria-labelledby="s-cuidados" className="space-y-3">
          <h2 id="s-cuidados" className="flex items-center gap-2 text-xl font-semibold">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden /> Cuidados obrigatórios
          </h2>
          <div className="rounded-md border-2 border-amber-500 bg-amber-50 p-4 dark:bg-amber-900/30">
            <ul className="list-disc space-y-2 pl-6">
              <li>
                Mesmo com a segregação por <code>ambiente</code>, <strong>não use dados sensíveis
                reais</strong> (documentos, endereços residenciais, fotos de crianças reais).
                Prefira dados fictícios.
              </li>
              <li>
                Ao testar o envio de <strong>WhatsApp de criança perdida</strong>, use apenas
                números da equipe de homologação — nunca números de terceiros ou grupos de
                brigadistas reais.
              </li>
              <li>
                <strong>Notificações push</strong> podem chegar a dispositivos reais inscritos
                (nas centrais e nos atendentes). Combine com a coordenação antes de rodar testes
                em massa.
              </li>
              <li>
                Ao encerrar a sessão de testes, <strong>desligue o modo homologação</strong> para
                não navegar por engano em dados de teste depois.
              </li>
              <li>
                Evite testar próximo ao horário de abertura do evento (26/07 às 17h) — a operação
                real precisa da atenção da equipe.
              </li>
              <li>
                Você <strong>nunca</strong> tem acesso às telas de <code>/admin</code>. Se
                precisar cadastrar um usuário ou local, peça ao administrador.
              </li>
            </ul>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">O que existe apenas na administração</h2>
          <p>
            Estas funcionalidades não podem ser simuladas em homologação, mas é útil conhecê-las ao
            reportar problemas:
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>
              <strong>Acompanhamento:</strong> painel que abre por padrão em <code>/admin</code>,
              no topo da página, com dois kanbans ao vivo (Central de Acessibilidade:{" "}
              <em>Novas / Triagem, Designadas, Em andamento, Encerradas</em>; Central de
              Emergências: <em>Registradas, Equipe acionada, Encerradas</em>) e link direto para
              cada central.
            </li>
            <li>
              <strong>Usuários:</strong> convite e reenvio do link de definição de senha (validade
              de 24 horas), envio do convite por <strong>WhatsApp</strong> e cadastro de equipes em
              lote. O papel <strong>Equipe App</strong> acessa essa seção com escopo reduzido.
            </li>
          </ul>
        </section>


        <section aria-labelledby="s-reportar" className="space-y-3">
          <h2 id="s-reportar" className="flex items-center gap-2 text-xl font-semibold">
            <ShieldCheck className="h-5 w-5" aria-hidden /> Como reportar problemas
          </h2>
          <p>
            Ao encontrar um comportamento inesperado, registre:
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Papel que você estava simulando e a rota (URL) onde ocorreu.</li>
            <li>Passos para reproduzir e o que você esperava que acontecesse.</li>
            <li>Se possível, o número de protocolo (SBPC-xxxx) envolvido.</li>
            <li>Print da tela e horário aproximado.</li>
          </ul>
          <p className="text-muted-foreground">
            Envie para o canal combinado com a coordenação do evento.
          </p>
        </section>

        <ReceberNotificacoesSection />
      </div>
    </PageLayout>
  );
}
