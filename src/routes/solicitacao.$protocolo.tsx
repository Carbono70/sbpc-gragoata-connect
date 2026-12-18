import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { MapPin, Satellite } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { PrioridadeIcon } from "@/components/PrioridadeIcon";
import { PushSolicitanteToggle } from "@/components/PushSolicitanteToggle";
import { MapaChamado } from "@/components/MapaChamado";
import { obterUrlPontoEncontro } from "@/components/PontoEncontroAdmin";
import { LOCAIS, useLocaisSubscription, getLocalById } from "@/lib/locais";
import { pontoEmbarqueMaisProximo } from "@/lib/pontos-embarque";
import { getCriancaFotoUrl } from "@/lib/crianca-foto.functions";
import { useAuth, ROLES_CENTRAL, ROLES_ATENDENTE } from "@/lib/auth";

import {
  PERFIL_META,
  PRIORIDADE_META,
  statusMeta,
  TIPO_META,
  solicitacoesStore,
  useSolicitacao,
  type StatusSolicitacao,
} from "@/lib/solicitacoes";


export const Route = createFileRoute("/solicitacao/$protocolo")({
  head: ({ params }) => ({
    meta: [
      { title: `Solicitação ${params.protocolo} — SBPC 2026 na UFF` },
      {
        name: "description",
        content: "Acompanhe em tempo real o atendimento da sua solicitação de ajuda.",
      },
      { name: "robots", content: "noindex,nofollow" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `https://sbpc.lovable.app/solicitacao/${params.protocolo}` },
      { property: "og:title", content: `Solicitação ${params.protocolo} — SBPC 2026 na UFF` },
      { property: "og:description", content: "Acompanhe em tempo real o atendimento da sua solicitação de ajuda." },
      { property: "og:image", content: "https://sbpc.lovable.app/og-home.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://sbpc.lovable.app/og-home.jpg" },
    ],
  }),
  component: SolicitacaoPage,
  errorComponent: ({ error, reset }) => {
    return (
      <PageLayout title="Solicitação" intro="Não foi possível carregar esta solicitação.">
        <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5">
          <p className="text-sm text-foreground">{error instanceof Error ? error.message : String(error)}</p>
          <button
            type="button"
            onClick={reset}
            className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Tentar novamente
          </button>
        </div>
      </PageLayout>
    );
  },
  notFoundComponent: () => (
    <PageLayout title="Solicitação não encontrada">
      <p className="text-sm text-muted-foreground">Verifique o número do protocolo.</p>
      <Link
        to="/"
        className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
      >
        Voltar ao início
      </Link>
    </PageLayout>
  ),
});

const ESTADOS_FINAIS: StatusSolicitacao[] = ["concluido", "cancelada"];

function SolicitacaoPage() {
  useLocaisSubscription();
  const { protocolo } = Route.useParams();
  const solicitacao = useSolicitacao(protocolo);
  const router = useRouter();
  const { roles } = useAuth();
  const isCentralStaff = useMemo(
    () => roles.some((r) => (ROLES_CENTRAL as string[]).includes(r)),
    [roles],
  );
  // Visão operacional (central, monitores, motoristas, admin) x visão do solicitante.
  const isEquipe = useMemo(() => {
    const operacionais = new Set<string>([
      ...(ROLES_CENTRAL as string[]),
      ...(ROLES_ATENDENTE as string[]),
      "admin",
      "super",
    ]);
    return roles.some((r) => operacionais.has(r));
  }, [roles]);

  const [cancelando, setCancelando] = useState(false);
  const [encontrando, setEncontrando] = useState(false);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [pontoEncontroUrl, setPontoEncontroUrl] = useState<string | null>(null);
  const [estado, setEstado] = useState<"loading" | "ok" | "notFound">("loading");

  // Primeira tentativa explícita: se a RPC pública não devolver nada, marca
  // "não encontrado" em vez de ficar em "Buscando informações…" para sempre.
  useEffect(() => {
    let cancelado = false;
    setEstado("loading");
    void solicitacoesStore.refreshProtocolo(protocolo).then((found) => {
      if (cancelado) return;
      setEstado(found ? "ok" : "notFound");
    });
    return () => {
      cancelado = true;
    };
  }, [protocolo]);

  useEffect(() => {
    let cancel = false;
    if (solicitacao?.tipo === "crianca_perdida") {
      getCriancaFotoUrl({ data: { protocolo } })
        .then((r) => {
          if (!cancel) setFotoUrl(r?.url ?? null);
        })
        .catch((e) => console.error("[solicitacao] foto:", e));
    } else {
      setFotoUrl(null);
    }
    return () => {
      cancel = true;
    };
  }, [protocolo, solicitacao?.tipo]);

  useEffect(() => {
    if (solicitacao?.tipo !== "crianca_perdida") {
      setPontoEncontroUrl(null);
      return;
    }
    let cancel = false;
    obterUrlPontoEncontro()
      .then((u) => !cancel && setPontoEncontroUrl(u))
      .catch(() => !cancel && setPontoEncontroUrl(null));
    return () => {
      cancel = true;
    };
  }, [solicitacao?.tipo]);

  // Realtime via postgres_changes respeita RLS e não chega para visitantes
  // anônimos. Fazemos polling leve via RPC pública enquanto o status não
  // for final.
  useEffect(() => {
    const finalStatus: StatusSolicitacao[] = ["concluido", "cancelada", "encaminhada"];
    if (solicitacao && finalStatus.includes(solicitacao.status)) return;
    if (estado === "notFound") return;
    const id = window.setInterval(() => {
      void solicitacoesStore.refreshProtocolo(protocolo);
    }, 4000);
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void solicitacoesStore.refreshProtocolo(protocolo);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [protocolo, solicitacao?.status, estado]);



  if (estado === "notFound" && !solicitacao) {
    return (
      <PageLayout title="Solicitação não encontrada" intro={`Não localizamos o protocolo ${protocolo}.`}>
        <div className="rounded-2xl border border-warning/40 bg-warning/5 p-5 text-sm text-foreground">
          <p>Confira o número informado. Protocolos têm o formato <strong>SBPC-XXXX</strong>.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/minhas-solicitacoes"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
            >
              Minhas solicitações
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Voltar ao início
            </Link>
          </div>
        </div>
      </PageLayout>
    );
  }

  if (!solicitacao) {
    return (
      <PageLayout title={`Solicitação ${protocolo}`} intro="Buscando informações…">
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground"
        >
          Carregando solicitação. Se demorar, verifique o número do protocolo.
        </div>
      </PageLayout>
    );
  }

  const tipo = TIPO_META[solicitacao.tipo];
  const status = statusMeta(solicitacao.status);
  const prioridade = PRIORIDADE_META[solicitacao.prioridade];
  const origemLocal = solicitacao.origemLocalId
    ? LOCAIS.find((l) => l.id === solicitacao.origemLocalId)
    : null;
  const destinoLocal = solicitacao.destinoLocalId
    ? LOCAIS.find((l) => l.id === solicitacao.destinoLocalId)
    : null;
  const origem =
    origemLocal?.nome ?? solicitacao.origemDescricao ?? "Local não informado";
  const destino =
    destinoLocal?.nome ?? solicitacao.destinoDescricao ?? "—";

  const isTransporte = solicitacao.tipo === "transporte";
  // Ponto de embarque: do local de origem, ou o mais próximo das coordenadas.
  const pontoEmbarque = (() => {
    if (!isTransporte) return null;
    if (origemLocal?.pontoEmbarqueId) {
      return getLocalById(origemLocal.pontoEmbarqueId) ?? null;
    }
    return pontoEmbarqueMaisProximo(solicitacao.origemLat, solicitacao.origemLng);
  })();
  const pontoDesembarque =
    isTransporte && destinoLocal?.pontoEmbarqueId
      ? getLocalById(destinoLocal.pontoEmbarqueId) ?? null
      : null;
  const marcadoresTransporte = isTransporte
    ? [
        ...(pontoEmbarque?.latitude != null && pontoEmbarque?.longitude != null
          ? [
              {
                tipo: "embarque" as const,
                lat: pontoEmbarque.latitude,
                lng: pontoEmbarque.longitude,
                label: `Embarque: ${pontoEmbarque.nome}`,
              },
            ]
          : []),
        ...(pontoDesembarque?.latitude != null && pontoDesembarque?.longitude != null
          ? [
              {
                tipo: "desembarque" as const,
                lat: pontoDesembarque.latitude,
                lng: pontoDesembarque.longitude,
                label: `Desembarque: ${pontoDesembarque.nome}`,
              },
            ]
          : []),
      ]
    : [];

  const podeCancelar = !ESTADOS_FINAIS.includes(solicitacao.status) && solicitacao.status !== "encaminhada";
  const podeMarcarEncontrada =
    solicitacao.tipo === "crianca_perdida" &&
    !ESTADOS_FINAIS.includes(solicitacao.status) &&
    solicitacao.status !== "encaminhada";

  const cancelar = async () => {
    if (!confirm("Cancelar esta solicitação?")) return;
    setCancelando(true);
    try {
      await solicitacoesStore.cancelarPublico(protocolo);
    } catch (e) {
      alert("Não foi possível cancelar agora. Tente novamente.");
      console.error(e);
    } finally {
      setCancelando(false);
    }
  };

  const marcarEncontrada = async () => {
    if (
      !confirm(
        "Confirma que a criança está em segurança com você?\n\nA equipe vai ligar no telefone informado para confirmar.",
      )
    )
      return;
    setEncontrando(true);
    try {
      await solicitacoesStore.marcarCriancaEncontradaPublico(protocolo);
    } catch (e) {
      alert("Não foi possível registrar agora. Tente novamente.");
      console.error(e);
    } finally {
      setEncontrando(false);
    }
  };

  return (
    <PageLayout
      title={`Solicitação ${solicitacao.protocolo}`}
      intro="Esta tela é atualizada automaticamente quando o status muda."
    >
      <div className="grid gap-4">
        {isTransporte && !isEquipe && !ESTADOS_FINAIS.includes(solicitacao.status) ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border-2 border-card-transport/60 bg-card-transport/10 p-4 text-sm text-foreground"
          >
            <p className="flex items-start gap-2 text-base font-semibold">
              <MapPin size={22} strokeWidth={2.5} aria-hidden="true" className="mt-0.5 shrink-0 text-card-transport" />
              <span>
                Sua solicitação foi encaminhada à Central de Acessibilidade. Dirija-se ao ponto de
                embarque indicado. Alertamos que pode haver um tempo de espera em razão dos
                protocolos de segurança para este transporte.
              </span>
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${tipo.cls}`}>
            <tipo.Icon size={16} strokeWidth={2.25} aria-hidden="true" />
            {tipo.label}
          </span>

          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${status.cls}`}>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${status.dot}`} />
            {solicitacao.tipo === "crianca_perdida" && solicitacao.status === "aguardando"
              ? "Aguardando Central de Emergência"
              : status.label}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${prioridade.cls}`}
            aria-label={`Prioridade ${prioridade.label}`}
          >
            <PrioridadeIcon nivel={solicitacao.prioridade} size={16} />

            {prioridade.label}
          </span>
        </div>

        {solicitacao.status === "aguardando" &&
        solicitacao.tipo !== "crianca_perdida" &&
        !(isTransporte && !isEquipe) ? (

          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm text-foreground"
          >
            <p className="font-semibold">Um monitor será acionado assim que possível.</p>
            <p className="mt-1 text-muted-foreground">
              Mantenha esta tela aberta. Você verá aqui quando alguém assumir o atendimento.
            </p>
          </div>
        ) : null}

        {solicitacao.tipo === "crianca_perdida" &&
        !ESTADOS_FINAIS.includes(solicitacao.status) &&
        solicitacao.status !== "encaminhada" ? (
          <div
            role="status"
            aria-live="assertive"
            className="rounded-2xl border-2 border-destructive/60 bg-destructive/10 p-4 text-sm text-foreground"
          >
            <p className="flex items-start gap-2 text-base font-bold">
              <MapPin size={22} strokeWidth={2.5} aria-hidden="true" className="mt-0.5 shrink-0 text-destructive" />
              <span>
                A informação foi enviada para a Central de Emergência. Por favor, dirija-se ao <span className="underline">Ponto de Informação</span> (ver mapa abaixo).
              </span>
            </p>
            {pontoEncontroUrl ? (
              <img
                src={pontoEncontroUrl}
                alt="Mapa do Ponto de Informação"
                className="mt-3 w-full rounded-xl border border-border object-contain bg-card"
              />
            ) : null}
          </div>
        ) : null}

        {solicitacao.tipo === "emergencia" &&
        !ESTADOS_FINAIS.includes(solicitacao.status) &&
        solicitacao.status !== "encaminhada" ? (
          <div
            role="status"
            aria-live="assertive"
            className="rounded-2xl border-2 border-destructive/60 bg-destructive/10 p-4 text-sm text-foreground"
          >
            <p className="flex items-start gap-2 text-base font-bold">
              <MapPin size={22} strokeWidth={2.5} aria-hidden="true" className="mt-0.5 shrink-0 text-destructive" />
              <span>
                As informações fornecidas foram enviadas para a Central de Emergências do evento e a Equipe Médica será notificada. Aguarde no local até que um brigadista vá ao seu encontro, ou que te contatem pelo telefone fornecido.
              </span>
            </p>
          </div>
        ) : null}

        {solicitacao.tipo === "emergencia" && solicitacao.status === "emergencia_registrada" ? (
          <div
            role="status"
            aria-live="assertive"
            className="rounded-2xl border-2 border-destructive/50 bg-destructive/10 p-4 text-sm text-foreground"
          >
            <p className="font-semibold">Sua solicitação foi registrada.</p>
            <p className="mt-1 text-muted-foreground">
              Procure também avisar imediatamente o monitor mais próximo. Em risco grave à vida, procure
              imediatamente a equipe de apoio do evento.
            </p>
          </div>
        ) : null}

        {solicitacao.tipo === "crianca_perdida" && solicitacao.aguardandoConfirmacao ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border-2 border-success/50 bg-success/10 p-4 text-sm text-foreground"
          >
            <p className="font-semibold">Você marcou que a criança foi encontrada.</p>
            <p className="mt-1 text-muted-foreground">
              A equipe da central vai ligar no telefone informado para confirmar. Se a criança ainda não foi encontrada, atenda a ligação para que a busca continue.
            </p>
          </div>
        ) : null}

        {solicitacao.tipo === "crianca_perdida" && solicitacao.status === "concluido" ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border-2 border-success/50 bg-success/10 p-4 text-sm text-foreground"
          >
            <p className="font-semibold">Criança encontrada.</p>
            <p className="mt-1 text-muted-foreground">
              Estamos entrando em contato com você pelo número que nos forneceu.
            </p>
          </div>
        ) : null}

        {solicitacao.status === "cancelada" ? (() => {
          const evento = [...solicitacao.historico]
            .sort((a, b) => b.em - a.em)
            .find((h) => h.status === "cancelada");
          // A central sempre registra quem agiu (`por`); o cancelamento feito
          // pelo próprio solicitante vem sem autor.
          const peloSolicitante = !evento?.por;
          return (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-2xl border-2 p-4 text-sm text-foreground ${
                peloSolicitante
                  ? "border-border bg-secondary"
                  : "border-destructive/50 bg-destructive/10"
              }`}
            >
              <p className="font-semibold">
                {peloSolicitante
                  ? "Solicitação cancelada pelo solicitante."
                  : "Solicitação rejeitada pela central."}
              </p>
              {evento?.motivo ? (
                <p className="mt-1 text-muted-foreground">
                  <span className="font-medium text-foreground">Motivo:</span> {evento.motivo}
                </p>
              ) : (
                <p className="mt-1 text-muted-foreground">
                  Esta solicitação foi encerrada. Se precisar, registre uma nova.
                </p>
              )}
              {evento?.em ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  em {new Date(evento.em).toLocaleString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                    day: "2-digit",
                    month: "2-digit",
                  })}
                </p>
              ) : null}
            </div>
          );
        })() : null}


        {isTransporte ? (
          isEquipe ? (
            <>
              <section
                aria-labelledby="solic-h"
                className="rounded-2xl border border-border bg-card p-4"
              >
                <h2 id="solic-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Solicitante
                </h2>
                <dl className="mt-3 grid gap-2 text-sm">
                  <LinhaDado rotulo="Nome" valor={solicitacao.nomeUsuario ?? "—"} />
                  <LinhaDado rotulo="Contato" valor={solicitacao.contato ?? "—"} />
                  {solicitacao.necessidades && solicitacao.necessidades.length > 0 ? (
                    <LinhaDado rotulo="Necessidade" valor={solicitacao.necessidades.join(", ")} />
                  ) : null}
                  <LinhaDado
                    rotulo="Acompanhantes"
                    valor={String(solicitacao.numeroPessoas ?? 0)}
                  />
                  {solicitacao.observacoes ? (
                    <LinhaDado rotulo="Obs." valor={solicitacao.observacoes} />
                  ) : null}
                </dl>
              </section>

              <section
                aria-labelledby="loc-h"
                className="rounded-2xl border border-border bg-card p-4"
              >
                <h2 id="loc-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Locais
                </h2>
                <dl className="mt-3 grid gap-2 text-sm">
                  <LinhaDado rotulo="Local informado" valor={origem} />
                  {solicitacao.origemLat != null && solicitacao.origemLng != null ? (
                    <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Satellite size={16} strokeWidth={2.25} aria-hidden="true" />
                      {solicitacao.origemLat.toFixed(5)}, {solicitacao.origemLng.toFixed(5)}
                    </p>
                  ) : null}
                  <LinhaDado
                    rotulo="Embarque"
                    valor={pontoEmbarque?.nome ?? "A definir pela central"}
                  />
                  <LinhaDado rotulo="Destino" valor={destino} />
                  <LinhaDado
                    rotulo="Desembarque"
                    valor={pontoDesembarque?.nome ?? "A definir pela central"}
                  />
                </dl>
              </section>
            </>
          ) : (
            <section
              aria-labelledby="resumo-h"
              className="rounded-2xl border border-border bg-card p-4"
            >
              <h2 id="resumo-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Resumo do pedido
              </h2>
              <dl className="mt-3 grid gap-2 text-sm">
                <LinhaDado rotulo="Protocolo" valor={solicitacao.protocolo} />
                <LinhaDado rotulo="Situação" valor={status.label} />
                <LinhaDado
                  rotulo="Embarque"
                  valor={pontoEmbarque?.nome ?? "A definir pela central"}
                />
                <LinhaDado rotulo="Destino" valor={destino} />
                {pontoDesembarque ? (
                  <LinhaDado rotulo="Desembarque" valor={pontoDesembarque.nome} />
                ) : null}
                {solicitacao.necessidades && solicitacao.necessidades.length > 0 ? (
                  <LinhaDado rotulo="Necessidade" valor={solicitacao.necessidades.join(", ")} />
                ) : null}
                <LinhaDado
                  rotulo="Acompanhantes"
                  valor={String(solicitacao.numeroPessoas ?? 0)}
                />
                {solicitacao.observacoes ? (
                  <LinhaDado rotulo="Obs." valor={solicitacao.observacoes} />
                ) : null}
              </dl>
            </section>
          )
        ) : (
        <section
          aria-labelledby="loc-h"
          className="rounded-2xl border border-border bg-card p-4"
        >
          <h2 id="loc-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {solicitacao.tipo === "crianca_perdida" ? "Detalhes da solicitação" : "Local"}
          </h2>
          <dl className="mt-3 grid gap-2 text-sm">
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-muted-foreground">
                {solicitacao.tipo === "crianca_perdida" ? "Visto em" : "Origem"}
              </dt>
              <dd className="font-medium text-foreground">{origem}</dd>
            </div>
            {solicitacao.origemLat != null && solicitacao.origemLng != null ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Satellite size={16} strokeWidth={2.25} aria-hidden="true" />
                {solicitacao.origemLat.toFixed(5)}, {solicitacao.origemLng.toFixed(5)}
              </p>
            ) : null}
            {solicitacao.tipo !== "crianca_perdida" && solicitacao.tipo !== "emergencia" ? (
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-muted-foreground">Destino</dt>
                <dd className="font-medium text-foreground">{destino}</dd>
              </div>
            ) : null}
            {solicitacao.tipo === "crianca_perdida" && solicitacao.nomeUsuario ? (
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-muted-foreground">Responsável</dt>
                <dd className="font-medium text-foreground">{solicitacao.nomeUsuario}</dd>
              </div>
            ) : null}
            {solicitacao.tipo === "crianca_perdida" && solicitacao.contato ? (
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-muted-foreground">Contato</dt>
                <dd className="font-medium text-foreground">{solicitacao.contato}</dd>
              </div>
            ) : null}
            {solicitacao.observacoes ? (
              <div className="flex gap-2">
                <dt className="w-24 shrink-0 text-muted-foreground">Obs.</dt>
                <dd className="text-foreground">{solicitacao.observacoes}</dd>
              </div>
            ) : null}
            {solicitacao.necessidades && solicitacao.necessidades.length > 0 && solicitacao.tipo !== "emergencia" ? (
              <div className="grid gap-1">
                <dt className="text-muted-foreground">
                  {solicitacao.tipo === "crianca_perdida" ? "Dados informados" : "Apoios"}
                </dt>
                <dd className="text-foreground">
                  <ul className="grid gap-0.5 pl-4 list-disc">
                    {solicitacao.necessidades.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            ) : null}
          </dl>
        </section>
        )}


        {solicitacao.tipo === "emergencia" ? (
          <section
            aria-labelledby="dados-h"
            className="rounded-2xl border border-border bg-card p-4"
          >
            <h2 id="dados-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Dados do Chamado
            </h2>
            <dl className="mt-3 grid gap-2 text-sm">
              <LinhaDado rotulo="Solicitante" valor={solicitacao.nomeUsuario?.trim() || "—"} />
              <LinhaDado rotulo="Contato" valor={solicitacao.contato?.trim() || "—"} />
            </dl>
            {solicitacao.necessidades && solicitacao.necessidades.length > 0 ? (
              <ul className="mt-3 grid gap-0.5 pl-4 list-disc text-sm text-foreground">
                {solicitacao.necessidades.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        <section
          aria-labelledby="mapa-h"
          className="rounded-2xl border border-border bg-card p-4"
        >
          <h2 id="mapa-h" className="sr-only">Mapa do chamado</h2>
          <MapaChamado
            solicitacao={solicitacao}
            podeMarcar={isCentralStaff}
            onMarcar={(lat, lng) =>
              solicitacoesStore.marcarLocalizacaoEstimada(protocolo, lat, lng)
            }
            marcadoresExtras={marcadoresTransporte}
            ocultarOrigem={isTransporte && !isEquipe}
            mostrarChipOrigem={isEquipe}
            legenda={
              isTransporte ? (
                <p className="text-xs text-muted-foreground">
                  Legenda:{" "}
                  <span className="text-2xl leading-none align-middle" style={{ color: "#ec4899" }}>●</span>{" "}
                  Ponto de embarque (E)
                  {pontoDesembarque ? (
                    <>
                      {" · "}
                      <span className="text-2xl leading-none align-middle" style={{ color: "#16a34a" }}>●</span>{" "}
                      Ponto de desembarque (D)
                    </>
                  ) : null}
                  {isEquipe ? (
                    <>
                      {" · "}
                      <span className="text-blue-600 text-2xl leading-none align-middle">●</span> Localização
                      informada pelo solicitante
                    </>
                  ) : null}
                </p>
              ) : undefined
            }
          />

        </section>

        {solicitacao.tipo === "crianca_perdida" ? (
          <section aria-labelledby="foto-h" className="rounded-2xl border border-border bg-card p-4">
            <h2 id="foto-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Foto da criança
            </h2>
            {fotoUrl ? (
              <>
                <div className="relative mt-3 select-none">
                  <img
                    src={fotoUrl}
                    alt="Foto da criança enviada na solicitação"
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                    onContextMenu={(e) => e.preventDefault()}
                    className="max-h-96 w-full rounded-xl border border-border object-contain bg-secondary/30 select-none [-webkit-touch-callout:none] [-webkit-user-select:none]"
                    style={{ WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none" } as React.CSSProperties}
                  />
                  <div
                    aria-hidden="true"
                    onContextMenu={(e) => e.preventDefault()}
                    className="absolute inset-0 rounded-xl"
                    style={{ WebkitTouchCallout: "none" } as React.CSSProperties}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Foto de menor — uso restrito à localização da criança. Não compartilhe.
                  O link expira ao encerrar o chamado ou à meia-noite (horário de Brasília).
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                A foto não está mais disponível (o chamado foi encerrado ou o link
                expirou à meia-noite, horário de Brasília).
              </p>
            )}
          </section>
        ) : null}


        {solicitacao.monitor && solicitacao.tipo !== "crianca_perdida" ? (
          <section
            aria-labelledby="mon-h"
            className={`rounded-2xl border-2 ${PERFIL_META[solicitacao.monitor.perfil].cls} p-4`}
          >
            <h2 id="mon-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Monitor designado
            </h2>
            <p className="mt-2 flex items-center gap-2 text-base font-semibold text-foreground">
              {(() => {
                const PIcon = PERFIL_META[solicitacao.monitor.perfil].Icon;
                return <PIcon size={20} aria-hidden="true" />;
              })()}
              {solicitacao.monitor.nome}
            </p>

            <p className="text-xs text-muted-foreground">
              {PERFIL_META[solicitacao.monitor.perfil].label}
            </p>
          </section>
        ) : null}

        {solicitacao.tipo !== "crianca_perdida" &&
        solicitacao.tipo !== "emergencia" &&
        !(isTransporte && !isEquipe) ? (

          <section aria-labelledby="hist-h" className="rounded-2xl border border-border bg-card p-4">
            <h2 id="hist-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Linha do tempo
            </h2>
            <ol className="mt-3 grid gap-2">
              {[...solicitacao.historico]
                .sort((a, b) => a.em - b.em)
                .map((h, i) => {
                  const meta = statusMeta(h.status);
                  return (
                    <li key={i} className="flex items-start gap-3 text-sm">
                      <span aria-hidden="true" className={`mt-1.5 size-2 rounded-full ${meta.dot}`} />
                      <div className="flex-1">
                        <p className="font-medium text-foreground">{meta.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(h.em).toLocaleString("pt-BR", {
                            hour: "2-digit",
                            minute: "2-digit",
                            day: "2-digit",
                            month: "2-digit",
                          })}
                          {h.por ? ` · ${h.por}` : ""}
                        </p>
                        {h.motivo ? (
                          <p className="mt-1 text-xs text-foreground">
                            <span className="font-medium">Motivo:</span> {h.motivo}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
            </ol>
          </section>
        ) : null}

        {!ESTADOS_FINAIS.includes(solicitacao.status) ? (
          <PushSolicitanteToggle protocolo={protocolo} />
        ) : null}

        <div className="flex flex-wrap gap-2">
          {podeMarcarEncontrada ? (
            <button
              type="button"
              onClick={marcarEncontrada}
              disabled={encontrando}
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-success px-5 py-2 text-sm font-semibold text-success-foreground shadow hover:brightness-110 disabled:opacity-50"
            >
              {encontrando ? "Registrando…" : "Informar que a criança foi encontrada"}
            </button>
          ) : null}
          {podeCancelar ? (
            <button
              type="button"
              onClick={cancelar}
              disabled={cancelando}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-2 text-sm font-semibold text-foreground hover:bg-destructive/10 disabled:opacity-50"
            >
              {cancelando
                ? "Cancelando…"
                : solicitacao.tipo === "crianca_perdida"
                  ? "Cancelar (alarme falso)"
                  : "Cancelar solicitação"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => router.invalidate()}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            Atualizar
          </button>
          <Link
            to="/minhas-solicitacoes"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            Minhas solicitações
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </PageLayout>
  );
}

function LinhaDado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex gap-2">
      <dt className="w-32 shrink-0 text-muted-foreground">{rotulo}</dt>
      <dd className="min-w-0 font-medium text-foreground">{valor}</dd>
    </div>
  );
}

