import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Apple, Smartphone, Monitor, Bell, CheckCircle2 } from "lucide-react";
import { PushEquipeToggle } from "@/components/PushEquipeToggle";

export const Route = createFileRoute("/instrucoes-notificacoes")({
  head: () => ({
    meta: [
      { title: "Como ativar notificações — SBPC 2026 na UFF" },
      {
        name: "description",
        content:
          "Passo a passo para atendentes e operadores da central instalarem o app e receberem notificações mesmo com o telefone bloqueado.",
      },
      { property: "og:title", content: "Como ativar notificações — SBPC 2026 na UFF" },
      {
        property: "og:description",
        content:
          "Passo a passo para atendentes e operadores da central instalarem o app e receberem notificações mesmo com o telefone bloqueado.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: InstrucoesPage,
});

type Plataforma = "android" | "ios" | "desktop";

function detectarPlataforma(): Plataforma {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "desktop";
}

function InstrucoesPage() {
  const [aba, setAba] = useState<Plataforma>("android");
  useEffect(() => {
    setAba(detectarPlataforma());
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={14} aria-hidden="true" /> Voltar
      </Link>

      <h1 className="mt-3 font-display text-2xl font-bold">
        Como receber notificações da central
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Este guia é para <strong>atendentes</strong> (monitores, motoristas) e{" "}
        <strong>operadores</strong> das centrais. Ao final, você receberá notificações
        sonoras no celular ou computador quando houver novos chamados, mesmo com o app
        fechado ou a tela bloqueada.
      </p>

      <div className="mt-5 rounded-2xl border border-border bg-card p-4">
        <p className="text-sm font-semibold">Depois de seguir o passo a passo, ative aqui:</p>
        <div className="mt-3">
          <PushEquipeToggle />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Plataformas">
        {(
          [
            { id: "android" as const, label: "Android", Icon: Smartphone },
            { id: "ios" as const, label: "iPhone / iPad", Icon: Apple },
            { id: "desktop" as const, label: "Computador", Icon: Monitor },
          ]
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            onClick={() => setAba(id)}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm ${
              aba === id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-secondary"
            }`}
          >
            <Icon size={14} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-4">
        {aba === "android" ? <Android /> : null}
        {aba === "ios" ? <IOS /> : null}
        {aba === "desktop" ? <Desktop /> : null}
      </div>

      <p className="mt-6 rounded-xl bg-primary/10 p-3 text-xs text-foreground">
        <CheckCircle2 size={14} className="mr-1 inline align-text-bottom text-primary" aria-hidden="true" />
        Depois de instalar e permitir notificações, volte a esta página (ou ao painel) e
        clique em <strong>Ativar notificações neste dispositivo</strong>. Faça isso em cada
        aparelho onde você usa o app.
      </p>
    </div>
  );
}

function Passo({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 rounded-xl border border-border bg-card p-3 text-sm">
      <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
        {n}
      </span>
      <div className="flex-1">{children}</div>
    </li>
  );
}

function Android() {
  return (
    <section>
      <h2 className="font-display text-lg font-semibold">
        <Smartphone size={16} className="mr-1 inline align-text-bottom" aria-hidden="true" />
        Android (Chrome)
      </h2>
      <ol className="mt-3 space-y-2">
        <Passo n={1}>Abra este site no <strong>Chrome</strong> do celular.</Passo>
        <Passo n={2}>
          Toque no menu <strong>⋮</strong> (três pontinhos, canto superior direito).
        </Passo>
        <Passo n={3}>
          Escolha <strong>Instalar app</strong> (ou <em>Adicionar à tela inicial</em>). Aceite a
          instalação — um ícone SBPC aparece na tela do celular.
        </Passo>
        <Passo n={4}>
          Abra o app pelo ícone da tela inicial e faça login com seu usuário e senha.
        </Passo>
        <Passo n={5}>
          Toque no botão <Bell size={12} className="inline align-text-bottom" aria-hidden="true" />{" "}
          <strong>Ativar notif.</strong> no topo do painel (ou aqui em cima nesta página) e
          autorize <strong>Permitir notificações</strong> quando o navegador perguntar.
        </Passo>
      </ol>
    </section>
  );
}

function IOS() {
  return (
    <section>
      <h2 className="font-display text-lg font-semibold">
        <Apple size={16} className="mr-1 inline align-text-bottom" aria-hidden="true" />
        iPhone / iPad (Safari)
      </h2>
      <div className="mt-2 rounded-xl border-2 border-amber-500 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        <strong>Atenção:</strong> no iPhone/iPad, ativar notificações{" "}
        <strong>dentro do Safari não funciona</strong>. A Apple só entrega notificações
        depois que o site é <strong>instalado na Tela de Início</strong> e aberto{" "}
        <strong>pelo ícone</strong>. Requer iOS 16.4 ou superior.
      </div>

      <ol className="mt-3 space-y-2">
        <Passo n={1}>
          Abra este site no <strong>Safari</strong> (não funciona no Chrome do iPhone).
        </Passo>
        <Passo n={2}>
          Toque no botão de <strong>Compartilhar</strong> (quadrado com seta para cima).
        </Passo>
        <Passo n={3}>
          Role e escolha <strong>Adicionar à Tela de Início</strong> → toque em{" "}
          <strong>Adicionar</strong>. Um ícone SBPC aparece na tela.
        </Passo>
        <Passo n={4}>
          <strong>Feche o Safari</strong> e abra o app <strong>somente pelo ícone da tela
          inicial</strong>. Faça login.
        </Passo>
        <Passo n={5}>
          Toque em <strong>Ativar notif.</strong> no topo do painel e escolha{" "}
          <strong>Permitir</strong> quando o iOS perguntar.
        </Passo>
      </ol>
    </section>
  );
}

function Desktop() {
  return (
    <section>
      <h2 className="font-display text-lg font-semibold">
        <Monitor size={16} className="mr-1 inline align-text-bottom" aria-hidden="true" />
        Computador (Chrome / Edge)
      </h2>
      <ol className="mt-3 space-y-2">
        <Passo n={1}>Abra este site no <strong>Chrome</strong> ou <strong>Edge</strong>.</Passo>
        <Passo n={2}>Faça login com seu usuário e senha.</Passo>
        <Passo n={3}>
          <strong>Opcional (recomendado):</strong> clique no ícone{" "}
          <em>instalar</em> na barra de endereço (um monitor com seta ↓) e escolha{" "}
          <strong>Instalar</strong>. O app abre em janela própria.
        </Passo>
        <Passo n={4}>
          Clique em <Bell size={12} className="inline align-text-bottom" aria-hidden="true" />{" "}
          <strong>Ativar notif.</strong> no topo do painel e escolha{" "}
          <strong>Permitir</strong>.
        </Passo>
        <Passo n={5}>
          Verifique se as notificações do sistema operacional estão habilitadas para o navegador
          e se o modo <em>Não perturbe</em> / <em>Foco</em> não está ativo.
        </Passo>
      </ol>
    </section>
  );
}
