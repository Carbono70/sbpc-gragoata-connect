import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Search, Trash2, FileText } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { supabase } from "@/integrations/supabase/client";
import {
  normalizarProtocolo,
  removeProtocolo,
  useMeusProtocolos,
  type MeuProtocolo,
} from "@/lib/meus-protocolos";
import { statusMeta, TIPO_META, type StatusSolicitacao } from "@/lib/solicitacoes";

export const Route = createFileRoute("/minhas-solicitacoes")({
  head: () => ({
    meta: [
      { title: "Minhas solicitações — SBPC 2026 na UFF" },
      {
        name: "description",
        content: "Acompanhe as solicitações de ajuda que você criou neste dispositivo, ou busque pelo número do protocolo.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: MinhasSolicitacoesPage,
});

type StatusMap = Record<string, StatusSolicitacao | "nao_encontrado">;

function MinhasSolicitacoesPage() {
  const navigate = useNavigate();
  const meus = useMeusProtocolos();
  const [busca, setBusca] = useState("");
  const [erroBusca, setErroBusca] = useState<string | null>(null);
  const [statusMap, setStatusMap] = useState<StatusMap>({});

  useEffect(() => {
    let cancel = false;
    (async () => {
      const updates: StatusMap = {};
      await Promise.all(
        meus.map(async (m) => {
          const { data, error } = await supabase.rpc("get_solicitacao_publica", {
            p_protocolo: m.protocolo,
          });
          if (cancel) return;
          const row = Array.isArray(data) ? data[0] : null;
          updates[m.protocolo] = row?.status
            ? (row.status as StatusSolicitacao)
            : error
              ? "nao_encontrado"
              : "nao_encontrado";
        }),
      );
      if (!cancel) setStatusMap((prev) => ({ ...prev, ...updates }));
    })();
    return () => {
      cancel = true;
    };
  }, [meus]);

  const onBuscar = (e: React.FormEvent) => {
    e.preventDefault();
    const proto = normalizarProtocolo(busca);
    if (!proto) {
      setErroBusca("Digite um número de protocolo válido (ex.: SBPC-0007).");
      return;
    }
    setErroBusca(null);
    navigate({ to: "/solicitacao/$protocolo", params: { protocolo: proto } });
  };

  return (
    <PageLayout
      title="Minhas solicitações"
      intro="Acompanhe os atendimentos que você criou ou busque por um número de protocolo."
    >
      <section aria-labelledby="busca-h" className="rounded-2xl border border-border bg-card p-4">
        <h2 id="busca-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Buscar por protocolo
        </h2>
        <form onSubmit={onBuscar} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          <label className="sr-only" htmlFor="protocolo-input">
            Número do protocolo
          </label>
          <input
            id="protocolo-input"
            type="text"
            inputMode="text"
            autoComplete="off"
            placeholder="Ex.: SBPC-0007 ou 7"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="min-h-11 rounded-xl border border-border bg-background px-3 py-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Search size={18} aria-hidden="true" />
            Acompanhar
          </button>
        </form>
        {erroBusca ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {erroBusca}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="lista-h" className="mt-6">
        <h2 id="lista-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Deste dispositivo
        </h2>

        {meus.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <FileText size={18} aria-hidden="true" />
              Nenhuma solicitação por aqui ainda.
            </p>
            <p className="mt-1">
              Quando você criar um pedido de ajuda neste navegador, ele aparece aqui automaticamente.
            </p>
            <Link
              to="/"
              className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Pedir ajuda
            </Link>
          </div>
        ) : (
          <ul className="mt-3 grid gap-3">
            {meus.map((m) => (
              <ItemSolicitacao
                key={m.protocolo}
                item={m}
                status={statusMap[m.protocolo]}
              />
            ))}
          </ul>
        )}
      </section>
    </PageLayout>
  );
}

function ItemSolicitacao({
  item,
  status,
}: {
  item: MeuProtocolo;
  status: StatusSolicitacao | "nao_encontrado" | undefined;
}) {
  const tipo = TIPO_META[item.tipo];
  const metaStatus = status && status !== "nao_encontrado" ? statusMeta(status) : null;
  const naoEncontrado = status === "nao_encontrado";

  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-display text-base font-semibold text-foreground">{item.protocolo}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {new Date(item.criadaEm).toLocaleString("pt-BR", {
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${tipo.cls}`}>
          <tipo.Icon size={14} aria-hidden="true" />
          {tipo.label}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {metaStatus ? (
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${metaStatus.cls}`}>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${metaStatus.dot}`} />
            {metaStatus.label}
          </span>

        ) : naoEncontrado ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs text-muted-foreground">
            Não encontrada
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs text-muted-foreground">
            Carregando…
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {!naoEncontrado ? (
          <Link
            to="/solicitacao/$protocolo"
            params={{ protocolo: item.protocolo }}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Abrir
          </Link>
        ) : null}
        <button
          type="button"
          onClick={() => {
            if (confirm(`Remover ${item.protocolo} deste dispositivo?`)) {
              removeProtocolo(item.protocolo);
            }
          }}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
        >
          <Trash2 size={16} aria-hidden="true" />
          Remover
        </button>
      </div>
    </li>
  );
}
