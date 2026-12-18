import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Baby, HeartPulse, MessageCircle, ShieldCheck, ThumbsDown, ThumbsUp } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { papeisComAcessoAoManual, MANUAIS } from "@/lib/manuais";
import { ReceberNotificacoesSection } from "@/components/manuais/ReceberNotificacoesSection";

const META = MANUAIS.find((m) => m.slug === "central-emergencia-operador")!;

export const Route = createFileRoute("/manuais/central-emergencia-operador")({
  head: () => ({
    meta: [
      { title: `${META.titulo} — SBPC 2026 na UFF` },
      { name: "description", content: META.resumo },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={papeisComAcessoAoManual(META)}>
      <ManualOperadorEmergencia />
    </RequireAuth>
  ),
});

function ManualOperadorEmergencia() {
  return (
    <PageLayout
      title={META.titulo}
      intro="Guia rápido para quem opera a Central de Emergências (criança perdida e emergência médica)."
    >
      <div className="space-y-8 text-sm leading-relaxed text-foreground">
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">O que este perfil faz</h2>
          <p>
            O operador da Central de Emergências recebe dois tipos de chamados críticos:{" "}
            <strong>criança perdida</strong> e <strong>emergência médica</strong>. Para cada um há
            uma decisão específica; o acionamento operacional (brigadistas, resgate,
            responsáveis) é feito <em>fora</em> do sistema.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Onde entra</h2>
          <p>
            Faça login em <code>/auth</code> e você é levado automaticamente para{" "}
            <code>/central-emergencia</code>. Também é possível chegar até a tela de login pela
            página principal do aplicativo, no ícone de cadeado (área restrita) no rodapé, ou
            acessar diretamente <code>/central-emergencia</code>. Os destaques críticos aparecem
            no topo: <em>Emergências em aberto</em> e{" "}
            <em>Crianças perdidas — aguardando validação</em>.
          </p>
        </section>

        <section className="space-y-3">
          <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
            <strong>Horário de operação (8h–20h BRT):</strong> das 20h às 8h, os botões da home e os
            formulários do participante são substituídos pela mensagem{" "}
            <em>“O horário de operação da Central de Apoio é das 8 às 20 horas”</em>, de forma
            automática. Nesse período não entram chamados novos.
          </p>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Baby className="h-5 w-5" aria-hidden /> Criança perdida
          </h2>

          <ol className="list-decimal space-y-3 pl-6">
            <li>
              Abra o card e confira <strong>nome, idade, descrição, roupa, foto</strong>, local do
              último avistamento e os dados do responsável.
            </li>
            <li>
              O atendimento ao chamado segue os protocolos definidos pela organização do evento,
              que não foram incorporados ao sistema. Você deve encaminhar as informações conforme
              esse protocolo. Para apoiar essa comunicação, o painel oferece o botão{" "}
              <span className="inline-flex items-center gap-1 font-semibold">
                <MessageCircle className="h-4 w-4" aria-hidden /> Copiar/WhatsApp
              </span>
              , que abre a mensagem pré-formatada com todos os dados do chamado e, quando houver,
              o link temporário da foto. A partir daí:
              <ul className="mt-2 list-disc space-y-2 pl-6">
                <li>
                  <strong>Contatos individuais cadastrados:</strong> marque os contatos e edite o
                  texto se quiser. <strong>Não existe envio em lote</strong>: para cada contato
                  marcado aparece um link <em>“Abrir WhatsApp — nome”</em>, que deve ser aberto
                  um a um; o envio final é feito por você dentro do WhatsApp. O botão{" "}
                  <strong>Fechar</strong> apenas encerra o diálogo, não envia nada. No celular a
                  transferência para o aplicativo é automática. No computador, é preciso ter o{" "}
                  <em>WhatsApp Desktop</em> instalado e logado previamente.
                </li>

                <li>
                  <strong>Copiar mensagem:</strong> use este botão para colar a mensagem em outros
                  aplicativos ou canais.
                </li>
                <li>
                  <strong>Grupos de WhatsApp:</strong> o WhatsApp{" "}
                  <strong>não expõe um número público de grupo</strong> que possa ser usado no
                  link <code>wa.me</code>/<code>api.whatsapp.com/send</code> — esse formato só
                  funciona para conversas com um número de telefone individual. Então, para
                  enviar a um grupo, você pode: (a) abrir o grupo manualmente e{" "}
                  <strong>colar</strong> a mensagem copiada; ou (b){" "}
                  <strong>cadastrar membros do grupo como contatos individuais</strong> e enviar
                  a mensagem para eles, para que encaminhem ao grupo, caso seja de interesse.
                </li>
              </ul>
              <p className="mt-2">
                Você pode cadastrar novos contatos a qualquer momento: na topbar do painel, ao
                lado do link do Manual, use o botão <strong>Contatos WhatsApp</strong> (abre{" "}
                <code>/contatos-whatsapp-emergencia</code>) para cadastrar, editar,
                ativar/desativar ou remover números. Não é necessário pedir ao admin.
              </p>
            </li>
            <li>
              O aplicativo devolve ao solicitante a instrução: <em>“A informação foi enviada para
              a Central de Emergência. Por favor, dirija-se ao Ponto de Informação (ver mapa
              abaixo).”</em> O mapa exibido é uma imagem cadastrada por um administrador do
              sistema (em <code>/admin → Ponto de encontro</code>) e pode ser alterada quando
              necessário.
            </li>
            <li>
              Quando a busca terminar, toque em{" "}
              <strong className="text-red-700">Encerrar</strong> e escolha o motivo:{" "}
              <strong>Criança encontrada</strong> ou <strong>Outro</strong> (neste caso é
              obrigatório informar o motivo). O motivo fica registrado no histórico.{" "}
              <strong>
                Ao encerrar, o link temporário da foto deixa de funcionar e a foto sai do
                sistema; o admin irá removê-la definitivamente do armazenamento.
              </strong>{" "}
              O link também expira automaticamente à meia-noite (horário de Brasília) do dia em
              que a solicitação foi criada, mesmo que o chamado ainda esteja aberto.
            </li>
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <HeartPulse className="h-5 w-5" aria-hidden /> Emergência médica
          </h2>
          <ol className="list-decimal space-y-2 pl-6">
            <li>
              Ao receber o chamado, avalie o tipo relatado, local e telefone de contato do
              solicitante. <strong>Nome e telefone são obrigatórios</strong> no formulário de
              emergência médica e aparecem em todas as visualizações do chamado: card da central,
              página do chamado (bloco <strong>Dados do Chamado</strong>), painel{" "}
              <strong>Acompanhamento</strong> do admin, link temporário e mensagem de WhatsApp.
            </li>

            <li>
              Toque em{" "}
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <ThumbsUp className="h-4 w-4" aria-hidden /> Aceitar
              </span>{" "}
              se o chamado for real. O aplicativo não dispara ação adicional — o acionamento dos
              brigadistas é feito por rádio/telefone, fora do sistema. Ao registrar a emergência,
              o solicitante recebe a seguinte notificação:{" "}
              <em>
                “As informações fornecidas foram enviadas para a Central de Emergências do evento
                e a Equipe Médica será notificada. Aguarde no local até que um brigadista vá ao
                seu encontro, ou que te contatem pelo telefone fornecido.”
              </em>
            </li>
            <li>
              Se for chamado improcedente (duplicado, teste, desistência), toque em{" "}
              <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                <ThumbsDown className="h-4 w-4" aria-hidden /> Rejeitar
              </span>{" "}
              informando o motivo.
            </li>
            <li>
              Para acionar equipes externas, use{" "}
              <span className="inline-flex items-center gap-1 font-semibold">
                <MessageCircle className="h-4 w-4" aria-hidden /> Copiar/WhatsApp
              </span>{" "}
              no card da emergência. O sistema monta a mensagem com os dados do chamado
              e gera um <strong>link temporário</strong> (endereço{" "}
              <code>/chamado/…</code>) que pode ser aberto por quem{" "}
              <strong>não tem cadastro</strong> no aplicativo. O link mostra apenas a
              visualização do chamado (dados, localização e mapa), sem permitir nenhuma
              ação.
            </li>
            <li>
              O link <strong>expira automaticamente</strong> no prazo configurado pelo
              admin (padrão: 60 minutos) e também deixa de funcionar assim que o chamado
              é encerrado — isso limita a circulação de dados pessoais. No card aparece{" "}
              <em>“Link ativo até HH:MM”</em> enquanto vale e{" "}
              <span className="font-semibold text-amber-700">“Link expirado”</span>{" "}
              depois. Use <strong>Reabilitar link</strong> para renovar o mesmo endereço
              por mais um período, ou <strong>Revogar link</strong> para derrubá-lo na
              hora.
            </li>
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Casos especiais</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Alertas sonoros:</strong> a cada nova emergência ou criança perdida o painel
              toca um alerta. Use o botão de mudo apenas se estritamente necessário.
            </li>
            <li>
              <strong>Rejeitar qualquer chamado:</strong> ao descartar (criança perdida) ou
              rejeitar (emergência médica), sempre com justificativa; o motivo é exibido no
              acompanhamento pelo solicitante.
            </li>
            <li>
              <strong>WhatsApp — contatos:</strong> tome cuidado ao enviar as mensagens — o
              correto é usar somente contatos pré-cadastrados e confiáveis. A própria Central de
              Emergências pode manter esses contatos pelo botão <strong>Contatos WhatsApp</strong>{" "}
              na topbar. Nunca envie a mensagem de criança perdida para pessoas estranhas.
            </li>
            <li>
              <strong>Fotos de criança perdida:</strong> o link temporário fica indisponível
              automaticamente quando o chamado é encerrado ou à meia-noite (horário de Brasília)
              do dia da criação. Mesmo assim, oriente todos os envolvidos a{" "}
              <strong>apagar as mensagens e imagens</strong> de seus dispositivos após o
              encerramento. A foto permanece no sistema até que um admin faça a remoção
              definitiva.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Painel Acompanhamento (administração)</h2>
          <p>
            A administração acompanha os chamados em <code>/admin</code>, no painel{" "}
            <strong>Acompanhamento</strong>: dois kanbans ao vivo (um por central), com link direto
            para cada central. As etapas da Central de Emergências ali são{" "}
            <em>Registradas</em> (aguardando validação), <em>Equipe acionada</em> (em busca /
            equipe a caminho) e <em>Encerradas</em> (concluídas ou canceladas) — são os mesmos
            chamados deste painel, apenas agrupados com nomes resumidos.
          </p>
        </section>



        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden /> O que não fazer
          </h2>
          <div className="rounded-md border-2 border-amber-500 bg-amber-50 p-4 dark:bg-amber-900/30">
            <ul className="list-disc space-y-2 pl-6">
              <li>
                Não valide ou encerre chamados de criança perdida sem confirmação de que a
                família se reencontrou.
              </li>
              <li>
                Não aceite emergência médica sem que alguém <em>fora</em> do sistema esteja
                efetivamente acionando os brigadistas.
              </li>
              <li>
                Este painel não recebe pedidos de acessibilidade ou transporte — esses são
                encaminhados pela Central de Acessibilidade.
              </li>
            </ul>
          </div>
        </section>

        <ReceberNotificacoesSection />

        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <ShieldCheck className="h-5 w-5" aria-hidden /> Precisa de ajuda?
          </h2>
          <p className="text-muted-foreground">
            Escale para o coordenador da central e, se necessário, para a coordenação geral do
            evento.
          </p>
        </section>
      </div>
    </PageLayout>
  );
}
