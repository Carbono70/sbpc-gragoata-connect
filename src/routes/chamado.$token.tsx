// Visualização pública, somente leitura e temporária, de um chamado de
// emergência médica. O acesso é por token (link gerado pela Central de
// Emergências) e expira no prazo configurado pelo admin.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Clock, MapPin, Satellite } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { PrioridadeIcon } from "@/components/PrioridadeIcon";
import { MapaChamado } from "@/components/MapaChamado";
import { LOCAIS, useLocaisSubscription } from "@/lib/locais";
import { getChamadoPorToken, type ChamadoPublico } from "@/lib/chamado-link.functions";
import {
  PRIORIDADE_META,
  statusMeta,
  TIPO_META,
  type Prioridade,
  type Solicitacao,
  type StatusSolicitacao,
} from "@/lib/solicitacoes";

export const Route = createFileRoute("/chamado/$token")({
  head: () => ({
    meta: [
      { title: "Chamado de emergência — SBPC 2026 na UFF" },
      {
        name: "description",
        content:
          "Visualização temporária de um chamado de emergência médica compartilhado pela Central de Emergências.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ChamadoPorTokenPage,
});

function paraSolicitacao(c: ChamadoPublico): Solicitacao {
  return {
    protocolo: c.protocolo,
    tipo: "emergencia",
    status: c.status as StatusSolicitacao,
    prioridade: c.prioridade as Prioridade,
    criadaEm: c.criadaEm ? new Date(c.criadaEm).getTime() : Date.now(),
    nomeUsuario: c.nomeUsuario ?? undefined,
    contato: c.contato ?? undefined,
    origemLocalId: c.origemLocalId,
    origemDescricao: c.origemDescricao ?? undefined,
    origemLat: c.origemLat,
    origemLng: c.origemLng,
    necessidades: c.necessidades,
    observacoes: c.observacoes ?? undefined,
    historico: c.historico as Solicitacao["historico"],
    origemTipo: (c.origemTipo as Solicitacao["origemTipo"]) ?? null,
    origemMarcadaLat: c.origemMarcadaLat,
    origemMarcadaLng: c.origemMarcadaLng,
  };
}

function ChamadoPorTokenPage() {
  useLocaisSubscription();
  const { token } = Route.useParams();
  const [estado, setEstado] = useState<"loading" | "ok" | "indisponivel">("loading");
  const [chamado, setChamado] = useState<ChamadoPublico | null>(null);

  useEffect(() => {
    let cancelado = false;
    const buscar = () => {
      getChamadoPorToken({ data: { token } })
        .then((r) => {
          if (cancelado) return;
          setChamado(r);
          setEstado(r ? "ok" : "indisponivel");
        })
        .catch(() => {
          if (!cancelado) setEstado("indisponivel");
        });
    };
    buscar();
    const id = window.setInterval(buscar, 20000);
    return () => {
      cancelado = true;
      window.clearInterval(id);
    };
  }, [token]);

  if (estado === "loading") {
    return (
      <PageLayout title="Chamado de emergência" intro="Carregando informações…">
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground"
        >
          Abrindo o chamado compartilhado.
        </div>
      </PageLayout>
    );
  }

  if (estado === "indisponivel" || !chamado) {
    return (
      <PageLayout title="Link expirado" intro="Este link não está mais disponível.">
        <div className="rounded-2xl border-2 border-warning/50 bg-warning/10 p-5 text-sm text-foreground">
          <p className="font-semibold">
            O link deste chamado expirou, foi revogado ou o chamado já foi encerrado.
          </p>
          <p className="mt-1 text-muted-foreground">
            Por segurança, os dados do chamado só ficam visíveis por um tempo limitado.
            Se ainda precisar da informação, peça um novo link à Central de Emergências.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Ir para o início
          </Link>
        </div>
      </PageLayout>
    );
  }

  const s = paraSolicitacao(chamado);
  const tipo = TIPO_META.emergencia;
  const status = statusMeta(s.status);
  const prioridade = PRIORIDADE_META[s.prioridade];
  const origem =
    (s.origemLocalId && LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
    s.origemDescricao ||
    "Local não informado";
  const expiraEm = new Date(chamado.expiraEm);

  return (
    <PageLayout
      title={`Emergência médica ${s.protocolo}`}
      intro="Visualização temporária compartilhada pela Central de Emergências."
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${tipo.cls}`}>
            <tipo.Icon size={16} strokeWidth={2.25} aria-hidden="true" />
            {tipo.label}
          </span>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${status.cls}`}>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${status.dot}`} />
            {status.label}
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${prioridade.cls}`}>
            <PrioridadeIcon nivel={s.prioridade} size={16} />
            {prioridade.label}
          </span>
        </div>

        <div
          role="status"
          className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/10 p-3 text-xs text-foreground"
        >
          <Clock size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            <span className="font-semibold">Link temporário.</span> Esta página deixa de
            funcionar às{" "}
            {expiraEm.toLocaleString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
              day: "2-digit",
              month: "2-digit",
            })}{" "}
            ou quando o chamado for encerrado. Contém dados pessoais — não repasse
            adiante sem necessidade.
          </span>
        </div>

        <section aria-labelledby="loc-h" className="rounded-2xl border border-border bg-card p-4">
          <h2 id="loc-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Local
          </h2>
          <dl className="mt-3 grid gap-2 text-sm">
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-muted-foreground">Origem</dt>
              <dd className="font-medium text-foreground">{origem}</dd>
            </div>
            {s.origemLat != null && s.origemLng != null ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Satellite size={16} strokeWidth={2.25} aria-hidden="true" />
                {s.origemLat.toFixed(5)}, {s.origemLng.toFixed(5)}
              </p>
            ) : null}
            {s.nomeUsuario ? (
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-muted-foreground">Solicitante</dt>
                <dd className="font-medium text-foreground">{s.nomeUsuario}</dd>
              </div>
            ) : null}
            {s.contato ? (
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-muted-foreground">Contato</dt>
                <dd className="font-medium text-foreground">{s.contato}</dd>
              </div>
            ) : null}
            {s.observacoes ? (
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-muted-foreground">Obs.</dt>
                <dd className="text-foreground">{s.observacoes}</dd>
              </div>
            ) : null}
          </dl>
        </section>

        {s.necessidades && s.necessidades.length > 0 ? (
          <section aria-labelledby="dados-h" className="rounded-2xl border border-border bg-card p-4">
            <h2 id="dados-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Dados do Chamado
            </h2>
            <ul className="mt-3 grid gap-0.5 pl-4 list-disc text-sm text-foreground">
              {s.necessidades.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="mapa-h" className="rounded-2xl border border-border bg-card p-4">
          <h2 id="mapa-h" className="sr-only">Mapa do chamado</h2>
          <MapaChamado solicitacao={s} />
        </section>

        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <MapPin size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          Esta tela é somente leitura: ações sobre o chamado são feitas pela Central de
          Emergências.
        </p>
      </div>
    </PageLayout>
  );
}
