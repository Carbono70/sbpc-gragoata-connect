import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, MapPin, Ambulance, Bus } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { PrioridadeIcon } from "@/components/PrioridadeIcon";
import { LOCAIS, useLocaisSubscription } from "@/lib/locais";
import { RequireAuth } from "@/components/RequireAuth";
import { MapaChamado } from "@/components/MapaChamado";
import {
  PERFIL_META,
  PRIORIDADE_META,
  statusMeta,
  TIPO_META,
  monitorSessao,
  solicitacoesStore,
  useMonitorSessao,
  useSolicitacoes,
  type Monitor,
  type PerfilMonitor,
  type Solicitacao,
  type StatusSolicitacao,
  type TipoAjuda,
} from "@/lib/solicitacoes";

export const Route = createFileRoute("/monitor")({
  head: () => ({
    meta: [
      { title: "Área do monitor — SBPC 2026 na UFF" },
      {
        name: "description",
        content: "Painel dos monitores voluntários e da coordenação para acompanhar solicitações de ajuda.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={["monitor_acessibilidade", "monitor_libras", "monitor_cuidador", "coordenador", "admin", "super"]}>
      <MonitorPage />
    </RequireAuth>
  ),
});

type FiltroTipo = "todas" | TipoAjuda | "proximas";
type FiltroStatus = "todas" | "aguardando" | "andamento" | "concluidas";

function MonitorPage() {
  useLocaisSubscription();
  const monitor = useMonitorSessao();

  if (!monitor) {
    return (
      <PageLayout
        title="Área do monitor"
        intro="Selecione o perfil para iniciar o atendimento. (Login institucional será adicionado em versão futura.)"
      >
        <SelecaoPerfil />
      </PageLayout>
    );
  }

  return <PainelMonitor monitor={monitor} />;
}

function SelecaoPerfil() {
  const [nome, setNome] = useState("");
  const [perfil, setPerfil] = useState<PerfilMonitor>("acessibilidade");

  const entrar = (e: React.FormEvent) => {
    e.preventDefault();
    const finalNome = nome.trim() || PERFIL_META[perfil].label;
    monitorSessao.set({ nome: finalNome, perfil });
  };

  return (
    <form onSubmit={entrar} className="grid gap-5">
      <div className="grid gap-1.5">
        <label htmlFor="nome-monitor" className="text-sm font-medium text-foreground">
          Nome do monitor <span className="text-muted-foreground">(opcional)</span>
        </label>
        <input
          id="nome-monitor"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex.: Ana Silva"
          className="min-h-12 rounded-xl border border-input bg-card px-4 py-3 text-base"
        />
      </div>

      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium text-foreground">Perfil de acesso</legend>
        <div className="grid gap-2">
          {(Object.keys(PERFIL_META) as PerfilMonitor[]).map((p) => {
            const meta = PERFIL_META[p];
            const checked = perfil === p;
            return (
              <label
                key={p}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3 transition ${
                  checked ? `${meta.cls} border-current` : "border-border bg-card hover:bg-secondary"
                }`}
              >
                <input
                  type="radio"
                  name="perfil"
                  value={p}
                  checked={checked}
                  onChange={() => setPerfil(p)}
                  className="mt-1 size-5 accent-[color:var(--primary)]"
                />
                <div className="flex-1">
                  <p className="flex items-center gap-2 text-base font-semibold text-foreground">
                    <meta.Icon size={20} strokeWidth={2.25} aria-hidden="true" />
                    {meta.label}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{meta.descricao}</p>
                </div>
              </label>
            );
          })}
        </div>
      </fieldset>

      <button
        type="submit"
        className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 py-3 text-base font-semibold text-primary-foreground shadow-sm hover:bg-[color:var(--sbpc-blue)]"
      >
        Entrar na área do monitor
      </button>

      <p className="text-xs text-muted-foreground">
        Esta seleção é apenas para protótipo. Os dados ficam neste dispositivo e podem ser limpos a qualquer momento.
      </p>
    </form>
  );
}

function PainelMonitor({ monitor }: { monitor: Monitor }) {
  const solicitacoes = useSolicitacoes();
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>("todas");
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>("todas");
  const meta = PERFIL_META[monitor.perfil];

  const filtradas = useMemo(() => {
    const arr = solicitacoes.filter((s) => {
      if (filtroTipo === "proximas") {
        if (s.origemLat == null || s.origemLng == null) return false;
      } else if (filtroTipo !== "todas" && s.tipo !== filtroTipo) {
        return false;
      }
      const aguardandoTudo: StatusSolicitacao[] = [
        "aguardando",
        "aguardando_coordenacao",
        "emergencia_registrada",
      ];
      const andamentoTudo: StatusSolicitacao[] = [
        "designado",
        "a_caminho",
        "iniciado",
        "embarcado",
        "ciencia_confirmada",
        "equipe_acionada",
      ];
      const concluidasTudo: StatusSolicitacao[] = ["concluido", "cancelada", "encaminhada"];
      if (filtroStatus === "aguardando" && !aguardandoTudo.includes(s.status)) return false;
      if (filtroStatus === "andamento" && !andamentoTudo.includes(s.status)) return false;
      if (filtroStatus === "concluidas" && !concluidasTudo.includes(s.status)) return false;
      return true;
    });
    // Emergências ativas sempre no topo, depois por data desc
    const ativa = (s: Solicitacao) =>
      s.tipo === "emergencia" && !["concluido", "cancelada"].includes(s.status);
    return arr.sort((a, b) => {
      const ea = ativa(a) ? 1 : 0;
      const eb = ativa(b) ? 1 : 0;
      if (ea !== eb) return eb - ea;
      return b.criadaEm - a.criadaEm;
    });
  }, [solicitacoes, filtroTipo, filtroStatus]);

  // Alerta sonoro discreto ao chegar nova emergência registrada
  const protocolosVistos = useRef<Set<string>>(new Set());
  const inicializado = useRef(false);
  useEffect(() => {
    const ativas = solicitacoes.filter(
      (s) => s.tipo === "emergencia" && s.status === "emergencia_registrada",
    );
    if (!inicializado.current) {
      ativas.forEach((s) => protocolosVistos.current.add(s.protocolo));
      inicializado.current = true;
      return;
    }
    const novas = ativas.filter((s) => !protocolosVistos.current.has(s.protocolo));
    novas.forEach((s) => protocolosVistos.current.add(s.protocolo));
    if (novas.length > 0) tocarAlertaEmergencia();
  }, [solicitacoes]);


  const contar = (pred: (s: Solicitacao) => boolean) => solicitacoes.filter(pred).length;

  return (
    <PageLayout
      title="Área do monitor"
      intro="Acompanhe e atenda as solicitações dos participantes da SBPC."
    >
      <div className={`mb-5 flex flex-wrap items-center gap-3 rounded-2xl border-2 ${meta.cls} px-4 py-3`}>
        <meta.Icon size={24} aria-hidden="true" />
        <div className="flex-1">
          <p className="text-sm font-semibold text-foreground">{monitor.nome}</p>
          <p className="text-xs text-muted-foreground">{meta.label}</p>
        </div>
        <Link
          to="/manuais/monitor"
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
          title="Abrir manual do monitor"
        >
          <BookOpen className="h-4 w-4" aria-hidden /> Manual
        </Link>
        <button
          type="button"
          onClick={() => monitorSessao.set(null)}
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
        >
          Trocar perfil
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat
          label="Emergências"
          value={contar(
            (i) => i.tipo === "emergencia" && !["concluido", "cancelada"].includes(i.status),
          )}
          tone="destructive"
        />
        <Stat
          label="Aguardando"
          value={contar((i) =>
            ["aguardando", "aguardando_coordenacao", "emergencia_registrada"].includes(i.status),
          )}
          tone="warning"
        />
        <Stat
          label="Em andamento"
          value={contar((i) =>
            ["designado", "a_caminho", "iniciado", "embarcado", "ciencia_confirmada", "equipe_acionada"].includes(
              i.status,
            ),
          )}
          tone="primary"
        />
        <Stat label="Concluídas" value={contar((i) => i.status === "concluido")} tone="success" />
      </div>

      <FiltroSecao titulo="Tipo de ajuda">
        <Chip ativo={filtroTipo === "todas"} onClick={() => setFiltroTipo("todas")}>Todas</Chip>
        {(Object.keys(TIPO_META) as TipoAjuda[]).map((t) => {
          const TipoIcon = TIPO_META[t].Icon;
          return (
            <Chip key={t} ativo={filtroTipo === t} onClick={() => setFiltroTipo(t)}>
              <TipoIcon size={18} strokeWidth={2.25} aria-hidden="true" className="mr-1 inline" />
              {TIPO_META[t].label}
            </Chip>
          );
        })}
        <Chip ativo={filtroTipo === "proximas"} onClick={() => setFiltroTipo("proximas")}>
          <MapPin size={18} strokeWidth={2.25} aria-hidden="true" className="mr-1 inline" />Próximas de mim
        </Chip>

      </FiltroSecao>

      <FiltroSecao titulo="Situação">
        <Chip ativo={filtroStatus === "todas"} onClick={() => setFiltroStatus("todas")}>Todas</Chip>
        <Chip ativo={filtroStatus === "aguardando"} onClick={() => setFiltroStatus("aguardando")}>
          Aguardando atendimento
        </Chip>
        <Chip ativo={filtroStatus === "andamento"} onClick={() => setFiltroStatus("andamento")}>
          Em andamento
        </Chip>
        <Chip ativo={filtroStatus === "concluidas"} onClick={() => setFiltroStatus("concluidas")}>
          Concluídas
        </Chip>
      </FiltroSecao>

      {filtradas.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
          Nenhuma solicitação corresponde aos filtros atuais.
        </p>
      ) : (
        <ul role="list" className="mt-3 grid gap-3">
          {filtradas.map((s) => (
            <CardSolicitacao key={s.protocolo} s={s} monitor={monitor} />
          ))}
        </ul>
      )}
    </PageLayout>
  );
}

function CardSolicitacao({ s, monitor }: { s: Solicitacao; monitor: Monitor }) {
  const tipo = TIPO_META[s.tipo];
  const status = statusMeta(s.status);
  const prioridade = PRIORIDADE_META[s.prioridade];
  const destino =
    (s.destinoLocalId && LOCAIS.find((l) => l.id === s.destinoLocalId)?.nome) ||
    s.destinoDescricao ||
    "—";
  const origem =
    (s.origemLocalId && LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
    s.origemDescricao ||
    "—";
  const hora = new Date(s.criadaEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  const ehMeu = s.monitor?.nome === monitor.nome;
  const ehTransporte = s.tipo === "transporte";
  const ehEmergencia = s.tipo === "emergencia";
  const ehCoord = monitor.perfil === "coordenacao";

  // Fluxos diferentes por tipo. Emergência e transporte têm trilhos da coordenação.
  const podeAssumirTransp = ehTransporte && ehCoord && s.status === "aguardando_coordenacao";
  const podeAssumirAjuda = !ehTransporte && !ehEmergencia && s.status === "aguardando";
  const podeDesignarVeic = ehTransporte && ehCoord && s.status === "aguardando_coordenacao";
  const podeACaminhoTransp = ehTransporte && ehCoord && s.status === "designado";
  const podeEmbarcar = ehTransporte && ehCoord && (s.status === "designado" || s.status === "a_caminho");
  const podeAceitar = !ehTransporte && !ehEmergencia && ehMeu && s.status === "designado";
  const podeRejeitar = podeAceitar;
  const podeConcluirTransp = ehTransporte && ehCoord && (s.status === "embarcado" || s.status === "a_caminho" || s.status === "designado");
  const podeConcluir = !ehTransporte && !ehEmergencia && ehMeu && s.status === "iniciado";
  const podeEncaminhar =
    !["concluido", "cancelada", "encaminhada"].includes(s.status) && !ehCoord && !ehTransporte && !ehEmergencia;
  const podeCancelarTransp = ehTransporte && ehCoord && !["concluido", "cancelada"].includes(s.status);

  // Emergência — apenas coordenação opera o fluxo
  const podeConfirmarCiencia = ehEmergencia && ehCoord && s.status === "emergencia_registrada";
  const podeAcionarEquipe = ehEmergencia && ehCoord && (s.status === "emergencia_registrada" || s.status === "ciencia_confirmada");
  const podeAtendimentoEmergencia = ehEmergencia && ehCoord && (s.status === "ciencia_confirmada" || s.status === "equipe_acionada");
  const podeEncerrarEmergencia = ehEmergencia && ehCoord && !["concluido", "cancelada"].includes(s.status);

  const destaqueEmergencia =
    ehEmergencia && !["concluido", "cancelada"].includes(s.status)
      ? "border-2 border-destructive/60 bg-destructive/[0.03]"
      : "border border-border bg-card";

  return (
    <li className={`rounded-2xl p-4 shadow-sm ${destaqueEmergencia}`}>
      {ehEmergencia && !["concluido", "cancelada"].includes(s.status) ? (
        <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-destructive">
          <Ambulance size={18} strokeWidth={2.25} aria-hidden="true" /> Emergência médica — prioridade máxima
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${tipo.cls}`}>
          <tipo.Icon size={18} strokeWidth={2.25} aria-hidden="true" />
          {tipo.label}
        </span>

        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${status.cls}`}>
          <span aria-hidden="true" className={`size-1.5 rounded-full ${status.dot}`} />
          {status.label}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${prioridade.cls}`}
          aria-label={`Prioridade ${prioridade.label}`}
        >
          <PrioridadeIcon nivel={s.prioridade} size={18} />
          {prioridade.label}
        </span>
        <span className="ml-auto text-xs text-muted-foreground">
          #{s.protocolo} · {hora}
        </span>
      </div>

      <dl className="mt-3 grid gap-1 text-sm">
        <div className="flex gap-2">
          <dt className="w-24 shrink-0 text-muted-foreground">{ehTransporte ? "Embarque" : "Origem"}</dt>
          <dd className="font-medium text-foreground">{origem}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-24 shrink-0 text-muted-foreground">Destino</dt>
          <dd className="font-medium text-foreground">{destino}</dd>
        </div>
        {ehTransporte && s.numeroPessoas != null ? (
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-muted-foreground">Pessoas</dt>
            <dd className="text-foreground">{s.numeroPessoas}</dd>
          </div>
        ) : null}
        {s.nomeUsuario || s.contato ? (
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-muted-foreground">Contato</dt>
            <dd className="text-foreground">
              {s.nomeUsuario ?? "Anônimo"}
              {s.contato ? ` · ${s.contato}` : ""}
            </dd>
          </div>
        ) : null}
        {s.observacoes ? (
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-muted-foreground">Obs.</dt>
            <dd className="text-foreground">{s.observacoes}</dd>
          </div>
        ) : null}
        {s.necessidades && s.necessidades.length > 0 ? (
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-muted-foreground">{ehTransporte ? "Necessidade" : "Apoios"}</dt>
            <dd className="text-foreground">{s.necessidades.join(", ")}</dd>
          </div>
        ) : null}
        {ehTransporte && s.veiculo ? (
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-muted-foreground">Veículo</dt>
            <dd className="text-foreground font-medium">{s.veiculo}</dd>
          </div>
        ) : null}
        {ehTransporte && s.responsavel ? (
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-muted-foreground">Responsável</dt>
            <dd className="text-foreground">{s.responsavel}</dd>
          </div>
        ) : null}
        {s.monitor && !ehTransporte ? (
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-muted-foreground">Monitor</dt>
            <dd className="text-foreground inline-flex items-center gap-1.5">
              {(() => {
                const PIcon = PERFIL_META[s.monitor.perfil].Icon;
                return <PIcon size={18} strokeWidth={2.25} aria-hidden="true" />;
              })()}
              {s.monitor.nome} ({PERFIL_META[s.monitor.perfil].label})
            </dd>
          </div>
        ) : null}

      </dl>

      <div className="mt-3">
        <MapaChamado solicitacao={s} altura="220px" />
      </div>

      {ehTransporte && ehCoord ? <PainelTransporteCoord s={s} monitor={monitor} /> : null}


      <div className="mt-4 flex flex-wrap gap-2">
        {podeAssumirAjuda ? (
          <Acao primaria onClick={() => solicitacoesStore.updateStatus(s.protocolo, "designado", monitor)}>
            Assumir atendimento
          </Acao>
        ) : null}
        {podeAssumirTransp || podeDesignarVeic ? (
          <Acao
            primaria
            onClick={() => solicitacoesStore.updateStatus(s.protocolo, "designado", monitor)}
          >
            Designar veículo
          </Acao>
        ) : null}
        {podeACaminhoTransp ? (
          <Acao onClick={() => solicitacoesStore.updateStatus(s.protocolo, "a_caminho")}>
            Veículo a caminho
          </Acao>
        ) : null}
        {podeAceitar ? (
          <Acao primaria onClick={() => solicitacoesStore.updateStatus(s.protocolo, "iniciado")}>
            Aceitar chamado
          </Acao>
        ) : null}
        {podeRejeitar ? (
          <Acao
            tom="ghost"
            onClick={() => {
              const motivo = window.prompt("Motivo da rejeição:")?.trim();
              if (!motivo) return;
              void solicitacoesStore.updateStatus(s.protocolo, "aguardando", null);
            }}
          >
            Rejeitar
          </Acao>
        ) : null}
        {podeEmbarcar ? (
          <Acao onClick={() => solicitacoesStore.updateStatus(s.protocolo, "embarcado")}>
            Passageiro embarcado
          </Acao>
        ) : null}
        {podeConcluir || podeConcluirTransp ? (
          <Acao tom="success" onClick={() => solicitacoesStore.updateStatus(s.protocolo, "concluido")}>
            Concluir atendimento
          </Acao>
        ) : null}
        {podeCancelarTransp ? (
          <Acao tom="ghost" onClick={() => solicitacoesStore.updateStatus(s.protocolo, "cancelada")}>
            Cancelar
          </Acao>
        ) : null}
        {podeEncaminhar ? (
          <Acao tom="ghost" onClick={() => solicitacoesStore.updateStatus(s.protocolo, "encaminhada")}>
            Encaminhar para coordenação
          </Acao>
        ) : null}
        {podeConfirmarCiencia ? (
          <Acao primaria onClick={() => solicitacoesStore.updateStatus(s.protocolo, "ciencia_confirmada", monitor)}>
            Confirmar ciência
          </Acao>
        ) : null}
        {podeAcionarEquipe ? (
          <Acao onClick={() => solicitacoesStore.updateStatus(s.protocolo, "equipe_acionada", monitor)}>
            Equipe acionada
          </Acao>
        ) : null}
        {podeAtendimentoEmergencia ? (
          <Acao onClick={() => solicitacoesStore.updateStatus(s.protocolo, "iniciado", monitor)}>
            Atendimento em andamento
          </Acao>
        ) : null}
        {podeEncerrarEmergencia ? (
          <Acao tom="success" onClick={() => solicitacoesStore.updateStatus(s.protocolo, "concluido", monitor)}>
            Encerrar ocorrência
          </Acao>
        ) : null}
        {ehEmergencia && !ehCoord && !["concluido", "cancelada"].includes(s.status) ? (
          <span className="self-center text-xs text-muted-foreground" aria-live="polite">
            Aguardando atuação da coordenação.
          </span>
        ) : null}
        {!ehMeu && s.monitor && !ehTransporte && !ehEmergencia && !["aguardando", "concluido", "cancelada"].includes(s.status) ? (
          <span className="self-center text-xs text-muted-foreground" aria-live="polite">
            Sob atendimento de {s.monitor.nome}.
          </span>
        ) : null}
      </div>
    </li>
  );
}

function PainelTransporteCoord({ s, monitor }: { s: Solicitacao; monitor: Monitor }) {
  const [veiculo, setVeiculo] = useState<string>(s.veiculo ?? "");
  const [responsavel, setResponsavel] = useState<string>(s.responsavel ?? monitor.nome);
  const [obs, setObs] = useState<string>(s.observacaoInterna ?? "");
  const [salvando, setSalvando] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const salvar = async () => {
    setSalvando(true);
    setFeedback(null);
    try {
      await solicitacoesStore.updateTransporte(s.protocolo, {
        veiculo: veiculo || null,
        responsavel: responsavel.trim() || null,
        observacaoInterna: obs.trim() || null,
      });
      setFeedback("Salvo.");
    } catch {
      setFeedback("Erro ao salvar.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <section
      aria-label="Controles da coordenação de transporte"
      className="mt-3 rounded-xl border border-warning/40 bg-warning/5 p-3"
    >
      <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Bus size={18} strokeWidth={2.25} aria-hidden="true" /> Coordenação de transporte
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-foreground">Veículo</span>
          <div className="flex flex-wrap gap-2">
            {["Veículo 1", "Veículo 2"].map((v) => (
              <button
                type="button"
                key={v}
                onClick={() => setVeiculo(veiculo === v ? "" : v)}
                aria-pressed={veiculo === v}
                className={`min-h-9 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  veiculo === v
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-secondary"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <label className="grid gap-1.5 text-xs">
          <span className="font-medium text-foreground">Responsável</span>
          <input
            type="text"
            value={responsavel}
            onChange={(e) => setResponsavel(e.target.value)}
            placeholder="Nome do motorista ou responsável"
            className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
          />
        </label>
      </div>
      <label className="mt-3 grid gap-1.5 text-xs">
        <span className="font-medium text-foreground">Observação interna</span>
        <textarea
          value={obs}
          onChange={(e) => setObs(e.target.value)}
          rows={2}
          placeholder="Notas da coordenação (não visíveis ao solicitante)."
          className="rounded-lg border border-input bg-card px-3 py-2 text-sm"
        />
      </label>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={salvar}
          disabled={salvando}
          className="inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-[color:var(--sbpc-blue)] disabled:opacity-60"
        >
          {salvando ? "Salvando…" : "Salvar dados do veículo"}
        </button>
        {feedback ? <span className="text-xs text-muted-foreground" aria-live="polite">{feedback}</span> : null}
      </div>
    </section>
  );
}

function Acao({
  children,
  onClick,
  primaria,
  tom = "default",
}: {
  children: React.ReactNode;
  onClick: () => void;
  primaria?: boolean;
  tom?: "default" | "success" | "ghost";
}) {
  const cls = primaria
    ? "bg-primary text-primary-foreground hover:bg-[color:var(--sbpc-blue)]"
    : tom === "success"
      ? "bg-success text-success-foreground hover:brightness-95"
      : tom === "ghost"
        ? "border border-border bg-card text-foreground hover:bg-secondary"
        : "bg-secondary text-foreground hover:bg-secondary/80";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold ${cls}`}
    >
      {children}
    </button>
  );
}

function FiltroSecao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {titulo}
      </p>
      <div role="group" aria-label={titulo} className="flex flex-wrap gap-2">
        {children}
      </div>
    </div>
  );
}

function Chip({
  children,
  ativo,
  onClick,
}: {
  children: React.ReactNode;
  ativo: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-medium transition ${
        ativo
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:bg-secondary"
      }`}
    >
      {children}
    </button>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "warning" | "primary" | "success" | "muted" | "destructive";
}) {
  const map = {
    warning: "bg-warning/15 border-warning/40",
    primary: "bg-primary/10 border-primary/30",
    success: "bg-success/15 border-success/40",
    muted: "bg-secondary border-border",
    destructive: "bg-destructive/10 border-destructive/40",
  };
  return (
    <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${map[tone]}`}>
      <strong className="text-lg leading-none">{value}</strong>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

// Alerta sonoro discreto via WebAudio (2 beeps suaves). Sem dependências, sem assets.
function tocarAlertaEmergencia() {
  try {
    const AC: typeof AudioContext | undefined =
      (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const beep = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, ctx.currentTime + start);
      gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + start + 0.02);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + dur + 0.02);
    };
    beep(880, 0, 0.18);
    beep(660, 0.22, 0.22);
    setTimeout(() => ctx.close().catch(() => {}), 1200);
  } catch {
    // silencioso
  }
}
