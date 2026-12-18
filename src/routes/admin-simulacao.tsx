import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Zap, Eraser, Accessibility, Bus, Ambulance, Baby } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { useSolicitacoes } from "@/lib/solicitacoes";
import { useMonitores } from "@/lib/admin-store";
import {
  criarSolicitacaoAvulsa,
  limparMonitoresSeed,
  limparSolicitacoesSeed,
  popularMonitores,
  popularSolicitacoes,
  SEED_TAG,
} from "@/lib/seed";

export const Route = createFileRoute("/admin-simulacao")({
  head: () => ({
    meta: [
      { title: "Simulação SBPC — Painel administrativo" },
      { name: "description", content: "Ferramentas internas para popular e limpar dados de demonstração da SBPC 2026." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={["admin", "super", "coordenador"]}>
      <SimulacaoPage />
    </RequireAuth>
  ),
});

type Msg = { tom: "ok" | "erro"; texto: string };

function SimulacaoPage() {
  const solicitacoes = useSolicitacoes();
  const monitores = useMonitores();
  const [msg, setMsg] = useState<Msg | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  const seedCount = solicitacoes.filter((s) => s.observacaoInterna?.startsWith(SEED_TAG)).length;

  async function run(label: string, fn: () => Promise<string> | string) {
    setLoading(label);
    setMsg(null);
    try {
      const r = await fn();
      setMsg({ tom: "ok", texto: r });
    } catch (e) {
      console.error(e);
      setMsg({ tom: "erro", texto: e instanceof Error ? e.message : "Erro inesperado." });
    } finally {
      setLoading(null);
    }
  }

  return (
    <PageLayout
      title="Simulação SBPC"
      intro="Ferramentas internas para popular o sistema com dados de demonstração e testar os fluxos completos do app."
    >
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <Link
          to="/admin"
          className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3 py-1.5 hover:bg-secondary"
        >
          ← Voltar ao painel
        </Link>
        <Link
          to="/monitor"
          className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3 py-1.5 hover:bg-secondary"
        >
          Abrir tela do monitor
        </Link>
      </div>

      <section aria-labelledby="status-h" className="mb-5 rounded-2xl border border-border bg-card p-4">
        <h2 id="status-h" className="font-display text-lg font-semibold">Estado atual</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card label="Solicitações no banco" value={solicitacoes.length} />
          <Card label="Marcadas como simuladas" value={seedCount} />
          <Card label="Monitores cadastrados" value={monitores.length} />
          <Card label="Veículos adaptados" value={2} />
        </dl>
      </section>

      {msg ? (
        <p
          role="status"
          className={`mb-4 rounded-xl border px-3 py-2 text-sm ${
            msg.tom === "ok"
              ? "border-success/40 bg-success/10 text-foreground"
              : "border-destructive/40 bg-destructive/10 text-foreground"
          }`}
        >
          {msg.texto}
        </p>
      ) : null}

      <section aria-labelledby="popular-h" className="mb-5 rounded-2xl border border-border bg-card p-4">
        <h2 id="popular-h" className="font-display text-lg font-semibold">Popular banco com dados de teste</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Cria 16 monitores (10 regulares + 6 de acessibilidade) e 56 solicitações distribuídas entre os
          tipos. Todos os registros ficam marcados como <code>{SEED_TAG}</code> para limpeza segura.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Botao
            tom="primary"
            disabled={loading !== null}
            loading={loading === "popular"}
            onClick={() =>
              run("popular", async () => {
                const m = popularMonitores();
                const s = await popularSolicitacoes();
                return `Criados ${m} monitores novos e ${s} solicitações simuladas.`;
              })
            }
          >
            <Zap size={20} strokeWidth={2.25} aria-hidden="true" /> Popular banco com dados de teste
          </Botao>
          <Botao
            tom="danger"
            disabled={loading !== null}
            loading={loading === "limpar"}
            onClick={() =>
              run("limpar", async () => {
                const s = await limparSolicitacoesSeed();
                const m = limparMonitoresSeed();
                return `Removidas ${s} solicitações e ${m} monitores simulados.`;
              })
            }
          >
            <Eraser size={20} strokeWidth={2.25} aria-hidden="true" /> Limpar dados simulados
          </Botao>
        </div>
      </section>

      <section aria-labelledby="avulso-h" className="mb-5 rounded-2xl border border-border bg-card p-4">
        <h2 id="avulso-h" className="font-display text-lg font-semibold">Criar solicitações individuais</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Útil para testar o fluxo ao vivo: o card aparece imediatamente na tela do monitor.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Botao
            tom="accent"
            disabled={loading !== null}
            loading={loading === "av-acess"}
            onClick={() =>
              run("av-acess", async () => {
                const s = await criarSolicitacaoAvulsa("acessibilidade");
                return `Solicitação de acessibilidade criada: ${s.protocolo}.`;
              })
            }
          >
            <Accessibility size={20} strokeWidth={2.25} aria-hidden="true" /> Criar solicitação de acessibilidade
          </Botao>
          <Botao
            tom="primary"
            disabled={loading !== null}
            loading={loading === "av-transp"}
            onClick={() =>
              run("av-transp", async () => {
                const s = await criarSolicitacaoAvulsa("transporte");
                return `Solicitação de transporte criada: ${s.protocolo}.`;
              })
            }
          >
            <Bus size={20} strokeWidth={2.25} aria-hidden="true" /> Criar solicitação de transporte
          </Botao>
          <Botao
            tom="danger"
            disabled={loading !== null}
            loading={loading === "av-emerg"}
            onClick={() =>
              run("av-emerg", async () => {
                const s = await criarSolicitacaoAvulsa("emergencia");
                return `Emergência criada: ${s.protocolo}.`;
              })
            }
          >
            <Ambulance size={20} strokeWidth={2.25} aria-hidden="true" /> Criar emergência
          </Botao>
          <Botao
            tom="danger"
            disabled={loading !== null}
            loading={loading === "av-crianca"}
            onClick={() =>
              run("av-crianca", async () => {
                const s = await criarSolicitacaoAvulsa("crianca_perdida");
                return `Criança perdida registrada: ${s.protocolo}.`;
              })
            }
          >
            <Baby size={20} strokeWidth={2.25} aria-hidden="true" /> Criar criança perdida
          </Botao>
        </div>
      </section>

      <section aria-labelledby="fluxo-h" className="rounded-2xl border border-border bg-card p-4">
        <h2 id="fluxo-h" className="font-display text-lg font-semibold">Roteiro de teste end-to-end</h2>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-foreground">
          <li>
            Abra o app simulando QR code de um local:{" "}
            <Link to="/" search={{ local: "bloco-c" } as never} className="text-primary underline">
              entrar como /?local=bloco-c
            </Link>
            .
          </li>
          <li>Confirme que o app identifica o local de origem na home.</li>
          <li>
            Vá em <Link to="/acessibilidade" className="text-primary underline">Apoio de acessibilidade</Link> e
            solicite apoio para um participante com mobilidade reduzida.
          </li>
          <li>
            Abra a <Link to="/monitor" className="text-primary underline">tela do monitor</Link> em outra
            aba — o card aparece em tempo real.
          </li>
          <li>No monitor, clique em "Assumir atendimento" e avance os status.</li>
          <li>Volte ao app do participante: a tela de acompanhamento mostra cada mudança.</li>
          <li>Conclua o atendimento.</li>
          <li>
            No <Link to="/admin" className="text-primary underline">painel administrativo</Link>, verifique
            o tempo médio e os relatórios atualizados.
          </li>
        </ol>
      </section>
    </PageLayout>
  );
}

function Card({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <p className="font-display text-2xl font-semibold">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function Botao({
  children,
  onClick,
  tom,
  disabled,
  loading,
}: {
  children: React.ReactNode;
  onClick: () => void;
  tom: "primary" | "accent" | "danger";
  disabled?: boolean;
  loading?: boolean;
}) {
  const cls =
    tom === "primary"
      ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
      : tom === "accent"
      ? "border-accent bg-accent text-accent-foreground hover:bg-accent/90"
      : "border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${cls}`}
    >
      {loading ? <span aria-hidden="true">…</span> : null}
      {children}
    </button>
  );
}
