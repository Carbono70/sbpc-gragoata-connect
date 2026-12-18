import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { getCriancaFotoUrl } from "@/lib/crianca-foto.functions";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  Bell,
  BellOff,
  BookOpen,
  CheckCircle2,
  Clock,
  LogOut,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { PrioridadeIcon } from "@/components/PrioridadeIcon";
import { useAuth, ROLE_LABEL, ROLES_ATENDENTE } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { LOCAIS, useLocaisSubscription } from "@/lib/locais";
import {
  PRIORIDADE_META,
  statusMeta,
  TIPO_META,
  type Prioridade,
  type StatusSolicitacao,
  type TipoAjuda,
} from "@/lib/solicitacoes";
import {
  atualizarAtendimento,
  listarBroadcasts,
  meuPerfilAtendente,
  minhaFila,
  rejeitarAtendimento,
  setMeuStatus,
} from "@/lib/atendente.functions";
import { AvisosInbox } from "@/components/AvisosInbox";
import { PushEquipeToggle } from "@/components/PushEquipeToggle";
import { MapaChamado } from "@/components/MapaChamado";

export const Route = createFileRoute("/atendente")({
  head: () => ({
    meta: [
      { title: "Atendente — SBPC 2026 na UFF" },
      {
        name: "description",
        content: "App do atendente: minha fila, transições de status e avisos da central.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={ROLES_ATENDENTE}>
      <AtendentePage />
    </RequireAuth>
  ),
});

type StatusAtendente = "disponivel" | "em_atendimento" | "fora_de_servico";

type FilaItem = {
  protocolo: string;
  tipo: string;
  status: string;
  prioridade: string;
  nome_usuario: string | null;
  contato: string | null;
  origem_local_id: string | null;
  origem_descricao: string | null;
  origem_tipo: string | null;
  origem_lat: number | null;
  origem_lng: number | null;
  origem_marcada_lat: number | null;
  origem_marcada_lng: number | null;
  destino_local_id: string | null;
  destino_descricao: string | null;
  observacoes: string | null;
  necessidades: string[] | null;
  criada_em: string;
};

type Broadcast = {
  id: string;
  tipo: string;
  payload: any;
  criado_em: string;
};

type Perfil = {
  user_id: string;
  username: string | null;
  nome: string | null;
  roles: string[];
  status: StatusAtendente;
};

const STATUS_ATENDENTE_META: Record<StatusAtendente, { label: string; cls: string }> = {
  disponivel: { label: "Em serviço", cls: "bg-success/20 text-foreground border-success/50" },
  em_atendimento: { label: "Em atendimento", cls: "bg-primary/15 text-foreground border-primary/40" },
  fora_de_servico: { label: "Fora de serviço", cls: "bg-muted text-muted-foreground border-border" },
};

// Próximo passo recomendado por status atual, específico por tipo de chamado.
function proximasTransicoes(
  tipo: string,
  status: string,
): { label: string; novo: StatusSolicitacao }[] {
  if (tipo === "transporte_acessivel" || tipo === "transporte") {
    switch (status) {
      case "designado":
        return [{ label: "Aceitar chamado", novo: "a_caminho" }];
      case "a_caminho":
        return [{ label: "Passageiro embarcado", novo: "embarcado" }];
      case "embarcado":
        return [{ label: "Concluir transporte", novo: "concluido" }];
      default:
        return [];
    }
  }
  switch (status) {
    case "designado":
      return [{ label: "Aceitar chamado", novo: "iniciado" }];
    case "iniciado":
      return [{ label: "Concluir", novo: "concluido" }];
    default:
      return [];
  }
}



function AtendentePage() {
  useLocaisSubscription();
  const auth = useAuth();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [fila, setFila] = useState<FilaItem[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const carregarPerfil = useServerFn(meuPerfilAtendente);
  const carregarFila = useServerFn(minhaFila);
  const carregarBroadcasts = useServerFn(listarBroadcasts);
  const mudarStatus = useServerFn(setMeuStatus);
  const transicionar = useServerFn(atualizarAtendimento);
  const rejeitar = useServerFn(rejeitarAtendimento);
  const [rejeitando, setRejeitando] = useState<FilaItem | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    setRefreshing(true);
    try {
      const [p, f, b] = await Promise.all([
        carregarPerfil(),
        carregarFila(),
        carregarBroadcasts(),
      ]);
      setPerfil(p as Perfil);
      // Criança perdida é restrita à Central de Emergências — não expor a atendentes de campo.
      setFila((f as FilaItem[]).filter((s) => s.tipo !== "crianca_perdida"));
      setBroadcasts(
        (b as Broadcast[]).filter(
          (bc) => bc.tipo !== "crianca_perdida" && bc.tipo !== "crianca_perdida_validada",
        ),
      );
      setUltimaAtualizacao(new Date());
    } catch (e: any) {
      setError(e?.message ?? "Falha ao carregar dados");
    } finally {
      setRefreshing(false);
    }
  }, [carregarPerfil, carregarFila, carregarBroadcasts]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Realtime: atualiza fila quando solicitações ou broadcasts mudarem.
  useEffect(() => {
    const ch = supabase
      .channel("atendente-rt")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "solicitacoes" },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "broadcasts" },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [refresh]);

  // Alerta sonoro quando aparecem novos chamados designados/na fila.
  const audioCtxRef = useRef<AudioContext | null>(null);
  const conhecidosRef = useRef<Set<string> | null>(null);
  const [muted, setMuted] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("sbpc.atendente.mute") === "1";
  });
  const beep = useCallback(() => {
    if (muted) return;
    if (typeof window === "undefined") return;
    try {
      if (!audioCtxRef.current) {
        const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (Ctx) audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === "suspended") void ctx.resume();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g);
      g.connect(ctx.destination);
      o.type = "square";
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      o.start();
      o.stop(ctx.currentTime + 0.65);
    } catch {
      /* noop */
    }
  }, [muted]);
  useEffect(() => {
    const atuais = new Set(fila.map((f) => f.protocolo));
    const anteriores = conhecidosRef.current;
    if (anteriores) {
      const novos: string[] = [];
      for (const p of atuais) if (!anteriores.has(p)) novos.push(p);
      if (novos.length > 0) beep();
    }
    conhecidosRef.current = atuais;
  }, [fila, beep]);
  const toggleMute = () => {
    setMuted((m) => {
      const next = !m;
      try {
        localStorage.setItem("sbpc.atendente.mute", next ? "1" : "0");
      } catch {
        /* noop */
      }
      return next;
    });
  };


  const onStatusChange = async (novo: StatusAtendente) => {
    if (!perfil) return;
    setBusy(true);
    try {
      await mudarStatus({ data: { status: novo } });
      setPerfil({ ...perfil, status: novo });
    } catch (e: any) {
      setError(e?.message ?? "Falha ao atualizar status");
    } finally {
      setBusy(false);
    }
  };

  const onTransicao = async (protocolo: string, novo: StatusSolicitacao) => {
    setBusy(true);
    try {
      await transicionar({ data: { protocolo, novoStatus: novo as any } });
      await refresh();
    } catch (e: any) {
      setError(e?.message ?? "Falha ao atualizar atendimento");
    } finally {
      setBusy(false);
    }
  };

  const onConfirmarRejeicao = async (protocolo: string, motivo: string) => {
    setBusy(true);
    try {
      await rejeitar({ data: { protocolo, motivo } });
      setRejeitando(null);
      await refresh();
    } catch (e: any) {
      setError(e?.message ?? "Falha ao rejeitar atendimento");
    } finally {
      setBusy(false);
    }
  };


  const sair = async () => {
    await supabase.auth.signOut();
    window.location.href = "/auth";
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-3 px-3 pb-24 pt-3 sm:px-4">
      <a href="#conteudo" className="skip-link">Pular para o conteúdo</a>
      <h1 className="sr-only">Painel do atendente</h1>
      {/* Header sticky */}
      <header className="sticky top-0 z-10 -mx-3 flex flex-wrap items-center gap-2 border-b border-border bg-background/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4">
        <div className="flex-1">
          <p className="text-sm font-semibold">
            {perfil?.nome ?? perfil?.username ?? auth.username ?? "Atendente"}
          </p>
          <p className="text-xs text-muted-foreground">
            {perfil?.roles.map((r) => ROLE_LABEL[r as keyof typeof ROLE_LABEL] ?? r).join(" · ") ||
              "Atendente"}
          </p>
        </div>
        <button
          onClick={() => void refresh()}
          disabled={refreshing}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs hover:bg-secondary disabled:opacity-60"
          aria-label="Atualizar"
          title={ultimaAtualizacao ? `Atualizado às ${ultimaAtualizacao.toLocaleTimeString()}` : "Atualizar"}
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : undefined} />
          {ultimaAtualizacao ? (
            <span className="hidden sm:inline tabular-nums text-muted-foreground">
              {ultimaAtualizacao.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={!muted}
          title={muted ? "Som mudo" : "Som ativo"}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs hover:bg-secondary"
        >
          {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
        </button>
        <Link
          to={perfil?.roles.includes("motorista") ? "/manuais/motorista" : "/manuais/monitor"}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs hover:bg-secondary"
          title="Abrir manual"
        >
          <BookOpen size={16} aria-hidden /> Manual
        </Link>
        <PushEquipeToggle compact />
        <button
          onClick={() => void sair()}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs hover:bg-secondary"
        >
          <LogOut size={16} /> Sair
        </button>
      </header>

      <main id="conteudo" className="flex flex-col gap-3">


      {error ? (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {/* Status pessoal: binário entrar/sair de serviço */}
      <section aria-label="Meu status" className="rounded-2xl border border-border bg-card p-3">
        <div className="mb-2 flex items-center gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Meu status
          </p>
          {perfil ? (
            <span
              className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs ${
                STATUS_ATENDENTE_META[perfil.status]?.cls ?? ""
              }`}
            >
              {perfil.status === "em_atendimento" ? (
                <Activity size={12} />
              ) : perfil.status === "disponivel" ? (
                <Play size={12} />
              ) : (
                <Clock size={12} />
              )}
              {STATUS_ATENDENTE_META[perfil.status]?.label ?? perfil.status}
            </span>
          ) : null}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            disabled={busy || perfil?.status === "disponivel" || perfil?.status === "em_atendimento"}
            onClick={() => void onStatusChange("disponivel")}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-success/50 bg-success/15 px-4 py-2 text-sm font-semibold transition hover:bg-success/25 disabled:opacity-40"
          >
            <Play size={18} /> Entrar em serviço
          </button>
          <button
            disabled={busy || perfil?.status === "fora_de_servico"}
            onClick={() => void onStatusChange("fora_de_servico")}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold transition hover:bg-secondary disabled:opacity-40"
          >
            <Pause size={18} /> Sair de serviço
          </button>
        </div>
        {perfil?.status === "em_atendimento" ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Você está em atendimento ativo — o status volta para "Em serviço" ao concluir.
          </p>
        ) : null}
      </section>


      {/* Inbox de avisos da Central */}
      <AvisosInbox />

      {/* Broadcasts em destaque */}
      {broadcasts.length > 0 ? (
        <section aria-label="Avisos da central" className="rounded-2xl border-2 border-warning/50 bg-warning/10 p-3">
          <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
            <Radio size={16} /> Avisos da central
          </p>
          <ul className="grid gap-2">
            {broadcasts.slice(0, 5).map((b) => (
              <li key={b.id} className="rounded-xl border border-border bg-card p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase">
                    <Bell size={14} />
                    {b.tipo === "crianca_perdida_validada"
                      ? "Criança perdida"
                      : b.tipo.replaceAll("_", " ")}
                  </span>
                  <time className="text-xs text-muted-foreground">
                    {new Date(b.criado_em).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                </div>
                {b.payload?.protocolo ? (
                  <p className="mt-1 text-xs text-muted-foreground">#{b.payload.protocolo}</p>
                ) : null}
                {b.payload?.nome ? (
                  <p className="mt-1 font-medium">{b.payload.nome}</p>
                ) : null}
                {b.payload?.observacoes ? (
                  <p className="mt-1 text-foreground">{b.payload.observacoes}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Minha fila */}
      <section aria-label="Minha fila">
        <h2 className="mb-2 text-sm font-semibold">Minha fila ({fila.length})</h2>
        {fila.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
            Nenhum atendimento designado a você no momento.
          </p>
        ) : (
          <ul className="grid gap-2">
            {fila.map((s) => (
              <CardFila
                key={s.protocolo}
                s={s}
                busy={busy}
                onTransicao={onTransicao}
                onRejeitar={(item) => setRejeitando(item)}
              />
            ))}
          </ul>
        )}
      </section>

      <p className="mt-2 text-center text-xs text-muted-foreground">
        <Link to="/" className="underline-offset-2 hover:underline">
          Início
        </Link>
      </p>
      </main>
      {rejeitando ? (
        <ModalRejeitar
          item={rejeitando}
          busy={busy}
          onCancelar={() => setRejeitando(null)}
          onConfirmar={onConfirmarRejeicao}
        />
      ) : null}
    </div>
  );
}



function CardFila({
  s,
  busy,
  onTransicao,
  onRejeitar,
}: {
  s: FilaItem;
  busy: boolean;
  onTransicao: (protocolo: string, novo: StatusSolicitacao) => Promise<void>;
  onRejeitar: (item: FilaItem) => void;
}) {
  const tipo = TIPO_META[s.tipo as TipoAjuda] ?? TIPO_META.acessibilidade;
  const status = statusMeta(s.status);
  const prioridade =
    PRIORIDADE_META[s.prioridade as Prioridade] ?? PRIORIDADE_META.normal;
  const origem =
    (s.origem_local_id && LOCAIS.find((l) => l.id === s.origem_local_id)?.nome) ||
    s.origem_descricao ||
    "—";
  const destino =
    (s.destino_local_id && LOCAIS.find((l) => l.id === s.destino_local_id)?.nome) ||
    s.destino_descricao ||
    "—";
  const hora = new Date(s.criada_em).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const acoes = proximasTransicoes(s.tipo, s.status);
  const concluida = s.status === "concluido" || s.status === "cancelada";
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (s.tipo === "crianca_perdida") {
      getCriancaFotoUrl({ data: { protocolo: s.protocolo } })
        .then((r) => { if (!cancelled) setFotoUrl(r?.url ?? null); })
        .catch((e) => console.error("[atendente] foto:", e));
    }
    return () => { cancelled = true; };
  }, [s.protocolo, s.tipo]);

  return (
    <li className="rounded-2xl border border-border bg-card p-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${tipo.cls}`}>
          <tipo.Icon size={14} aria-hidden="true" />
          {tipo.label}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${status.cls}`}>
          <span aria-hidden="true" className={`size-1.5 rounded-full ${status.dot}`} />
          {status.label}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${prioridade.cls}`}>
          <PrioridadeIcon nivel={s.prioridade as Prioridade} size={14} />
          {prioridade.label}
        </span>
        <span className="ml-auto text-xs text-muted-foreground">
          #{s.protocolo} · {hora}
        </span>
      </div>

      {s.tipo === "crianca_perdida" && fotoUrl ? (
        <div className="relative mt-2 select-none">
          <img
            src={fotoUrl}
            alt="Foto da criança desaparecida"
            draggable={false}
            onDragStart={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
            className="max-h-48 w-full rounded-xl border border-border object-contain bg-secondary select-none [-webkit-touch-callout:none] [-webkit-user-select:none]"
            style={{ WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none" } as React.CSSProperties}
          />
          <div
            aria-hidden="true"
            onContextMenu={(e) => e.preventDefault()}
            className="absolute inset-0 rounded-xl"
            style={{ WebkitTouchCallout: "none" } as React.CSSProperties}
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            Foto de menor — uso restrito. Não compartilhe.
          </p>
        </div>
      ) : null}

      <dl className="mt-2 grid gap-0.5 text-sm">
        <div className="flex gap-2">
          <dt className="w-20 shrink-0 text-muted-foreground">Origem</dt>
          <dd className="font-medium">{origem}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-20 shrink-0 text-muted-foreground">Destino</dt>
          <dd className="font-medium">{destino}</dd>
        </div>
        {s.nome_usuario || s.contato ? (
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-muted-foreground">Contato</dt>
            <dd>
              {s.nome_usuario ?? "Anônimo"}
              {s.contato ? (
                <>
                  {" · "}
                  <a className="underline" href={`tel:${s.contato}`}>
                    {s.contato}
                  </a>
                </>
              ) : null}
            </dd>
          </div>
        ) : null}
        {s.observacoes ? (
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-muted-foreground">Obs.</dt>
            <dd>{s.observacoes}</dd>
          </div>
        ) : null}
        {s.necessidades && s.necessidades.length > 0 ? (
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-muted-foreground">Apoios</dt>
            <dd>{s.necessidades.join(", ")}</dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-3">
        <MapaChamado
          solicitacao={{
            protocolo: s.protocolo,
            tipo: s.tipo,
            status: s.status,
            prioridade: s.prioridade,
            nomeUsuario: s.nome_usuario,
            contato: s.contato,
            origemLocalId: s.origem_local_id,
            origemDescricao: s.origem_descricao,
            origemTipo: (s.origem_tipo as any) ?? null,
            origemLat: s.origem_lat,
            origemLng: s.origem_lng,
            origemMarcadaLat: s.origem_marcada_lat,
            origemMarcadaLng: s.origem_marcada_lng,
            destinoLocalId: s.destino_local_id,
            destinoDescricao: s.destino_descricao,
            observacoes: s.observacoes,
            necessidades: s.necessidades,
            criadaEm: new Date(s.criada_em).getTime(),
            historico: [],
          } as any}
          altura="220px"
        />
      </div>



      {!concluida && s.tipo === "crianca_perdida" ? (
        <p className="mt-3 rounded-xl border border-dashed border-border bg-secondary/40 p-2 text-xs text-muted-foreground">
          Busca colaborativa — não há etapas individuais. Acompanhe pelo aviso da central e avise quando a criança for localizada.
        </p>
      ) : !concluida && acoes.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {acoes.map((a: { label: string; novo: StatusSolicitacao }) => (
            <button
              key={a.novo}
              disabled={busy}
              onClick={() => void onTransicao(s.protocolo, a.novo)}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-[color:var(--sbpc-blue)] disabled:opacity-50"
            >
              <CheckCircle2 size={16} /> {a.label}
            </button>
          ))}
          {s.status === "designado" ? (
            <button
              disabled={busy}
              onClick={() => onRejeitar(s)}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50"
            >
              Rejeitar
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function ModalRejeitar({
  item,
  busy,
  onCancelar,
  onConfirmar,
}: {
  item: FilaItem;
  busy: boolean;
  onCancelar: () => void;
  onConfirmar: (protocolo: string, motivo: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState("");
  const podeEnviar = motivo.trim().length > 0 && !busy;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rejeitar-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onCancelar}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-card p-4 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="rejeitar-titulo" className="text-base font-semibold">
          Rejeitar chamado #{item.protocolo}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Informe o motivo. O chamado voltará para a fila de triagem da central.
        </p>
        <textarea
          autoFocus
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          rows={4}
          maxLength={500}
          placeholder="Motivo da rejeição"
          className="mt-3 w-full rounded-xl border border-border bg-background p-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancelar}
            disabled={busy}
            className="inline-flex min-h-10 items-center rounded-xl border border-border bg-card px-4 text-sm hover:bg-secondary disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!podeEnviar}
            onClick={() => void onConfirmar(item.protocolo, motivo.trim())}
            className="inline-flex min-h-10 items-center rounded-xl border border-destructive/50 bg-destructive px-4 text-sm font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
          >
            Confirmar rejeição
          </button>
        </div>
      </div>
    </div>
  );
}
