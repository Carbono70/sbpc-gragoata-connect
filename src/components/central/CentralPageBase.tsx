import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Baby,
  BookOpen,
  Volume2,
  VolumeX,
  CheckCircle2,
  HeartPulse,
  Loader2,
  LogOut,
  MessageCircle,
  Radio,
  ShieldCheck,
  ThumbsDown,
  User,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { PrioridadeIcon } from "@/components/PrioridadeIcon";
import { useAuth, ROLE_LABEL } from "@/lib/auth";
import {
  listLinksChamados,
  gerarLinkChamado,
  revogarLinkChamado,
  type LinkChamado,
} from "@/lib/chamado-link.functions";
import { resolvePublicOrigin } from "@/lib/public-origin";
import { supabase } from "@/integrations/supabase/client";
import { LOCAIS, useLocaisSubscription } from "@/lib/locais";
import {
  PRIORIDADE_META,
  statusMeta,
  TIPO_META,
  useSolicitacoes,
  type Solicitacao,
  type StatusSolicitacao,
} from "@/lib/solicitacoes";
import {
  listAtendentes,
  
  designarSolicitacao,
  validarCriancaPerdida,
  descartarCriancaPerdida,
  confirmarCriancaEncontrada,
  reabrirCriancaPerdida,
  marcarCriancaLocalizada,
  encerrarEmergencia,
  rejeitarSolicitacao,
  reatribuirSolicitacao,
  getConfiguracaoCentral,
  alterarStatusAtendente,
} from "@/lib/central.functions";
import { toast } from "sonner";
import { listContatosWhatsappEmergencia } from "@/lib/whatsapp-emergencia.functions";
import {
  formatarNumeroWhatsapp,
  linkWhatsapp,
  montarMensagemCriancaPerdida,
  montarMensagemEmergencia,
  type ContatoWhatsapp,
} from "@/lib/whatsapp-emergencia";
import { getCriancaFotoUrl } from "@/lib/crianca-foto.functions";
import { CentralAvisosPanel } from "@/components/CentralAvisosPanel";
import { PushEquipeToggle } from "@/components/PushEquipeToggle";
import {
  perfilMonitorSugerido,
  papeisDoPerfilMonitor,
  LABEL_PERFIL_MONITOR,
} from "@/lib/perfil-monitor";
import { RelogioAoVivo } from "@/components/RelogioAoVivo";

type CentralId = "acessibilidade" | "emergencia";
type TipoSolicitacao = Solicitacao["tipo"];

export type CentralConfig = {
  id: CentralId;
  titulo: string;
  tiposAtendidos: TipoSolicitacao[];
  outraCentralRoute: "/central-acessibilidade" | "/central-emergencia";
  outraCentralLabel: string;
};

// --- Tipos auxiliares -------------------------------------------------------
type Atendente = {
  user_id: string;
  username: string | null;
  nome: string | null;
  roles: string[];
  status: string;
  atualizada_em?: string | null;
  veiculo_tipo?: string | null;
  cadastro_pendente?: boolean;
};


// Colunas do kanban
type ColunaId = "novas" | "designadas" | "andamento" | "concluidas";
const COLUNAS: { id: ColunaId; titulo: string; statuses: StatusSolicitacao[] }[] =
  [
    {
      id: "novas",
      titulo: "Novas / Triagem",
      statuses: [
        "aguardando",
        "aguardando_coordenacao",
        "emergencia_registrada",
      ],
    },
    {
      id: "designadas",
      titulo: "Designadas",
      statuses: ["designado", "ciencia_confirmada", "equipe_acionada"],
    },
    {
      id: "andamento",
      titulo: "Em andamento",
      statuses: ["a_caminho", "iniciado", "embarcado"],
    },
    {
      id: "concluidas",
      titulo: "Concluídas (recentes)",
      statuses: ["concluido", "cancelada", "encaminhada"],
    },
  ];

// --- Som de alerta ----------------------------------------------------------
const KEY_MUTE = "sbpc.central.mute.v1";
function useSomAlerta() {
  const [muted, setMuted] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(KEY_MUTE) === "1";
  });
  const ctxRef = useRef<AudioContext | null>(null);
  const unlock = () => {
    if (typeof window === "undefined") return;
    if (!ctxRef.current) {
      try {
        const Ctx =
          (window as any).AudioContext || (window as any).webkitAudioContext;
        if (Ctx) ctxRef.current = new Ctx();
      } catch {
        /* noop */
      }
    }
    if (ctxRef.current && ctxRef.current.state === "suspended") {
      void ctxRef.current.resume();
    }
  };
  const tocar = () => {
    if (muted) return;
    unlock();
    const ctx = ctxRef.current;
    if (!ctx) return;
    try {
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
  };
  const toggle = () => {
    setMuted((m) => {
      const next = !m;
      try {
        localStorage.setItem(KEY_MUTE, next ? "1" : "0");
      } catch {
        /* noop */
      }
      return next;
    });
    unlock();
  };
  return { muted, toggle, tocar, unlock };
}

// --- Página principal -------------------------------------------------------
export function CentralPageBase({ config }: { config: CentralConfig }) {
  useLocaisSubscription();
  const auth = useAuth();
  const todasSolicitacoes = useSolicitacoes();
  const som = useSomAlerta();
  const [agora, setAgora] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 1000 * 30);
    return () => clearInterval(id);
  }, []);

  const tiposSet = useMemo(
    () => new Set(config.tiposAtendidos),
    [config.tiposAtendidos],
  );

  // Chamados desta central (para ações)
  const solicitacoes = useMemo(
    () => todasSolicitacoes.filter((s) => tiposSet.has(s.tipo)),
    [todasSolicitacoes, tiposSet],
  );
  // Chamados da outra central (somente leitura) — apenas ativos
  const solicitacoesOutras = useMemo(
    () =>
      todasSolicitacoes.filter(
        (s) =>
          !tiposSet.has(s.tipo) &&
          !["concluido", "cancelada", "encaminhada"].includes(s.status),
      ),
    [todasSolicitacoes, tiposSet],
  );

  const fnAtendentes = useServerFn(listAtendentes);
  const fnGetConfig = useServerFn(getConfiguracaoCentral);
  const [atendentes, setAtendentes] = useState<Atendente[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [alertaDesignadoMin, setAlertaDesignadoMin] = useState<number>(5);
  const [alertaAtendimentoMin, setAlertaAtendimentoMin] = useState<number>(30);
  const [alertaTriagemMin, setAlertaTriagemMin] = useState<number>(3);

  const recarregar = () => {
    setCarregando(true);
    fnAtendentes()
      .then((a) => {
        setAtendentes(a as Atendente[]);
      })
      .catch((e: any) => {
        console.error("[central] carregar:", e);
        toast.error(
          e?.message ?? "Não foi possível atualizar a lista de atendentes",
        );
      })
      .finally(() => setCarregando(false));
  };

  // Atualização imediata de um atendente (sem esperar o recarregamento).
  const aplicarStatusLocal = (atendente: Atendente) => {
    setAtendentes((prev) =>
      prev.some((a) => a.user_id === atendente.user_id)
        ? prev.map((a) =>
            a.user_id === atendente.user_id
              ? { ...a, ...atendente, cadastro_pendente: false }
              : a,
          )
        : [...prev, { ...atendente, cadastro_pendente: false }],
    );
  };

  useEffect(() => {
    recarregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Configuração de tempos de alerta (com realtime)
  useEffect(() => {
    let vivo = true;
    const carregar = () => {
      fnGetConfig({ data: { central: config.id } })
        .then((r: any) => {
          if (!vivo) return;
          setAlertaDesignadoMin(r.alerta_designado_min ?? 5);
          setAlertaAtendimentoMin(r.alerta_atendimento_min ?? 30);
          setAlertaTriagemMin(r.alerta_triagem_min ?? 3);
        })
        .catch((e) => console.error("[central] config:", e));
    };
    carregar();
    const ch = supabase
      .channel(`config-central-${config.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "configuracoes_central",
          filter: `central=eq.${config.id}`,
        },
        () => carregar(),
      )
      .subscribe();
    return () => {
      vivo = false;
      void supabase.removeChannel(ch);
    };
  }, [config.id, fnGetConfig]);

  // Alerta sonoro: apenas para chamados desta central
  const vistosRef = useRef<Set<string>>(new Set());
  const iniRef = useRef(false);
  useEffect(() => {
    const tiposCriticos: TipoSolicitacao[] =
      config.id === "emergencia"
        ? (["emergencia", "crianca_perdida"] as TipoSolicitacao[])
        : ([] as TipoSolicitacao[]);
    if (tiposCriticos.length === 0) {
      iniRef.current = true;
      return;
    }
    const criticas = solicitacoes.filter(
      (s) =>
        tiposCriticos.includes(s.tipo) &&
        !["concluido", "cancelada", "encaminhada"].includes(s.status),
    );
    if (!iniRef.current) {
      criticas.forEach((s) => vistosRef.current.add(s.protocolo));
      iniRef.current = true;
      return;
    }
    const novas = criticas.filter((s) => !vistosRef.current.has(s.protocolo));
    novas.forEach((s) => vistosRef.current.add(s.protocolo));
    if (novas.length > 0) som.tocar();
  }, [solicitacoes, som, config.id]);

  // Drawer de designação
  const [designando, setDesignando] = useState<Solicitacao | null>(null);
  const [reatribuindo, setReatribuindo] = useState<Solicitacao | null>(null);

  // Modal de descarte de criança perdida (fluxo genérico da acessibilidade)
  const [descartando, setDescartando] = useState<Solicitacao | null>(null);
  // Rejeição genérica (acessibilidade/transporte) — motivo obrigatório
  const [rejeitando, setRejeitando] = useState<Solicitacao | null>(null);

  // Fluxo específico da Central de Emergências
  const [removendoCrianca, setRemovendoCrianca] = useState<Solicitacao | null>(null);
  const [encerrandoEmergencia, setEncerrandoEmergencia] = useState<Solicitacao | null>(null);
  const [enviandoWhatsapp, setEnviandoWhatsapp] = useState<Solicitacao | null>(null);

  const ehEmergencia = config.id === "emergencia";

  // Indicadores (escopo da central)
  const ativas = solicitacoes.filter(
    (s) => !["concluido", "cancelada", "encaminhada"].includes(s.status),
  );
  const emergenciasAbertas = ativas.filter((s) => s.tipo === "emergencia");
  const criancasAguardando = ativas.filter(
    (s) => s.tipo === "crianca_perdida" && !s.historico.some((h) => h.por),
  );
  const criancasConfirmar = solicitacoes.filter(
    (s) => s.tipo === "crianca_perdida" && s.aguardandoConfirmacao,
  );



  const mostrarEmergencias = tiposSet.has("emergencia");
  const mostrarCriancas = tiposSet.has("crianca_perdida");

  return (
    <div className="min-h-dvh bg-secondary/30 text-foreground">
      <a href="#conteudo" className="skip-link">Pular para o conteúdo</a>
      {/* Topbar */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Radio size={20} className="text-primary" aria-hidden="true" />
            <h1 className="font-display text-base font-semibold">
              {config.titulo}
            </h1>
            <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
              SBPC · UFF
            </span>
          </div>
          <RelogioAoVivo />

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {mostrarEmergencias ? (
              <Pulse
                label={`${emergenciasAbertas.length} emerg.`}
                tone="destructive"
                ativo={emergenciasAbertas.length > 0}
              />
            ) : null}
            {mostrarCriancas ? (
              <Pulse
                label={`${criancasAguardando.length} a validar`}
                tone="warning"
                ativo={criancasAguardando.length > 0}
              />
            ) : null}
            

            {auth.roles.includes("admin") || auth.roles.includes("super") ? (
              <Link
                to={config.outraCentralRoute}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary"
                title={`Ir para a ${config.outraCentralLabel}`}
              >
                <ArrowLeftRight size={14} aria-hidden="true" />
                {config.outraCentralLabel}
              </Link>
            ) : null}
            <Link
              to={
                config.id === "acessibilidade"
                  ? auth.roles.includes("coordenador_acessibilidade") ||
                    auth.roles.includes("coordenador") ||
                    auth.roles.includes("super_central")
                    ? "/manuais/central-acessibilidade-coordenador"
                    : "/manuais/central-acessibilidade-operador"
                  : auth.roles.includes("coordenador_emergencia") ||
                      auth.roles.includes("coordenador") ||
                      auth.roles.includes("super_central")
                    ? "/manuais/central-emergencia-coordenador"
                    : "/manuais/central-emergencia-operador"
              }
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary"
              title="Abrir manual desta central"
            >
              <BookOpen size={14} aria-hidden="true" /> Manual
            </Link>
            {config.id === "emergencia" ? (
              <Link
                to="/contatos-whatsapp-emergencia"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary"
                title="Gerenciar contatos WhatsApp da Central de Emergências"
              >
                <MessageCircle size={14} aria-hidden="true" /> Contatos WhatsApp
              </Link>
            ) : null}

            <button
              type="button"
              onClick={som.toggle}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary"
              aria-pressed={!som.muted}
              title={som.muted ? "Som mudo" : "Som ativo"}
            >
              {som.muted ? (
                <VolumeX size={16} aria-hidden="true" />
              ) : (
                <Volume2 size={16} aria-hidden="true" />
              )}
              {som.muted ? "Mudo" : "Som"}
            </button>
            <PushEquipeToggle compact />
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {auth.username}{" "}
              <span className="opacity-60">
                · {auth.roles.map((r) => ROLE_LABEL[r] ?? r).join(", ")}
              </span>
            </span>
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary"
              title="Sair"
            >
              <LogOut size={14} aria-hidden="true" /> Sair
            </button>
          </div>
        </div>
      </header>


      <main id="conteudo" className="mx-auto max-w-[1600px] px-4 py-4">
        {ehEmergencia ? null : (
          <Destaques
            emergencias={mostrarEmergencias ? emergenciasAbertas : []}
            criancas={mostrarCriancas ? criancasAguardando : []}
            
            mostrarEmergencias={mostrarEmergencias}
            mostrarCriancas={mostrarCriancas}
            onDesignar={(s) => setDesignando(s)}
            onValidar={async (s) => {
              try {
                await validarCriancaPerdida({ data: { protocolo: s.protocolo } });
              } catch (e: any) {
                alert(String(e?.message ?? e));
              }
            }}
            onDescartar={(s) => setDescartando(s)}
          />
        )}

        {criancasConfirmar.length > 0 ? (
          <ConfirmarPorTelefone solicitacoes={criancasConfirmar} />
        ) : null}

        {ehEmergencia ? (
          <EmergenciaOperador
            solicitacoes={solicitacoes}
            onValidarCrianca={async (s) => {
              try {
                await validarCriancaPerdida({ data: { protocolo: s.protocolo } });
              } catch (e: any) {
                alert(String(e?.message ?? e));
              }
            }}
            onRemoverCrianca={(s) => setRemovendoCrianca(s)}
            onEnviarWhatsapp={(s) => setEnviandoWhatsapp(s)}
            onEncerrarEmergencia={(s) => setEncerrandoEmergencia(s)}
            agora={agora}
          />
        ) : (
          <>
            {/* Kanban */}
            <section className="mt-5 grid gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))]">
              {COLUNAS.map((col) => (
                <KanbanColuna
                  key={col.id}
                  col={col}
                  solicitacoes={solicitacoes.filter((s) =>
                    col.statuses.includes(s.status),
                  )}
                  atendentes={atendentes}
                  onDesignar={(s) => setDesignando(s)}
                  onRejeitar={(s) => setRejeitando(s)}
                  onLocalizar={async (s) => {
                    if (!confirm(`Marcar a criança do protocolo ${s.protocolo} como localizada?`)) return;
                    try {
                      await marcarCriancaLocalizada({ data: { protocolo: s.protocolo } });
                      void solicitacoesRefresh();
                    } catch (e: any) {
                      alert(String(e?.message ?? e));
                    }
                  }}
                  onReatribuir={(s) => setReatribuindo(s)}
                  agora={agora}
                  alertaDesignadoMin={alertaDesignadoMin}
                  alertaAtendimentoMin={alertaAtendimentoMin}
                  alertaTriagemMin={alertaTriagemMin}
                />

              ))}
            </section>


            {/* Avisos para atendentes (escopados a esta central) */}
            <div className="mt-5">
              <CentralAvisosPanel central={config.id} />
            </div>

            {/* A Central de Emergências não coordena atendentes: painéis só na de acessibilidade */}
            {config.id === "acessibilidade" ? (
              <>
                {/* Resumo de atendentes ativos por categoria desta central */}
                <ResumoAtivosPorCategoria
                  atendentes={atendentes}
                  solicitacoes={solicitacoes}
                  central={config.id}
                  onAtualizar={recarregar}
                  onStatusLocal={aplicarStatusLocal}
                />

                {/* Painel de atendentes desta central */}
                <PainelAtendentes
                  atendentes={atendentes}
                  papeisVisiveis={["monitor_acessibilidade", "monitor", "monitor_libras", "monitor_cuidador", "motorista"]}
                  carregando={carregando}
                  onAtualizar={recarregar}
                  onStatusLocal={aplicarStatusLocal}
                  central={config.id}
                />

              </>
            ) : null}


          </>
        )}
      </main>

      {designando ? (
        <DrawerDesignar
          solicitacao={designando}
          atendentes={atendentes}
          onClose={() => setDesignando(null)}
          onDesignado={() => {
            setDesignando(null);
            void solicitacoesRefresh();
          }}
        />
      ) : null}

      {reatribuindo ? (
        <ModalReatribuir
          solicitacao={reatribuindo}
          atendentes={atendentes}
          central={config.id}
          onClose={() => setReatribuindo(null)}
          onFeito={() => {
            setReatribuindo(null);
            void solicitacoesRefresh();
          }}
        />
      ) : null}

      {descartando ? (
        <ModalDescartar
          solicitacao={descartando}
          onClose={() => setDescartando(null)}
          onDescartado={() => setDescartando(null)}
        />
      ) : null}

      {removendoCrianca ? (
        <ModalRemoverCriancaPerdida
          solicitacao={removendoCrianca}
          onClose={() => setRemovendoCrianca(null)}
          onFeito={() => {
            setRemovendoCrianca(null);
            void solicitacoesRefresh();
          }}
        />
      ) : null}

      {encerrandoEmergencia ? (
        <ModalEncerrarEmergencia
          solicitacao={encerrandoEmergencia}
          onClose={() => setEncerrandoEmergencia(null)}
          onFeito={() => {
            setEncerrandoEmergencia(null);
            void solicitacoesRefresh();
          }}
        />
      ) : null}

      {rejeitando ? (
        <ModalRejeitarSolicitacao
          solicitacao={rejeitando}
          onClose={() => setRejeitando(null)}
          onFeito={() => {
            setRejeitando(null);
            void solicitacoesRefresh();
          }}
        />
      ) : null}

      {enviandoWhatsapp ? (
        <EnviarWhatsappDialog
          solicitacao={enviandoWhatsapp}
          onClose={() => setEnviandoWhatsapp(null)}
        />
      ) : null}
    </div>
  );
}

function OutrasCentraisLeitura({
  solicitacoes,
  outraLabel,
  outraRoute,
}: {
  solicitacoes: Solicitacao[];
  outraLabel: string;
  outraRoute: "/central-acessibilidade" | "/central-emergencia";
}) {
  return (
    <section
      aria-label={`Chamados da ${outraLabel}`}
      className="mt-5 rounded-2xl border border-dashed border-border bg-card p-3"
    >
      <div className="mb-2 flex items-center gap-2">
        <ArrowLeftRight size={14} aria-hidden="true" className="text-muted-foreground" />
        <h2 className="text-sm font-semibold">
          Chamados da {outraLabel}{" "}
          <span className="font-normal text-muted-foreground">
            · somente leitura ({solicitacoes.length})
          </span>
        </h2>
        <Link
          to={outraRoute}
          className="ml-auto text-xs font-medium text-primary hover:underline"
        >
          Abrir {outraLabel} →
        </Link>
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {solicitacoes.slice(0, 12).map((s) => {
          const tipo = TIPO_META[s.tipo];
          const status = statusMeta(s.status);
          const origem =
            (s.origemLocalId &&
              LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
            s.origemDescricao ||
            "—";
          return (
            <li
              key={s.protocolo}
              className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-2 py-1.5 text-xs"
            >
              <tipo.Icon size={12} aria-hidden="true" />
              <Link
                to="/solicitacao/$protocolo"
                params={{ protocolo: s.protocolo }}
                className="font-mono font-semibold hover:underline"
              >
                #{s.protocolo}
              </Link>
              <span className="truncate">{origem}</span>
              <span className="ml-auto text-[10px] text-muted-foreground">
                {status.label}
              </span>
            </li>
          );
        })}
      </ul>
      {solicitacoes.length > 12 ? (
        <p className="mt-2 text-[10px] text-muted-foreground">
          + {solicitacoes.length - 12} outros chamados ativos.
        </p>
      ) : null}
    </section>
  );
}


// --- Subcomponentes ---------------------------------------------------------

function Pulse({
  label,
  tone,
  ativo,
}: {
  label: string;
  tone: "destructive" | "warning";
  ativo: boolean;
}) {
  const base =
    tone === "destructive"
      ? ativo
        ? "border-destructive/60 bg-destructive/15 text-destructive"
        : "border-border bg-secondary text-muted-foreground"
      : ativo
        ? "border-warning/60 bg-warning/15 text-foreground"
        : "border-border bg-secondary text-muted-foreground";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${base} ${
        ativo ? "animate-pulse" : ""
      }`}
    >
      {tone === "destructive" ? (
        <HeartPulse size={14} aria-hidden="true" />
      ) : (
        <AlertTriangle size={14} aria-hidden="true" />
      )}
      {label}
    </span>
  );
}

function BannerHabilitarSom({ onClick }: { onClick: () => void }) {
  const [shown, setShown] = useState(true);
  if (!shown) return null;
  return (
    <div className="bg-warning/15 px-4 py-2 text-center text-xs">
      <button
        type="button"
        onClick={() => {
          onClick();
          setShown(false);
        }}
        className="font-semibold underline"
      >
        Clique aqui para habilitar alertas sonoros nesta sessão.
      </button>
    </div>
  );
}

function Destaques({
  emergencias,
  criancas,
  mostrarEmergencias,
  mostrarCriancas,
  onDesignar,
  onValidar,
  onDescartar,
}: {
  emergencias: Solicitacao[];
  criancas: Solicitacao[];
  mostrarEmergencias: boolean;
  mostrarCriancas: boolean;
  onDesignar: (s: Solicitacao) => void;
  onValidar: (s: Solicitacao) => void;
  onDescartar: (s: Solicitacao) => void;
}) {
  const blocosVisiveis = [mostrarEmergencias, mostrarCriancas].filter(Boolean).length;
  if (emergencias.length === 0 && criancas.length === 0) {
    return null;
  }
  const cls =
    blocosVisiveis <= 1
      ? "grid gap-3"
      : "grid gap-3 md:grid-cols-2";
  return (
    <section aria-label="Destaques críticos" className={cls}>
      {mostrarEmergencias ? (
        <BlocoDestaque
          titulo="Emergências em aberto"
          Icon={HeartPulse}
          tone="destructive"
          itens={emergencias.map((s) => (
            <ItemDestaque
              key={s.protocolo}
              s={s}
              acao={
                <BotaoMini onClick={() => onDesignar(s)}>Designar</BotaoMini>
              }
            />
          ))}
          vazio="Sem emergências em aberto."
        />
      ) : null}
      {mostrarCriancas ? (
        <BlocoDestaque
          titulo="Crianças perdidas — aguardando validação"
          Icon={Baby}
          tone="warning"
          itens={criancas.map((s) => (
            <ItemDestaque
              key={s.protocolo}
              s={s}
              acao={
                <span className="flex gap-1">
                  <BotaoMini variant="ok" onClick={() => onValidar(s)}>
                    Validar
                  </BotaoMini>
                  <BotaoMini variant="ko" onClick={() => onDescartar(s)}>
                    Descartar
                  </BotaoMini>
                </span>
              }
            />
          ))}
          vazio="Nenhuma criança perdida aguardando."
        />
      ) : null}
    </section>
  );
}


function BlocoDestaque({
  titulo,
  Icon,
  tone,
  itens,
  vazio,
}: {
  titulo: string;
  Icon: typeof HeartPulse;
  tone: "destructive" | "warning";
  itens: React.ReactNode[];
  vazio: string;
}) {
  const cls =
    tone === "destructive"
      ? "border-destructive/50 bg-destructive/5"
      : "border-warning/50 bg-warning/5";
  return (
    <div className={`rounded-2xl border-2 ${cls} p-3`}>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
        <Icon size={16} aria-hidden="true" /> {titulo}
      </p>
      {itens.length === 0 ? (
        <p className="text-xs text-muted-foreground">{vazio}</p>
      ) : (
        <ul className="grid gap-1.5">{itens}</ul>
      )}
    </div>
  );
}

function ItemDestaque({
  s,
  acao,
}: {
  s: Solicitacao;
  acao: React.ReactNode;
}) {
  const meta = TIPO_META[s.tipo];
  const origem =
    (s.origemLocalId && LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
    s.origemDescricao ||
    "—";
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-2 py-1.5 text-xs">
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${meta.cls}`}
      >
        <meta.Icon size={13} aria-hidden="true" />
        {meta.label}
      </span>
      <Link
        to="/solicitacao/$protocolo"
        params={{ protocolo: s.protocolo }}
        className="inline-flex min-h-8 items-center gap-1 rounded-md border border-primary px-2 text-[11px] font-semibold text-primary hover:bg-secondary"
      >
        <span className="font-mono">{s.protocolo}</span> — ver chamado
      </Link>

      <span className="truncate">{origem}</span>
      <span className="ml-auto">{acao}</span>
    </li>
  );
}

function BotaoMini({
  children,
  onClick,
  variant = "primary",
}: {
  children: React.ReactNode;
  onClick: () => void;
  variant?: "primary" | "ok" | "ko" | "warn";
}) {
  const cls =
    variant === "ok"
      ? "bg-success/15 text-foreground border-success/60 hover:bg-success/25"
      : variant === "ko"
        ? "bg-destructive/10 text-foreground border-destructive/50 hover:bg-destructive/20"
        : variant === "warn"
          ? "bg-warning/15 text-foreground border-warning/60 hover:bg-warning/25"
          : "bg-primary text-primary-foreground border-primary hover:opacity-90";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-7 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${cls}`}
    >
      {children}
    </button>
  );
}

const STATUS_DESIGNADO_SET: StatusSolicitacao[] = [
  "designado",
  "ciencia_confirmada",
  "equipe_acionada",
];
const STATUS_ANDAMENTO_SET: StatusSolicitacao[] = [
  "a_caminho",
  "iniciado",
  "embarcado",
];

function tempoDesdeStatus(s: Solicitacao, alvos: StatusSolicitacao[]): number | null {
  // Última transição para qualquer status do conjunto: assim reatribuições
  // (que reinjetam "designado") ou rejeições (que reinjetam "aguardando")
  // zeram a contagem do tempo na etapa.
  for (let i = s.historico.length - 1; i >= 0; i--) {
    const h = s.historico[i];
    if ((alvos as string[]).includes(h.status)) return h.em;
  }
  return null;
}

// Detecta rejeição pendente por monitor: existe entrada "rejeitado_monitor"
// no histórico posterior à última "designado" (ou não há "designado" desde então).
function rejeicaoPendente(s: Solicitacao): { motivo?: string } | null {
  const hist = s.historico as Array<{ status: string; motivo?: string; em: number }>;
  for (let i = hist.length - 1; i >= 0; i--) {
    const h = hist[i];
    if (h.status === "designado") return null;
    if (h.status === "rejeitado_monitor") return { motivo: h.motivo };
  }
  return null;
}

function KanbanColuna({
  col,
  solicitacoes,
  atendentes,
  onDesignar,
  onRejeitar,
  onLocalizar,
  onReatribuir,
  agora,
  alertaDesignadoMin,
  alertaAtendimentoMin,
  alertaTriagemMin,
}: {
  col: { id: ColunaId; titulo: string; statuses: StatusSolicitacao[] };
  solicitacoes: Solicitacao[];
  atendentes: Atendente[];
  onDesignar: (s: Solicitacao) => void;
  onRejeitar: (s: Solicitacao) => void;
  onLocalizar: (s: Solicitacao) => void;
  onReatribuir: (s: Solicitacao) => void;
  agora: number;
  alertaDesignadoMin: number;
  alertaAtendimentoMin: number;
  alertaTriagemMin: number;
}) {
  const [verTodas, setVerTodas] = useState(false);
  const limitadas =
    col.id === "concluidas" && !verTodas ? solicitacoes.slice(0, 12) : solicitacoes;

  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-sm font-semibold">{col.titulo}</h2>
        <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
          {solicitacoes.length}
        </span>
      </div>
      {limitadas.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
          Vazio
        </p>
      ) : (
        <ul className="grid min-w-0 gap-2">
          {limitadas.map((s) => (
            <CardKanban
              key={s.protocolo}
              s={s}
              atendentes={atendentes}
              agora={agora}
              onDesignar={onDesignar}
              onRejeitar={onRejeitar}
              onLocalizar={onLocalizar}
              onReatribuir={onReatribuir}
              podeDesignar={col.id === "novas"}
              colunaId={col.id}
              alertaDesignadoMin={alertaDesignadoMin}
              alertaAtendimentoMin={alertaAtendimentoMin}
              alertaTriagemMin={alertaTriagemMin}
            />
          ))}
        </ul>
      )}
      {col.id === "concluidas" && solicitacoes.length > 12 ? (
        <button
          type="button"
          onClick={() => setVerTodas((v) => !v)}
          className="mt-2 w-full rounded-md border border-border bg-card px-2 py-1.5 text-xs font-medium hover:bg-secondary"
        >
          {verTodas
            ? "Mostrar apenas os 12 mais recentes"
            : `Ver todos os ${solicitacoes.length} encerrados`}
        </button>
      ) : null}
    </div>

  );
}

function CardKanban({
  s,
  atendentes,
  agora,
  onDesignar,
  onRejeitar,
  onLocalizar,
  onReatribuir,
  podeDesignar,
  colunaId,
  alertaDesignadoMin,
  alertaAtendimentoMin,
  alertaTriagemMin,
}: {
  s: Solicitacao;
  atendentes: Atendente[];
  agora: number;
  onDesignar: (s: Solicitacao) => void;
  onRejeitar: (s: Solicitacao) => void;
  onLocalizar: (s: Solicitacao) => void;
  onReatribuir: (s: Solicitacao) => void;
  podeDesignar: boolean;
  colunaId: ColunaId;
  alertaDesignadoMin: number;
  alertaAtendimentoMin: number;
  alertaTriagemMin: number;
}) {
  const tipo = TIPO_META[s.tipo];
  const status = statusMeta(s.status);
  const prioridade = PRIORIDADE_META[s.prioridade];
  const minutos = Math.floor((agora - s.criadaEm) / 60000);
  const origem =
    (s.origemLocalId && LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
    s.origemDescricao ||
    "—";
  const ehCritico =
    s.tipo === "emergencia" &&
    !["concluido", "cancelada"].includes(s.status);
  const ehCrianca = s.tipo === "crianca_perdida";
  const terminal = ["concluido", "cancelada", "encaminhada"].includes(s.status);

  // Alerta por tempo: destaca em vermelho se passou do limite configurado
  let alertaTempo = false;
  let minutosNoEstado: number | null = null;
  if (colunaId === "novas") {
    const t = tempoDesdeStatus(s, ["aguardando", "aguardando_coordenacao"]) ?? s.criadaEm;
    minutosNoEstado = Math.floor((agora - t) / 60000);
    alertaTempo = minutosNoEstado >= alertaTriagemMin;
  } else if (colunaId === "designadas") {
    const t = tempoDesdeStatus(s, STATUS_DESIGNADO_SET);
    if (t != null) {
      minutosNoEstado = Math.floor((agora - t) / 60000);
      alertaTempo = minutosNoEstado >= alertaDesignadoMin;
    }
  } else if (colunaId === "andamento") {
    const t = tempoDesdeStatus(s, STATUS_ANDAMENTO_SET);
    if (t != null) {
      minutosNoEstado = Math.floor((agora - t) / 60000);
      alertaTempo = minutosNoEstado >= alertaAtendimentoMin;
    }
  }

  const rejeicao = colunaId === "novas" ? rejeicaoPendente(s) : null;
  const alertaRejeicao = rejeicao !== null && !alertaTempo;

  const podeReatribuir =
    !terminal &&
    (colunaId === "designadas" || colunaId === "andamento");

  return (
    <li
      className={`min-w-0 overflow-hidden rounded-xl border p-2.5 text-xs [overflow-wrap:anywhere] ${
        alertaTempo
          ? "border-destructive bg-destructive/10 ring-1 ring-destructive/50"
          : alertaRejeicao
            ? "border-yellow-400 bg-yellow-200/60 ring-1 ring-yellow-400/60 dark:bg-yellow-300/20 dark:border-yellow-300"
            : ehCritico
              ? "border-destructive/60 bg-destructive/5"
              : "border-border bg-secondary/40"
      }`}
    >
      <div
        className={`flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[13px] font-bold leading-tight ${tipo.cls}`}
      >
        <tipo.Icon size={16} aria-hidden="true" className="shrink-0" />
        <span className="truncate">{tipo.label}</span>
      </div>
      <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] ${prioridade.cls}`}
        >
          <PrioridadeIcon nivel={s.prioridade} size={11} />
          {prioridade.label}
        </span>
        {(() => {
          if (
            colunaId !== "designadas" &&
            colunaId !== "andamento" &&
            colunaId !== "concluidas"
          )
            return null;
          const at = s.atendenteUserId
            ? atendentes.find((a) => a.user_id === s.atendenteUserId)
            : null;
          const label = at?.username ?? at?.nome ?? s.monitor?.nome ?? null;
          if (!label) return null;
          return (
            <span
              className="inline-flex max-w-[10rem] items-center gap-1 truncate rounded-full border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-foreground"
              title={label}
            >
              <User size={11} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </span>
          );
        })()}
        {rejeicao ? (
          <span
            className="inline-flex max-w-[14rem] items-center gap-1 truncate rounded-full border border-yellow-500 bg-yellow-300/70 px-1.5 py-0.5 text-[10px] font-semibold text-foreground dark:bg-yellow-300/30 dark:border-yellow-300"
            title={rejeicao.motivo ? `Motivo: ${rejeicao.motivo}` : "Rejeitado por monitor"}
          >
            <span className="truncate">Rejeitado por monitor</span>
          </span>
        ) : null}
      </div>

      <p className="mt-1.5 truncate font-medium text-foreground">{origem}</p>
      {s.nomeUsuario || s.contato ? (
        <p className="mt-0.5 text-[10px] text-muted-foreground">
          {s.nomeUsuario ? <>Responsável: <span className="text-foreground">{s.nomeUsuario}</span></> : null}
          {s.nomeUsuario && s.contato ? " · " : null}
          {s.contato ? <span className="text-foreground">{s.contato}</span> : null}
        </p>
      ) : null}
      {s.observacoes ? (
        <p className="mt-1 line-clamp-2 text-[10px] text-muted-foreground">
          {s.observacoes}
        </p>
      ) : null}
      {s.necessidades && s.necessidades.length > 0 ? (
        <ul className="mt-1 space-y-0.5 text-[10px] text-foreground/90">
          {s.necessidades.map((n, i) => (
            <li key={i}>• {n}</li>
          ))}
        </ul>
      ) : null}
      {s.tipo === "transporte" && (s.numeroPessoas != null || s.veiculo || s.responsavel) ? (
        <p className="mt-1 text-[10px] text-muted-foreground">
          {s.numeroPessoas != null ? <>Pessoas: <span className="text-foreground">{s.numeroPessoas}</span></> : null}
          {s.veiculo ? <> · Veículo: <span className="text-foreground">{s.veiculo}</span></> : null}
          {s.responsavel ? <> · Resp.: <span className="text-foreground">{s.responsavel}</span></> : null}
        </p>
      ) : null}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <span className={`text-[10px] ${alertaTempo ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
          <span
            aria-hidden="true"
            className={`mr-1 inline-block size-1.5 rounded-full ${status.dot}`}
          />
          {status.label}
          {colunaId === "concluidas" ? (
            (() => {
              const fim = s.historico.at(-1)?.em ?? s.criadaEm;
              const dur = Math.max(0, Math.floor((fim - s.criadaEm) / 60000));
              return (
                <>
                  {" · "}
                  <span title="data e hora do pedido">
                    {new Date(s.criadaEm).toLocaleString("pt-BR", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  {" · "}
                  <span title="tempo total de atendimento até a conclusão">
                    atendimento {dur}min
                  </span>
                </>
              );
            })()
          ) : (
            <>
              {" · "}
              <span title="tempo total desde a criação">total {minutos}min</span>
              {minutosNoEstado != null ? (
                <> · <span title="tempo na etapa atual">nesta etapa {minutosNoEstado}min</span></>
              ) : null}
            </>
          )}
        </span>
        <div className="flex items-center gap-1.5">
          {podeReatribuir ? (
            <BotaoMini variant="warn" onClick={() => onReatribuir(s)}>
              Reatribuir
            </BotaoMini>
          ) : null}
          {ehCrianca && !terminal ? (
            <BotaoMini variant="ok" onClick={() => onLocalizar(s)}>
              Criança localizada
            </BotaoMini>
          ) : podeDesignar && !ehCrianca ? (
            <>
              <BotaoMini onClick={() => onDesignar(s)}>Designar</BotaoMini>
              <BotaoMini variant="ko" onClick={() => onRejeitar(s)}>
                Rejeitar
              </BotaoMini>
            </>
          ) : null}
        </div>
      </div>
      <Link
        to="/solicitacao/$protocolo"
        params={{ protocolo: s.protocolo }}
        className="mt-2 flex min-h-9 w-full items-center justify-center gap-1 rounded-lg border border-primary bg-card px-2 py-1.5 text-[12px] font-semibold text-primary hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="font-mono">{s.protocolo}</span> — ver chamado
      </Link>
    </li>

  );
}

function PainelAtendentes({
  atendentes,
  papeisVisiveis,
  carregando,
  onAtualizar,
  onStatusLocal,
  central,
}: {
  atendentes: Atendente[];
  papeisVisiveis: string[];
  carregando: boolean;
  onAtualizar: () => void;
  onStatusLocal?: (atendente: Atendente) => void;
  central: CentralId;
}) {
  const todos = atendentes.filter((a) =>
    a.roles.some((r) => papeisVisiveis.includes(r)),
  );
  const pendentes = [...todos]
    .filter((a) => a.cadastro_pendente)
    .sort((a, b) =>
      (a.nome ?? a.username ?? "").localeCompare(b.nome ?? b.username ?? ""),
    );
  const equipe = ordenarPorStatus(todos.filter((a) => !a.cadastro_pendente));
  const emServico = equipe.filter((a) => a.status !== "fora_de_servico").length;

  const categorias = CATEGORIAS.filter((c) => c.central === central);
  const boxes = categorias.map((cat) => ({
    id: cat.id,
    label: cat.label,
    membros: equipe.filter((a) => a.roles.some((r) => cat.roles.includes(r))),
    motoristas: cat.roles.includes("motorista"),
  }));
  const semCategoria = equipe.filter(
    (a) => !categorias.some((c) => a.roles.some((r) => c.roles.includes(r))),
  );
  if (semCategoria.length > 0) {
    boxes.push({
      id: "outros",
      label: "Outros",
      membros: semCategoria,
      motoristas: false,
    });
  }

  const tipoDoAtendente = (a: Atendente) => {
    const cat = CATEGORIAS.find((c) => a.roles.some((r) => c.roles.includes(r)));
    if (!cat) return "Atendente";
    return cat.id === "motoristas"
      ? "Motorista"
      : cat.id === "libras"
        ? "Monitor de Libras"
        : cat.id === "cuidadores"
          ? "Monitor cuidador"
          : "Monitor";
  };

  return (
    <section className="mt-5 rounded-2xl border border-border bg-card p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Users size={16} aria-hidden="true" />
        <h2 className="text-sm font-semibold">Atendentes</h2>
        <span className="text-[11px] text-muted-foreground">
          {equipe.length} no total · {emServico} em serviço
          {pendentes.length > 0
            ? ` · ${pendentes.length} com cadastro pendente`
            : ""}
        </span>
        <button
          type="button"
          onClick={onAtualizar}
          className="ml-auto rounded-md border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium hover:bg-secondary/80"
        >
          {carregando ? "Atualizando..." : "Atualizar"}
        </button>
      </div>
      {equipe.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
          Nenhum atendente cadastrado para esta central.
        </p>
      ) : (
        <div className="grid gap-2 min-[960px]:grid-cols-2 min-[1920px]:grid-cols-4">
          {boxes.map((box) => {
            const ativos = box.membros.filter(
              (a) => a.status !== "fora_de_servico",
            ).length;
            return (
              <div
                key={box.id}
                className="min-w-0 rounded-lg border border-border bg-secondary/30 p-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-semibold">{box.label}</h3>
                  <span className="text-[10px] text-muted-foreground">
                    {ativos} em serviço de {box.membros.length}
                  </span>
                </div>
                <ListaMembros
                  membros={box.membros}
                  central={central}
                  onAtualizar={onAtualizar}
                  onStatusLocal={onStatusLocal}
                  mostrarVeiculo={box.motoristas}
                />

              </div>
            );
          })}
        </div>
      )}
      {pendentes.length > 0 && (
        <div className="mt-3 rounded-lg border border-dashed border-border bg-secondary/20 p-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs font-semibold">Cadastro pendente</h3>
            <span className="text-[10px] text-muted-foreground">
              {pendentes.length} ainda não acessaram o sistema
            </span>
          </div>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {pendentes.map((a) => (
              <li
                key={a.user_id}
                className="rounded-md border border-border bg-card px-2 py-1 text-[11px]"
              >
                <span className="font-medium">
                  {a.nome ?? a.username ?? "Sem nome"}
                </span>
                <span className="text-muted-foreground">
                  {" "}
                  — {tipoDoAtendente(a)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}


const ORDEM_STATUS: Record<string, number> = {
  em_atendimento: 0,
  disponivel: 1,
};

function ordenarPorStatus(lista: Atendente[]): Atendente[] {
  return [...lista].sort((a, b) => {
    const oa = ORDEM_STATUS[a.status] ?? 2;
    const ob = ORDEM_STATUS[b.status] ?? 2;
    if (oa !== ob) return oa - ob;
    return (a.nome ?? a.username ?? "").localeCompare(
      b.nome ?? b.username ?? "",
      "pt-BR",
    );
  });
}

const PAPEL_TIPO_CURTO: Record<string, string> = {
  monitor_acessibilidade: "Monitor",
  monitor: "Monitor",
  monitor_libras: "Libras",
  monitor_cuidador: "Cuidador",
  motorista: "Motorista",
  equipe_medica: "Equipe médica",
};

const VEICULO_LABEL: Record<string, string> = {
  cadeira_rodas: "cadeira de rodas",
  mobilidade_reduzida: "mobilidade reduzida",
};

function tiposDoAtendente(a: Atendente): string[] {
  const tipos: string[] = [];
  for (const r of a.roles) {
    const t = PAPEL_TIPO_CURTO[r];
    if (!t || tipos.includes(t)) continue;
    if (t === "Motorista" && a.veiculo_tipo) {
      tipos.push(`Motorista · ${VEICULO_LABEL[a.veiculo_tipo] ?? a.veiculo_tipo}`);
    } else {
      tipos.push(t);
    }
  }
  return tipos;
}




function labelStatusAtendente(status: string): string {
  switch (status) {
    case "disponivel":
      return "Em serviço";
    case "em_atendimento":
      return "Em atendimento";
    case "fora_de_servico":
      return "Fora de serviço";
    // legados (caso ainda apareçam até a migration ser aplicada)
    case "pausado":
      return "Fora de serviço";
    case "indisponivel":
      return "Fora de serviço";
    default:
      return status;
  }
}

function ListaMembros({
  membros,
  central,
  onAtualizar,
  onStatusLocal,
  mostrarTipo,
  mostrarVeiculo,
}: {
  membros: Atendente[];
  central?: CentralId;
  onAtualizar?: () => void;
  onStatusLocal?: (atendente: Atendente) => void;
  mostrarTipo?: boolean;
  mostrarVeiculo?: boolean;
}) {

  const fnAlterarStatus = useServerFn(alterarStatusAtendente);
  const [salvando, setSalvando] = useState<string | null>(null);

  const alternar = async (m: Atendente) => {
    if (!central) return;
    const novo =
      m.status === "fora_de_servico" ? "disponivel" : "fora_de_servico";
    if (novo === "fora_de_servico" && m.status === "em_atendimento") {
      const ok = window.confirm(
        `${m.nome ?? m.username ?? "Atendente"} está em atendimento. Colocar fora de serviço mesmo assim? Os chamados abertos continuam atribuídos — reatribua se necessário.`,
      );
      if (!ok) return;
    }
    setSalvando(m.user_id);
    try {
      const resultado = await fnAlterarStatus({
        data: { atendenteUserId: m.user_id, status: novo, central },
      });
      // Reflete na hora, sem depender do recarregamento da lista.
      const atualizado = (resultado as any)?.atendente
        ? ({ ...m, ...(resultado as any).atendente } as Atendente)
        : ({ ...m, status: novo, cadastro_pendente: false } as Atendente);
      onStatusLocal?.(atualizado);
      toast.success(
        novo === "fora_de_servico"
          ? "Atendente colocado fora de serviço"
          : "Atendente colocado em serviço",
      );
      onAtualizar?.();
    } catch (e: any) {
      toast.error(
        e?.message ?? e?.cause?.message ?? "Não foi possível alterar o status",
      );
    } finally {
      setSalvando(null);
    }
  };


  if (membros.length === 0) {
    return (
      <p className="mt-1 text-[10px] text-muted-foreground">—</p>
    );
  }
  return (
    <ul className="mt-1 grid gap-0.5 text-[11px]">
      {membros.map((m) => (
        <li key={m.user_id} className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`size-1.5 shrink-0 rounded-full ${
              m.status === "disponivel"
                ? "bg-success"
                : m.status === "em_atendimento"
                  ? "bg-primary"
                  : "bg-muted-foreground"
            }`}
          />
          <span className="min-w-0 truncate">{m.nome ?? m.username ?? "—"}</span>
          {mostrarTipo
            ? tiposDoAtendente(m).map((t) => (
                <span
                  key={t}
                  className="shrink-0 rounded-full border border-border bg-card px-1.5 py-0.5 text-[10px] text-muted-foreground"
                >
                  {t}
                </span>
              ))
            : mostrarVeiculo && m.veiculo_tipo ? (
                <span className="shrink-0 rounded-full border border-border bg-card px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  {VEICULO_LABEL[m.veiculo_tipo] ?? m.veiculo_tipo}
                </span>
              ) : null}

          <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
            {labelStatusAtendente(m.status)}
          </span>
          {central ? (
            <button
              type="button"
              onClick={() => alternar(m)}
              disabled={salvando === m.user_id}
              className="shrink-0 rounded-md border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-medium hover:bg-secondary/80 disabled:opacity-60"
              title="Alterar status do atendente"
            >
              {salvando === m.user_id
                ? "salvando…"
                : m.status === "fora_de_servico"
                  ? "Colocar em serviço"
                  : "Colocar fora de serviço"}
            </button>
          ) : null}

        </li>
      ))}
    </ul>
  );
}


// Resumo agregado: quantos atendentes ativos por categoria (filtradas pela central).
const CATEGORIAS: {
  id: string;
  label: string;
  roles: string[];
  tipoSolicitacao: string[];
  central: CentralId;
}[] = [
  {
    id: "monitores",
    label: "Monitores",
    roles: ["monitor_acessibilidade", "monitor"],
    tipoSolicitacao: ["acessibilidade"],
    central: "acessibilidade",
  },
  {
    id: "libras",
    label: "Monitores de Libras",
    roles: ["monitor_libras"],
    tipoSolicitacao: ["acessibilidade"],
    central: "acessibilidade",
  },
  {
    id: "cuidadores",
    label: "Monitores cuidadores",
    roles: ["monitor_cuidador"],
    tipoSolicitacao: ["acessibilidade"],
    central: "acessibilidade",
  },
  {
    id: "motoristas",
    label: "Motoristas",
    roles: ["motorista"],
    tipoSolicitacao: ["transporte"],
    central: "acessibilidade",
  },
];


function ResumoAtivosPorCategoria({
  atendentes,
  solicitacoes,
  central,
  onAtualizar,
  onStatusLocal,
}: {
  atendentes: Atendente[];
  solicitacoes: Solicitacao[];
  central: CentralId;
  onAtualizar?: () => void;
  onStatusLocal?: (atendente: Atendente) => void;
}) {
  const [expandido, setExpandido] = useState<string | null>(null);
  const statusPendentes = new Set<StatusSolicitacao>([
    "aguardando",
    "aguardando_coordenacao",
    "emergencia_registrada",
  ]);

  const categoriasDaCentral = CATEGORIAS.filter((c) => c.central === central);
  const linhas = categoriasDaCentral.map((cat) => {
    const membros = ordenarPorStatus(
      atendentes.filter((a) => a.roles.some((r) => cat.roles.includes(r))),
    );

    const disponiveis = membros.filter((a) => a.status === "disponivel");
    const emAtendimento = membros.filter((a) => a.status === "em_atendimento");
    const ativos = disponiveis.length + emAtendimento.length;
    const pendentes = solicitacoes.filter(
      (s) => cat.tipoSolicitacao.includes(s.tipo) && statusPendentes.has(s.status),
    ).length;
    const alerta = disponiveis.length === 0 && pendentes > 0;
    return { cat, membros, disponiveis, emAtendimento, ativos, pendentes, alerta };
  });

  return (
    <section className="mt-5 rounded-2xl border border-border bg-card p-3">
      <div className="mb-2 flex items-center gap-2">
        <Activity size={16} aria-hidden="true" />
        <h2 className="text-sm font-semibold">Em serviço agora</h2>
      </div>
      <ul className="grid gap-1.5">
        {linhas.map(({ cat, membros, disponiveis, emAtendimento, ativos, pendentes, alerta }) => {
          const aberto = expandido === cat.id;
          return (
            <li
              key={cat.id}
              className={`rounded-lg border ${
                alerta ? "border-warning bg-warning/10" : "border-border bg-secondary/30"
              }`}
            >
              <button
                type="button"
                onClick={() => setExpandido(aberto ? null : cat.id)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs"
              >
                <span className="font-semibold">{cat.label}</span>
                <span className="ml-auto flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/20 px-2 py-0.5">
                    <span className="size-1.5 rounded-full bg-success" />
                    {disponiveis.length} disp.
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5">
                    <span className="size-1.5 rounded-full bg-primary" />
                    {emAtendimento.length} em atend.
                  </span>
                  <span className="text-muted-foreground">
                    {ativos}/{membros.length} ativos
                  </span>
                  {alerta ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning/30 px-2 py-0.5 font-semibold">
                      <AlertTriangle size={11} /> {pendentes} pendente(s)
                    </span>
                  ) : null}
                </span>
              </button>
              {aberto ? (
                <div className="border-t border-border px-3 py-2">
                  <ListaMembros membros={membros} central={central} onAtualizar={onAtualizar} onStatusLocal={onStatusLocal} mostrarVeiculo={cat.roles.includes("motorista")} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}


function DrawerDesignar({
  solicitacao,
  atendentes,
  onClose,
  onDesignado,
}: {
  solicitacao: Solicitacao;
  atendentes: Atendente[];
  onClose: () => void;
  onDesignado: () => void;
}) {

  const [mostrarFora, setMostrarFora] = useState(false);
  const [mostrarTodosMonitores, setMostrarTodosMonitores] = useState(false);
  const perfilSugerido = perfilMonitorSugerido(solicitacao.necessidades);
  // Sugere tipo de veículo para transporte com base nas necessidades da solicitação.
  const veiculoSugerido: "cadeira_rodas" | "mobilidade_reduzida" | null =
    solicitacao.tipo === "transporte"
      ? (solicitacao.necessidades ?? []).some((n) =>
          /cadeira/i.test(n),
        )
        ? "cadeira_rodas"
        : (solicitacao.necessidades ?? []).some((n) =>
              /mobilidade/i.test(n),
            )
          ? "mobilidade_reduzida"
          : "cadeira_rodas"
      : null;
  const [veiculoFiltro, setVeiculoFiltro] = useState<
    "cadeira_rodas" | "mobilidade_reduzida"
  >(veiculoSugerido ?? "cadeira_rodas");
  // Filtra atendentes compatíveis com o tipo do chamado
  const atendentesElegiveis = useMemo(() => {
    const baseTipo = (() => {
      if (solicitacao.tipo === "emergencia") return ["equipe_medica"];
      if (solicitacao.tipo === "transporte") return ["motorista"];
      if (!mostrarTodosMonitores) return papeisDoPerfilMonitor(perfilSugerido);
      return ["monitor_acessibilidade", "monitor", "monitor_libras", "monitor_cuidador"];
    })();
    return atendentes.filter((a) => {
      const compativel = a.roles.some((r) => baseTipo.includes(r));
      if (!compativel) return false;
      if (!mostrarFora && a.status === "fora_de_servico") return false;
      // Motoristas ainda sem veículo definido continuam elegíveis.
      if (
        solicitacao.tipo === "transporte" &&
        a.veiculo_tipo != null &&
        a.veiculo_tipo !== veiculoFiltro
      )
        return false;
      return true;
    });
  }, [
    atendentes,
    solicitacao.tipo,
    mostrarFora,
    veiculoFiltro,
    mostrarTodosMonitores,
    perfilSugerido,
  ]);
  const [atendenteId, setAtendenteId] = useState<string>(
    atendentesElegiveis[0]?.user_id ?? "",
  );
  useEffect(() => {
    if (!atendentesElegiveis.find((a) => a.user_id === atendenteId)) {
      setAtendenteId(atendentesElegiveis[0]?.user_id ?? "");
    }
  }, [atendentesElegiveis, atendenteId]);

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const submit = async () => {
    if (!atendenteId) {
      setErro("Selecione um atendente.");
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await designarSolicitacao({
        data: {
          protocolo: solicitacao.protocolo,
          atendenteUserId: atendenteId,
        },
      });
      onDesignado();
    } catch (e: any) {
      setErro(String(e?.message ?? e));
    } finally {
      setSalvando(false);
    }
  };

  const tipo = TIPO_META[solicitacao.tipo];
  const origem =
    (solicitacao.origemLocalId &&
      LOCAIS.find((l) => l.id === solicitacao.origemLocalId)?.nome) ||
    solicitacao.origemDescricao ||
    "—";

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="flex-1 bg-foreground/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="flex w-full max-w-md flex-col bg-card shadow-xl">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <ShieldCheck size={18} aria-hidden="true" />
          <h2 className="text-sm font-semibold">Designar atendimento</h2>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-md p-1 hover:bg-secondary"
            aria-label="Fechar"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-4 text-sm">
          <div className="rounded-lg border border-border bg-secondary/40 p-3">
            <p className="flex items-center gap-2 text-xs font-semibold">
              <tipo.Icon size={14} aria-hidden="true" />
              {tipo.label} · #{solicitacao.protocolo}
            </p>
            <p className="mt-1 text-xs">{origem}</p>
            {solicitacao.observacoes ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {solicitacao.observacoes}
              </p>
            ) : null}
            {solicitacao.necessidades && solicitacao.necessidades.length > 0 ? (
              <ul className="mt-1 space-y-0.5 text-xs text-foreground/90">
                {solicitacao.necessidades.map((n, i) => (
                  <li key={i}>• {n}</li>
                ))}
              </ul>
            ) : null}
            {solicitacao.nomeUsuario || solicitacao.contato ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {solicitacao.nomeUsuario ? <>Responsável: <span className="text-foreground">{solicitacao.nomeUsuario}</span></> : null}
                {solicitacao.nomeUsuario && solicitacao.contato ? " · " : null}
                {solicitacao.contato ? <span className="text-foreground">{solicitacao.contato}</span> : null}
              </p>
            ) : null}
          </div>




          {solicitacao.tipo === "transporte" ? (
            <>
              <label className="mt-3 block text-xs font-medium">
                Veículo / motorista
              </label>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "cadeira_rodas", label: "Cadeira de rodas" },
                    { id: "mobilidade_reduzida", label: "Mobilidade reduzida" },
                  ] as const
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setVeiculoFiltro(op.id)}
                    className={`rounded-md border px-2 py-1.5 text-xs ${
                      veiculoFiltro === op.id
                        ? "border-primary bg-primary/10 font-semibold"
                        : "border-border bg-card hover:bg-secondary"
                    }`}
                  >
                    {op.label}
                    {veiculoSugerido === op.id ? (
                      <span className="ml-1 text-[10px] text-muted-foreground">
                        (sugerido)
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {solicitacao.tipo !== "transporte" && solicitacao.tipo !== "emergencia" ? (
            <div className="mt-3 rounded-md border border-border bg-secondary/40 p-2 text-[11px]">
              <p>
                Perfil indicado para este pedido:{" "}
                <strong>{LABEL_PERFIL_MONITOR[perfilSugerido]}</strong>
              </p>
              <label className="mt-1 inline-flex items-center gap-1.5 text-muted-foreground">
                <input
                  type="checkbox"
                  checked={mostrarTodosMonitores}
                  onChange={(e) => setMostrarTodosMonitores(e.target.checked)}
                />
                Mostrar todos os monitores
              </label>
            </div>
          ) : null}

          <div className="mt-3 flex items-center justify-between">
            <label className="block text-xs font-medium">
              Atendente disponível
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <input
                type="checkbox"
                checked={mostrarFora}
                onChange={(e) => setMostrarFora(e.target.checked)}
              />
              Mostrar fora de serviço
            </label>
          </div>
          {atendentesElegiveis.length === 0 ? (
            <p className="mt-1 rounded-md border border-dashed border-border p-2 text-xs text-muted-foreground">
              {solicitacao.tipo === "transporte"
                ? `Nenhum motorista de ${veiculoFiltro === "cadeira_rodas" ? "cadeira de rodas" : "mobilidade reduzida"} disponível. Troque o veículo ou marque "Mostrar fora de serviço".`
                : `Nenhum ${LABEL_PERFIL_MONITOR[perfilSugerido].toLowerCase()} disponível. Marque "Mostrar todos os monitores" ou "Mostrar fora de serviço" se quiser designar mesmo assim.`}
            </p>
          ) : (
            <ul className="mt-1 grid gap-1">
              {atendentesElegiveis.map((a) => (
                <li key={a.user_id}>
                  <label
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-xs ${
                      atendenteId === a.user_id
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card hover:bg-secondary"
                    }`}
                  >
                    <input
                      type="radio"
                      name="atendente"
                      value={a.user_id}
                      checked={atendenteId === a.user_id}
                      onChange={() => setAtendenteId(a.user_id)}
                    />
                    <span className="flex-1 truncate">
                      {a.nome ?? a.username ?? "—"}{" "}
                      <span className="text-muted-foreground">
                        · {a.roles.join(", ")}
                        {a.veiculo_tipo
                          ? ` · ${a.veiculo_tipo === "cadeira_rodas" ? "Cadeira de rodas" : "Mobilidade reduzida"}`
                          : a.roles.includes("motorista")
                            ? " · veículo não definido"
                            : ""}
                      </span>
                    </span>

                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        a.status === "disponivel"
                          ? "bg-success/20"
                          : a.status === "em_atendimento"
                            ? "bg-primary/15"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {labelStatusAtendente(a.status)}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}

          {erro ? (
            <p className="mt-2 text-xs text-destructive">{erro}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2 border-t border-border px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={salvando || !atendenteId}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            {salvando ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={14} aria-hidden="true" />
            )}
            Designar
          </button>
        </div>
      </aside>
    </div>
  );
}

function ModalDescartar({
  solicitacao,
  onClose,
  onDescartado,
}: {
  solicitacao: Solicitacao;
  onClose: () => void;
  onDescartado: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const submit = async () => {
    if (motivo.trim().length < 3) {
      setErro("Informe um motivo (mínimo 3 caracteres).");
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await descartarCriancaPerdida({
        data: { protocolo: solicitacao.protocolo, motivo: motivo.trim() },
      });
      onDescartado();
    } catch (e: any) {
      setErro(String(e?.message ?? e));
    } finally {
      setSalvando(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-card p-4 shadow-xl">
        <div className="flex items-center gap-2">
          <XCircle size={18} className="text-destructive" aria-hidden="true" />
          <h2 className="text-sm font-semibold">
            Descartar criança perdida #{solicitacao.protocolo}
          </h2>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Use para registros duplicados, trote ou casos já resolvidos. O
          motivo fica gravado no histórico.
        </p>
        <textarea
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          rows={3}
          placeholder="Motivo do descarte"
          className="mt-2 w-full rounded-md border border-input bg-card p-2 text-sm"
        />
        {erro ? (
          <p className="mt-1 text-xs text-destructive">{erro}</p>
        ) : null}
        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={salvando}
            className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground disabled:opacity-50"
          >
            {salvando ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <XCircle size={14} aria-hidden="true" />
            )}
            Descartar
          </button>
        </div>
      </div>
    </div>
  );
}

// Helper: força reload da lista de solicitações
async function solicitacoesRefresh() {
  const mod = await import("@/lib/solicitacoes");
  await mod.solicitacoesStore.refresh();
}

// Unused-import guard (mantém ícones tree-shaken estáveis)
void Activity;

function ConfirmarPorTelefone({ solicitacoes }: { solicitacoes: Solicitacao[] }) {
  return (
    <section
      aria-label="Crianças aguardando confirmação por telefone"
      className="mt-4 rounded-2xl border-2 border-success/50 bg-success/5 p-4"
    >
      <p className="mb-2 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide">
        <CheckCircle2 size={16} aria-hidden="true" />
        Aguardando confirmação por telefone (solicitante disse que a criança foi encontrada)
      </p>
      <p className="mb-3 text-xs text-muted-foreground">
        Ligue para o telefone do responsável e confirme. Se confirmar, marque como encerrada. Se a criança ainda NÃO foi encontrada, reabra a solicitação.
      </p>
      <ul className="grid gap-2">
        {solicitacoes.map((s) => (
          <ItemConfirmar key={s.protocolo} s={s} />
        ))}
      </ul>
    </section>
  );
}

function ItemConfirmar({ s }: { s: Solicitacao }) {
  const [loading, setLoading] = useState<"ok" | "reabrir" | null>(null);
  const origem =
    (s.origemLocalId && LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
    s.origemDescricao ||
    "—";
  const tel = (s.contato ?? "").trim();
  const telHref = tel ? `tel:${tel.replace(/[^\d+]/g, "")}` : null;
  const confirmar = async () => {
    if (loading) return;
    setLoading("ok");
    try {
      await confirmarCriancaEncontrada({ data: { protocolo: s.protocolo } });
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setLoading(null);
    }
  };
  const reabrir = async () => {
    if (loading) return;
    if (!confirm("Reabrir a solicitação? A criança ainda não foi encontrada.")) return;
    setLoading("reabrir");
    try {
      await reabrirCriancaPerdida({ data: { protocolo: s.protocolo } });
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setLoading(null);
    }
  };
  return (
    <li className="grid gap-2 rounded-xl border border-success/40 bg-card p-3 text-sm md:grid-cols-[1fr_auto] md:items-center">
      <div className="grid gap-0.5">
        <Link
          to="/solicitacao/$protocolo"
          params={{ protocolo: s.protocolo }}
          className="font-mono text-xs font-semibold hover:underline"
        >
          #{s.protocolo}
        </Link>
        <p className="text-sm font-medium text-foreground">
          {s.nomeUsuario ?? "Responsável"} · <span className="text-muted-foreground">{origem}</span>
        </p>
        {telHref ? (
          <a
            href={telHref}
            className="inline-flex w-fit items-center gap-1.5 rounded-md bg-success/15 px-2 py-1 text-xs font-semibold text-foreground hover:bg-success/25"
          >
            📞 {tel}
          </a>
        ) : (
          <span className="text-xs text-destructive">Sem telefone cadastrado.</span>
        )}
      </div>
      <div className="flex flex-wrap gap-2 md:justify-end">
        <button
          type="button"
          onClick={confirmar}
          disabled={loading !== null}
          className="inline-flex min-h-10 items-center justify-center rounded-lg bg-success px-3 py-1.5 text-xs font-semibold text-success-foreground shadow disabled:opacity-50"
        >
          {loading === "ok" ? "Confirmando…" : "Confirmar encerramento"}
        </button>
        <button
          type="button"
          onClick={reabrir}
          disabled={loading !== null}
          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-destructive/10 disabled:opacity-50"
        >
          {loading === "reabrir" ? "Reabrindo…" : "Reabrir (não encontrada)"}
        </button>
      </div>
    </li>
  );
}

// ============================================================================
// Central de Emergências — UI simplificada
// ============================================================================

function EmergenciaOperador({
  solicitacoes,
  onValidarCrianca,
  onRemoverCrianca,
  onEnviarWhatsapp,
  onEncerrarEmergencia,

  agora,
}: {
  solicitacoes: Solicitacao[];
  onValidarCrianca: (s: Solicitacao) => void | Promise<void>;
  onRemoverCrianca: (s: Solicitacao) => void;
  onEnviarWhatsapp: (s: Solicitacao) => void;
  onEncerrarEmergencia: (s: Solicitacao) => void;
  agora: number;
}) {
  const terminais = new Set<StatusSolicitacao>([
    "concluido",
    "cancelada",
    "encaminhada",
  ]);
  const [verTodosEncerrados, setVerTodosEncerrados] = useState(false);
  const fnLinks = useServerFn(listLinksChamados);
  const [links, setLinks] = useState<Record<string, LinkChamado>>({});
  const carregarLinks = useCallback(() => {
    fnLinks()
      .then((rows) => {
        const map: Record<string, LinkChamado> = {};
        for (const l of rows as LinkChamado[]) map[l.protocolo] = l;
        setLinks(map);
      })
      .catch((e) => console.warn("[central] links:", e));
  }, [fnLinks]);
  useEffect(() => {
    carregarLinks();
  }, [carregarLinks]);
  const ativos = solicitacoes.filter((s) => !terminais.has(s.status));
  const encerradosTodos = solicitacoes
    .filter((s) => terminais.has(s.status))
    .sort((a, b) => {
      const ta = a.historico.at(-1)?.em ?? a.criadaEm;
      const tb = b.historico.at(-1)?.em ?? b.criadaEm;
      return tb - ta;
    });
  const encerrados = verTodosEncerrados
    ? encerradosTodos
    : encerradosTodos.slice(0, 15);


  return (
    <section className="mt-5 grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-3">
        <div className="mb-2 flex items-center gap-2">
          <HeartPulse size={16} aria-hidden="true" className="text-destructive" />
          <h2 className="text-sm font-semibold">
            Ativos{" "}
            <span className="ml-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
              {ativos.length}
            </span>
          </h2>
        </div>
        {ativos.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Nenhum chamado ativo.
          </p>
        ) : (
          <ul className="grid gap-2">
            {ativos.map((s) => (
              <CardEmergencia
                key={s.protocolo}
                s={s}
                agora={agora}
                onValidarCrianca={onValidarCrianca}
                onRemoverCrianca={onRemoverCrianca}
                onEnviarWhatsapp={onEnviarWhatsapp}
                onEncerrarEmergencia={onEncerrarEmergencia}
                link={links[s.protocolo] ?? null}
                onLinkAlterado={carregarLinks}
              />
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-3">
        <div className="mb-2 flex items-center gap-2">
          <CheckCircle2 size={16} aria-hidden="true" className="text-success" />
          <h2 className="text-sm font-semibold">
            {verTodosEncerrados ? "Encerrados" : "Encerrados recentes"}{" "}
            <span className="ml-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
              {encerrados.length}
              {verTodosEncerrados ? "" : ` / ${encerradosTodos.length}`}
            </span>
          </h2>

        </div>
        {encerrados.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Nada por aqui.
          </p>
        ) : (
          <ul className="grid gap-1.5">
            {encerrados.map((s) => {
              const tipo = TIPO_META[s.tipo];
              const status = statusMeta(s.status);
              const origem =
                (s.origemLocalId &&
                  LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
                s.origemDescricao ||
                "—";
              return (
                <li
                  key={s.protocolo}
                  className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-2 py-1.5 text-xs"
                >
                  <tipo.Icon size={12} aria-hidden="true" />
                  <Link
                    to="/solicitacao/$protocolo"
                    params={{ protocolo: s.protocolo }}
                    className="font-mono font-semibold hover:underline"
                  >
                    #{s.protocolo}
                  </Link>
                  <span className="truncate">{origem}</span>
                  <span className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className={`inline-block size-1.5 rounded-full ${status.dot}`}
                    />
                    {status.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {encerradosTodos.length > 15 ? (
          <button
            type="button"
            onClick={() => setVerTodosEncerrados((v) => !v)}
            className="mt-2 w-full rounded-md border border-border bg-card px-2 py-1.5 text-xs font-medium hover:bg-secondary"
          >
            {verTodosEncerrados
              ? "Mostrar apenas os 15 mais recentes"
              : `Ver todos os ${encerradosTodos.length} encerrados`}
          </button>
        ) : null}
      </div>
    </section>

  );
}

function CardEmergencia({
  s,
  agora,
  onValidarCrianca,
  onRemoverCrianca,
  onEnviarWhatsapp,
  onEncerrarEmergencia,

  link,
  onLinkAlterado,
}: {
  s: Solicitacao;
  agora: number;
  onValidarCrianca: (s: Solicitacao) => void | Promise<void>;
  onRemoverCrianca: (s: Solicitacao) => void;
  onEnviarWhatsapp: (s: Solicitacao) => void;
  onEncerrarEmergencia: (s: Solicitacao) => void;
  link?: LinkChamado | null;
  onLinkAlterado?: () => void;
}) {
  const tipo = TIPO_META[s.tipo];
  const status = statusMeta(s.status);
  const prioridade = PRIORIDADE_META[s.prioridade];
  const minutos = Math.floor((agora - s.criadaEm) / 60000);
  const origem =
    (s.origemLocalId && LOCAIS.find((l) => l.id === s.origemLocalId)?.nome) ||
    s.origemDescricao ||
    "—";
  const ehCritico = s.tipo === "emergencia";
  const ehCrianca = s.tipo === "crianca_perdida";
  const fnRevogar = useServerFn(revogarLinkChamado);
  const [revogando, setRevogando] = useState(false);
  const linkValido =
    !!link && !link.revogadoEm && Date.parse(link.expiraEm) > agora;
  const linkExpirado = !!link && !linkValido;
  const jaValidada = ehCrianca && s.historico.some((h) => h.por);

  return (
    <li
      className={`rounded-xl border p-3 text-xs ${
        ehCritico
          ? "border-destructive/60 bg-destructive/5"
          : "border-warning/50 bg-warning/5"
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] ${tipo.cls}`}
        >
          <tipo.Icon size={11} aria-hidden="true" />
          {tipo.label}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] ${prioridade.cls}`}
        >
          <PrioridadeIcon nivel={s.prioridade} size={11} />
          {prioridade.label}
        </span>
        <Link
          to="/solicitacao/$protocolo"
          params={{ protocolo: s.protocolo }}
          className="ml-auto font-mono text-[11px] font-semibold hover:underline"
        >
          #{s.protocolo}
        </Link>
      </div>
      <p className="mt-2 font-semibold text-foreground">{origem}</p>
      {s.nomeUsuario ? (
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Responsável: <span className="text-foreground">{s.nomeUsuario}</span>
          {s.contato ? <> · {s.contato}</> : null}
        </p>
      ) : null}
      {s.observacoes ? (
        <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
          {s.observacoes}
        </p>
      ) : null}
      {s.necessidades && s.necessidades.length > 0 ? (
        <ul className="mt-1 space-y-0.5 text-[11px] text-foreground/90">
          {s.necessidades.map((n, i) => (
            <li key={i}>• {n}</li>
          ))}
        </ul>
      ) : null}
      {s.tipo === "transporte" ? (
        <p className="mt-1 text-[11px] text-muted-foreground">
          {s.numeroPessoas != null ? <>Pessoas: <span className="text-foreground">{s.numeroPessoas}</span></> : null}
          {s.veiculo ? <> · Veículo: <span className="text-foreground">{s.veiculo}</span></> : null}
          {s.responsavel ? <> · Responsável: <span className="text-foreground">{s.responsavel}</span></> : null}
        </p>
      ) : null}
      <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
        <span
          aria-hidden="true"
          className={`inline-block size-1.5 rounded-full ${status.dot}`}
        />
        {status.label} · {minutos}min
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {ehCrianca ? (
          <>
            <BotaoMini variant="ko" onClick={() => onRemoverCrianca(s)}>
              Encerrar
            </BotaoMini>
            <BotaoMini onClick={() => onEnviarWhatsapp(s)}>
              <MessageCircle size={12} aria-hidden="true" className="mr-1 inline" />
              Copiar/WhatsApp
            </BotaoMini>
          </>
        ) : (
          <>
            <BotaoMini variant="ko" onClick={() => onEncerrarEmergencia(s)}>
              Encerrar
            </BotaoMini>
            <BotaoMini onClick={() => onEnviarWhatsapp(s)}>
              <MessageCircle size={12} aria-hidden="true" className="mr-1 inline" />
              Copiar/WhatsApp
            </BotaoMini>
          </>
        )}
      </div>
      {ehCritico && link ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
          {linkValido ? (
            <>
              <span className="rounded-full border border-success/50 bg-success/10 px-2 py-0.5 font-medium text-foreground">
                Link ativo até{" "}
                {new Date(link.expiraEm).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <button
                type="button"
                disabled={revogando}
                onClick={async () => {
                  setRevogando(true);
                  try {
                    await fnRevogar({ data: { protocolo: s.protocolo } });
                    onLinkAlterado?.();
                  } catch (e: any) {
                    alert(String(e?.message ?? e));
                  } finally {
                    setRevogando(false);
                  }
                }}
                className="rounded-full border border-border px-2 py-0.5 font-medium hover:bg-secondary"
              >
                Revogar link
              </button>
            </>
          ) : linkExpirado ? (
            <>
              <span className="rounded-full border border-warning/60 bg-warning/15 px-2 py-0.5 font-semibold text-foreground">
                Link expirado
              </span>
              <button
                type="button"
                onClick={() => onEnviarWhatsapp(s)}
                className="rounded-full border border-border px-2 py-0.5 font-medium hover:bg-secondary"
              >
                Reabilitar link
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

// ---- Modais ---------------------------------------------------------------

const MOTIVOS_REMOVER_CRIANCA: { id: string; label: string }[] = [
  { id: "encontrada", label: "Criança encontrada" },
  { id: "outros", label: "Outro" },
];

function ModalRemoverCriancaPerdida({
  solicitacao,
  onClose,
  onFeito,
}: {
  solicitacao: Solicitacao;
  onClose: () => void;
  onFeito: () => void;
}) {
  const [motivoId, setMotivoId] = useState<string>("encontrada");
  const [detalhes, setDetalhes] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const submit = async () => {
    const opcao = MOTIVOS_REMOVER_CRIANCA.find((m) => m.id === motivoId)?.label ?? "Outros";
    if (motivoId === "outros" && detalhes.trim().length < 3) {
      setErro("Descreva o motivo (mínimo 3 caracteres).");
      return;
    }
    const motivoFinal =
      motivoId === "outros"
        ? `Outros — ${detalhes.trim()}`
        : detalhes.trim().length > 0
          ? `${opcao} — ${detalhes.trim()}`
          : opcao;
    setSalvando(true);
    setErro(null);
    try {
      await descartarCriancaPerdida({
        data: {
          protocolo: solicitacao.protocolo,
          motivo: motivoFinal,
          resultado: motivoId === "encontrada" ? "concluido" : "cancelada",
        },
      });

      onFeito();
    } catch (e: any) {
      setErro(String(e?.message ?? e));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-card p-4 shadow-xl">
        <div className="flex items-center gap-2">
          <XCircle size={18} className="text-destructive" aria-hidden="true" />
          <h2 className="text-sm font-semibold">
            Encerrar chamado de criança perdida #{solicitacao.protocolo}
          </h2>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Escolha o motivo. Fica gravado no histórico.
        </p>
        <div className="mt-3 grid gap-1.5">
          {MOTIVOS_REMOVER_CRIANCA.map((m) => (
            <label
              key={m.id}
              className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-sm ${
                motivoId === m.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card hover:bg-secondary"
              }`}
            >
              <input
                type="radio"
                name="motivo-remover"
                value={m.id}
                checked={motivoId === m.id}
                onChange={() => setMotivoId(m.id)}
              />
              {m.label}
            </label>
          ))}
        </div>
        <textarea
          value={detalhes}
          onChange={(e) => setDetalhes(e.target.value)}
          rows={3}
          placeholder={
            motivoId === "outros"
              ? "Descreva o motivo (obrigatório)"
              : "Detalhes adicionais (opcional)"
          }
          className="mt-2 w-full rounded-md border border-input bg-card p-2 text-sm"
        />
        {erro ? <p className="mt-1 text-xs text-destructive">{erro}</p> : null}
        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={salvando}
            className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground disabled:opacity-50"
          >
            {salvando ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <XCircle size={14} aria-hidden="true" />
            )}
            Remover
          </button>
        </div>
      </div>
    </div>
  );
}

const MOTIVOS_ENCERRAR_EMERGENCIA: { id: string; label: string }[] = [
  { id: "atendida", label: "Emergência atendida" },
  { id: "falso", label: "Chamado falso" },
  { id: "ja_atendido", label: "Chamado já atendido" },
  { id: "outros", label: "Outros" },
];

function ModalEncerrarEmergencia({
  solicitacao,
  onClose,
  onFeito,
}: {
  solicitacao: Solicitacao;
  onClose: () => void;
  onFeito: () => void;
}) {
  const [motivoId, setMotivoId] = useState<string>("atendida");
  const [detalhes, setDetalhes] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const submit = async () => {
    const opcao = MOTIVOS_ENCERRAR_EMERGENCIA.find((m) => m.id === motivoId)?.label ?? "Outros";
    if (motivoId === "outros" && detalhes.trim().length < 3) {
      setErro("Descreva o motivo (mínimo 3 caracteres).");
      return;
    }
    const motivoFinal =
      motivoId === "outros"
        ? `Outros — ${detalhes.trim()}`
        : detalhes.trim().length > 0
          ? `${opcao} — ${detalhes.trim()}`
          : opcao;
    setSalvando(true);
    setErro(null);
    try {
      await encerrarEmergencia({
        data: {
          protocolo: solicitacao.protocolo,
          motivo: motivoFinal,
          resultado: motivoId === "atendida" ? "concluido" : "cancelada",
        },
      });
      onFeito();
    } catch (e: any) {
      setErro(String(e?.message ?? e));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-card p-4 shadow-xl">
        <div className="flex items-center gap-2">
          <XCircle size={18} className="text-destructive" aria-hidden="true" />
          <h2 className="text-sm font-semibold">
            Encerrar emergência #{solicitacao.protocolo}
          </h2>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Escolha o motivo. Fica gravado no histórico e na observação interna.
        </p>
        <div className="mt-3 grid gap-1.5">
          {MOTIVOS_ENCERRAR_EMERGENCIA.map((m) => (
            <label
              key={m.id}
              className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-sm ${
                motivoId === m.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card hover:bg-secondary"
              }`}
            >
              <input
                type="radio"
                name="motivo-encerrar-emergencia"
                value={m.id}
                checked={motivoId === m.id}
                onChange={() => setMotivoId(m.id)}
              />
              {m.label}
            </label>
          ))}
        </div>
        <textarea
          value={detalhes}
          onChange={(e) => setDetalhes(e.target.value)}
          rows={3}
          placeholder={
            motivoId === "outros"
              ? "Descreva o motivo (obrigatório)"
              : "Detalhes adicionais (opcional)"
          }
          className="mt-2 w-full rounded-md border border-input bg-card p-2 text-sm"
        />
        {erro ? <p className="mt-1 text-xs text-destructive">{erro}</p> : null}
        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={salvando}
            className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground disabled:opacity-50"
          >
            {salvando ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <XCircle size={14} aria-hidden="true" />
            )}
            Encerrar
          </button>
        </div>
      </div>
    </div>
  );
}

const MOTIVOS_REJEITAR_SOLICITACAO: { id: string; label: string }[] = [
  { id: "duplicada", label: "Solicitação duplicada" },
  { id: "sem_info", label: "Informações insuficientes" },
  { id: "fora_escopo", label: "Fora do escopo da central" },
  { id: "falso", label: "Chamado falso ou teste" },
  { id: "outros", label: "Outros" },
];

function ModalRejeitarSolicitacao({
  solicitacao,
  onClose,
  onFeito,
}: {
  solicitacao: Solicitacao;
  onClose: () => void;
  onFeito: () => void;
}) {
  const [motivoId, setMotivoId] = useState<string>("sem_info");
  const [detalhes, setDetalhes] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const submit = async () => {
    const opcao =
      MOTIVOS_REJEITAR_SOLICITACAO.find((m) => m.id === motivoId)?.label ?? "Outros";
    if (motivoId === "outros" && detalhes.trim().length < 3) {
      setErro("Descreva o motivo (mínimo 3 caracteres).");
      return;
    }
    const motivoFinal =
      motivoId === "outros"
        ? `Outros — ${detalhes.trim()}`
        : detalhes.trim().length > 0
          ? `${opcao} — ${detalhes.trim()}`
          : opcao;
    setSalvando(true);
    setErro(null);
    try {
      await rejeitarSolicitacao({
        data: { protocolo: solicitacao.protocolo, motivo: motivoFinal },
      });
      onFeito();
    } catch (e: any) {
      setErro(String(e?.message ?? e));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-card p-4 shadow-xl">
        <div className="flex items-center gap-2">
          <ThumbsDown size={18} className="text-destructive" aria-hidden="true" />
          <h2 className="text-sm font-semibold">
            Rejeitar solicitação #{solicitacao.protocolo}
          </h2>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Escolha o motivo. Fica gravado no histórico e na observação interna.
        </p>
        <div className="mt-3 grid gap-1.5">
          {MOTIVOS_REJEITAR_SOLICITACAO.map((m) => (
            <label
              key={m.id}
              className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-sm ${
                motivoId === m.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card hover:bg-secondary"
              }`}
            >
              <input
                type="radio"
                name="motivo-rejeitar-solicitacao"
                value={m.id}
                checked={motivoId === m.id}
                onChange={() => setMotivoId(m.id)}
              />
              {m.label}
            </label>
          ))}
        </div>
        <textarea
          value={detalhes}
          onChange={(e) => setDetalhes(e.target.value)}
          rows={3}
          placeholder={
            motivoId === "outros"
              ? "Descreva o motivo (obrigatório)"
              : "Detalhes adicionais (opcional)"
          }
          className="mt-2 w-full rounded-md border border-input bg-card p-2 text-sm"
        />
        {erro ? <p className="mt-1 text-xs text-destructive">{erro}</p> : null}
        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={salvando}
            className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground disabled:opacity-50"
          >
            {salvando ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <ThumbsDown size={14} aria-hidden="true" />
            )}
            Rejeitar
          </button>
        </div>
      </div>
    </div>
  );
}

function EnviarWhatsappDialog({
  solicitacao,
  onClose,
}: {
  solicitacao: Solicitacao;
  onClose: () => void;
}) {
  const fnList = useServerFn(listContatosWhatsappEmergencia);
  const [contatos, setContatos] = useState<ContatoWhatsapp[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string>("");
  const fnGerarLink = useServerFn(gerarLinkChamado);
  const [linkChamado, setLinkChamado] = useState<LinkChamado | null>(null);
  const [erroLink, setErroLink] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    fnList()
      .then((rows) => {
        if (cancelado) return;
        const ativos = (rows as ContatoWhatsapp[]).filter((c) => c.ativo);
        setContatos(ativos);
      })
      .catch((e) => !cancelado && setErro(String(e?.message ?? e)))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [fnList]);

  useEffect(() => {
    if (solicitacao.tipo !== "crianca_perdida") return;
    let cancelado = false;
    getCriancaFotoUrl({ data: { protocolo: solicitacao.protocolo } })
      .then((r) => !cancelado && setFotoUrl(r?.url ?? null))
      .catch((e) => console.warn("[central] foto:", e));
    return () => {
      cancelado = true;
    };
  }, [solicitacao.protocolo, solicitacao.tipo]);

  // Emergência médica: gera (ou renova) o link público temporário do chamado.
  useEffect(() => {
    if (solicitacao.tipo !== "emergencia") return;
    let cancelado = false;
    fnGerarLink({ data: { protocolo: solicitacao.protocolo } })
      .then((l) => !cancelado && setLinkChamado(l as LinkChamado))
      .catch((e) => !cancelado && setErroLink(String(e?.message ?? e)));
    return () => {
      cancelado = true;
    };
  }, [solicitacao.protocolo, solicitacao.tipo, fnGerarLink]);

  const linkUrl = linkChamado
    ? `${resolvePublicOrigin(typeof window !== "undefined" ? window.location.origin : undefined)}/chamado/${linkChamado.token}`
    : null;

  useEffect(() => {
    if (solicitacao.tipo === "emergencia") {
      setMensagem(montarMensagemEmergencia(solicitacao, { linkUrl }));
    } else {
      setMensagem(montarMensagemCriancaPerdida(solicitacao, { fotoUrl }));
    }
  }, [solicitacao, fotoUrl, linkUrl]);

  const alternar = (id: string) => {
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const contatosSelecionados = useMemo(
    () => contatos.filter((c) => selecionados.has(c.id)),
    [contatos, selecionados],
  );

  const enviar = () => {
    if (contatosSelecionados.length === 0) {
      setErro("Selecione ao menos um contato.");
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-card p-4 shadow-xl">
        <div className="flex items-center gap-2">
          <MessageCircle size={18} className="text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold">
            Enviar por WhatsApp — #{solicitacao.protocolo}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-md p-1 hover:bg-secondary"
            aria-label="Fechar"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {solicitacao.tipo === "emergencia" ? (
          <p className="mt-1 rounded-lg border border-warning/50 bg-warning/10 p-2 text-xs text-foreground">
            {erroLink ? (
              <>Não foi possível gerar o link: {erroLink}</>
            ) : linkChamado ? (
              <>
                Link temporário do chamado válido até{" "}
                <strong>
                  {new Date(linkChamado.expiraEm).toLocaleString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                    day: "2-digit",
                    month: "2-digit",
                  })}
                </strong>
                . Ele abre a visualização do chamado para quem não tem cadastro e
                deixa de funcionar na expiração ou quando o chamado for encerrado.
              </>
            ) : (
              <>Gerando link temporário do chamado…</>
            )}
          </p>
        ) : null}
        <p className="mt-1 text-xs text-muted-foreground">
          Não há envio em lote: marque os contatos e, para cada um, use o link
          “Abrir WhatsApp” para enviar a mensagem individualmente. O WhatsApp
          não permite anexar mídia por link — se houver foto, o link temporário
          entra na mensagem.
        </p>


        <div className="mt-3 overflow-auto rounded-lg border border-border">
          {carregando ? (
            <p className="p-3 text-xs text-muted-foreground">Carregando contatos…</p>
          ) : contatos.length === 0 ? (
            <p className="p-3 text-xs text-muted-foreground">
              Nenhum contato ativo cadastrado.
            </p>

          ) : (
            <ul className="divide-y divide-border">
              {contatos.map((c) => (
                <li key={c.id}>
                  <label className="flex cursor-pointer items-center gap-2 p-2 text-sm hover:bg-secondary/60">
                    <input
                      type="checkbox"
                      checked={selecionados.has(c.id)}
                      onChange={() => alternar(c.id)}
                    />
                    <span className="flex-1">
                      <span className="font-medium">{c.nome}</span>
                      {c.papel ? (
                        <span className="ml-1 text-xs text-muted-foreground">
                          · {c.papel}
                        </span>
                      ) : null}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {formatarNumeroWhatsapp(c.numero)}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>

        {contatosSelecionados.length > 0 ? (
          <div className="mt-3 rounded-lg border border-border bg-secondary/35 p-2">
            <p className="text-xs font-medium text-foreground">
              Links individuais — abra um por vez (não há envio em lote)
            </p>

            <div className="mt-2 grid gap-2">
              {contatosSelecionados.map((c) => (
                <a
                  key={c.id}
                  href={linkWhatsapp(c.numero, mensagem)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center justify-between gap-2 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <span className="truncate">Abrir WhatsApp — {c.nome}</span>
                  <MessageCircle size={14} className="shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        ) : null}

        <label className="mt-3 grid gap-1 text-xs">
          <span className="font-medium">Mensagem</span>
          <textarea
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            rows={8}
            className="rounded-lg border border-input bg-card p-2 text-sm"
          />
        </label>

        {erro ? <p className="mt-1 text-xs text-destructive">{erro}</p> : null}

        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(mensagem);
                setErro(null);
              } catch {
                setErro("Não foi possível copiar. Selecione o texto manualmente.");
              }
            }}
            className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
          >
            Copiar mensagem
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={enviar}
            disabled={selecionados.size === 0 || contatos.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            Fechar

          </button>
        </div>
      </div>
    </div>
  );
}

// ============= Modal: Reatribuir chamado a outro monitor =============
function ModalReatribuir({
  solicitacao,
  atendentes,
  central,
  onClose,
  onFeito,
}: {
  solicitacao: Solicitacao;
  atendentes: Atendente[];
  central: CentralId;
  onClose: () => void;
  onFeito: () => void;
}) {

  const fnReatribuir = useServerFn(reatribuirSolicitacao);
  const [novoId, setNovoId] = useState<string>("");
  const [motivo, setMotivo] = useState<string>("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [mostrarTodosMonitores, setMostrarTodosMonitores] = useState(false);
  const perfilSugerido = perfilMonitorSugerido(solicitacao.necessidades);
  const filtraPorPerfil =
    central !== "emergencia" && solicitacao.tipo !== "transporte" && !mostrarTodosMonitores;

  const papeisElegiveis =
    central === "emergencia"
      ? ["equipe_medica"]
      : solicitacao.tipo === "transporte"
        ? ["motorista"]
        : filtraPorPerfil
          ? papeisDoPerfilMonitor(perfilSugerido)
          : ["monitor_acessibilidade", "monitor", "monitor_libras", "monitor_cuidador"];

  const veiculoSugerido: "cadeira_rodas" | "mobilidade_reduzida" | null =
    solicitacao.tipo === "transporte"
      ? (solicitacao.necessidades ?? []).some((n) => /cadeira/i.test(n))
        ? "cadeira_rodas"
        : (solicitacao.necessidades ?? []).some((n) => /mobilidade/i.test(n))
          ? "mobilidade_reduzida"
          : "cadeira_rodas"
      : null;
  const [veiculoFiltro, setVeiculoFiltro] = useState<
    "cadeira_rodas" | "mobilidade_reduzida"
  >(veiculoSugerido ?? "cadeira_rodas");

  const elegiveis = atendentes.filter(
    (a) =>
      a.status !== "fora_de_servico" &&
      a.roles.some((r) => papeisElegiveis.includes(r)) &&
      (solicitacao.tipo !== "transporte" ||
        a.veiculo_tipo == null ||
        a.veiculo_tipo === veiculoFiltro),
  );


  const submeter = async () => {
    if (!novoId) return;
    setEnviando(true);
    setErro(null);
    try {
      await fnReatribuir({
        data: {
          protocolo: solicitacao.protocolo,
          novoAtendenteUserId: novoId,
          motivo: motivo.trim() || undefined,
        },
      });

      onFeito();
    } catch (e: any) {
      setErro(String(e?.message ?? e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reatribuir-titulo"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-card p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-3 flex items-center gap-2">
          <ArrowLeftRight size={16} className="text-primary" aria-hidden="true" />
          <h3
            id="reatribuir-titulo"
            className="font-display text-base font-semibold"
          >
            Reatribuir chamado #{solicitacao.protocolo}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="ml-auto rounded-lg p-1 hover:bg-secondary"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <p className="mb-3 text-xs text-muted-foreground">
          Atualmente com:{" "}
          <span className="font-medium text-foreground">
            {solicitacao.monitor?.nome ?? "—"}
          </span>
        </p>

        {solicitacao.tipo === "transporte" ? (
          <div className="mb-3">
            <p className="mb-1 text-sm font-medium">Veículo</p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "cadeira_rodas", label: "Cadeira de rodas" },
                  { id: "mobilidade_reduzida", label: "Mobilidade reduzida" },
                ] as const
              ).map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setVeiculoFiltro(op.id)}
                  className={`rounded-md border px-2 py-1.5 text-xs ${
                    veiculoFiltro === op.id
                      ? "border-primary bg-primary/10 font-semibold"
                      : "border-border bg-background hover:bg-secondary"
                  }`}
                >
                  {op.label}
                  {veiculoSugerido === op.id ? (
                    <span className="ml-1 text-[10px] text-muted-foreground">
                      (sugerido)
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {central !== "emergencia" && solicitacao.tipo !== "transporte" ? (
          <div className="mb-3 rounded-md border border-border bg-secondary/40 p-2 text-[11px]">
            <p>
              Perfil indicado para este pedido:{" "}
              <strong>{LABEL_PERFIL_MONITOR[perfilSugerido]}</strong>
            </p>
            <label className="mt-1 inline-flex items-center gap-1.5 text-muted-foreground">
              <input
                type="checkbox"
                checked={mostrarTodosMonitores}
                onChange={(e) => setMostrarTodosMonitores(e.target.checked)}
              />
              Mostrar todos os monitores
            </label>
          </div>
        ) : null}



        <label className="mb-3 grid gap-1 text-sm">
          <span className="font-medium">
            {solicitacao.tipo === "transporte" ? "Novo motorista" : "Novo monitor"}
          </span>
          <select
            value={novoId}
            onChange={(e) => setNovoId(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="">Selecione…</option>
            {elegiveis.map((a) => {
              const vt = a.veiculo_tipo
                ? ` · ${a.veiculo_tipo === "cadeira_rodas" ? "Cadeira de rodas" : "Mobilidade reduzida"}`
                : a.roles.includes("motorista")
                  ? " · veículo não definido"
                  : "";
              return (
                <option key={a.user_id} value={a.user_id}>
                  {a.nome ?? a.username ?? a.user_id}{vt}
                </option>
              );
            })}

          </select>
          {elegiveis.length === 0 ? (
            <span className="text-xs text-muted-foreground">
              {solicitacao.tipo === "transporte"
                ? `Nenhum motorista de ${veiculoFiltro === "cadeira_rodas" ? "cadeira de rodas" : "mobilidade reduzida"} em serviço.`
                : "Nenhum atendente elegível em serviço no momento."}
            </span>
          ) : null}
        </label>


        <label className="mb-3 grid gap-1 text-sm">
          <span className="font-medium">Motivo (opcional)</span>
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Ex.: monitor não respondeu ou está a caminho de outro chamado."
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </label>

        {erro ? (
          <p className="mb-3 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {erro}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-9 items-center rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-semibold hover:bg-secondary/80"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submeter}
            disabled={!novoId || enviando}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            {enviando ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <ArrowLeftRight size={14} aria-hidden="true" />
            )}
            Reatribuir
          </button>
        </div>
      </div>
    </div>
  );
}
