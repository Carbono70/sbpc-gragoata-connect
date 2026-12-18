import { Link } from "@tanstack/react-router";
import { Bell, Smartphone, Apple, Monitor, ExternalLink } from "lucide-react";

/**
 * Seção reutilizável nos manuais explicando como instalar o app (PWA) e
 * ativar as notificações push para receber alertas de novos chamados
 * mesmo com o telefone bloqueado ou o app fechado.
 *
 * O guia completo (com abas por plataforma) fica em /instrucoes-notificacoes.
 */
export function ReceberNotificacoesSection() {
  return (
    <section aria-labelledby="s-notificacoes" className="space-y-3">
      <h2 id="s-notificacoes" className="flex items-center gap-2 text-xl font-semibold">
        <Bell className="h-5 w-5" aria-hidden /> Receber notificações no celular ou computador
      </h2>
      <p>
        Para que novos chamados cheguem até você mesmo com o app fechado ou a tela
        bloqueada, é preciso <strong>instalar o aplicativo</strong> (PWA) no aparelho e{" "}
        <strong>autorizar as notificações</strong>. Faça isso em cada dispositivo que você
        usa no evento.
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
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
            <li>Botão <strong>Compartilhar</strong> → <strong>Adicionar à Tela de Início</strong>.</li>
            <li>
              Abra o app <strong>somente pelo ícone</strong> da tela inicial (dentro do Safari
              não funciona).
            </li>
            <li>Faça login e toque em <strong>Ativar notif.</strong>, escolhendo permitir.</li>
          </ol>
        </div>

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
            <li>Confira que o modo <em>Não perturbe</em>/<em>Foco</em> está desligado.</li>
          </ol>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Se o botão <strong>Ativar notif.</strong> não aparecer, o app ainda não foi instalado
        ou o navegador/sistema não dá suporte a notificações — no iPhone/iPad é obrigatório
        abrir pelo ícone da Tela de Início.
      </p>

      <Link
        to="/instrucoes-notificacoes"
        className="inline-flex items-center gap-1.5 rounded-md border border-primary bg-primary/10 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/20"
      >
        <ExternalLink className="h-4 w-4" aria-hidden /> Ver guia completo passo a passo
      </Link>
    </section>
  );
}
