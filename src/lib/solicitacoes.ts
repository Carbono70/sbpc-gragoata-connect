// Store de solicitações de ajuda — plugado no Lovable Cloud (Supabase).
// Mantém a API pública anterior (solicitacoesStore.list/get/create/updateStatus,
// useSolicitacoes, monitorSessao) para não quebrar as telas existentes.
// Cache em memória + assinatura realtime via supabase.channel.
import { useEffect, useSyncExternalStore } from "react";
import {
  Accessibility,
  Baby,
  Bus,
  HeartPulse,
  Shield,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export type TipoAjuda = "acessibilidade" | "transporte" | "emergencia" | "crianca_perdida";


export type StatusSolicitacao =
  | "aguardando"
  | "aguardando_coordenacao"
  | "emergencia_registrada"
  | "ciencia_confirmada"
  | "equipe_acionada"
  | "designado"
  | "a_caminho"
  | "iniciado"
  | "embarcado"
  | "concluido"
  | "cancelada"
  | "encaminhada";

export type Prioridade = "baixa" | "normal" | "alta" | "critica";

export type PerfilMonitor = "acessibilidade" | "coordenacao";

export type Monitor = {
  nome: string;
  perfil: PerfilMonitor;
};

/**
 * Eventos que aparecem apenas na linha do tempo (não são status "ativos" do
 * chamado): reatribuição entre monitores e recusa pelo monitor.
 */
export type StatusHistorico = StatusSolicitacao | "reatribuido" | "rejeitado_monitor";

export type HistoricoEntry = {
  em: number;
  status: StatusHistorico;
  por?: string;
  motivo?: string | null;
  de?: string | null;
  para?: string | null;
};

export type Solicitacao = {
  protocolo: string;
  tipo: TipoAjuda;
  criadaEm: number;
  status: StatusSolicitacao;
  prioridade: Prioridade;
  nomeUsuario?: string;
  contato?: string;
  origemLocalId?: string | null;
  origemDescricao?: string;
  origemLat?: number | null;
  origemLng?: number | null;
  destinoLocalId?: string | null;
  destinoDescricao?: string;
  necessidades?: string[];
  observacoes?: string;
  monitor?: Monitor | null;
  historico: HistoricoEntry[];
  // Campos específicos de transporte acessível
  numeroPessoas?: number | null;
  veiculo?: string | null;
  responsavel?: string | null;
  observacaoInterna?: string | null;
  // Criança perdida: solicitante marcou como encontrada, central ainda precisa
  // confirmar por telefone.
  aguardandoConfirmacao?: boolean;
  // user_id do atendente designado (quando houver). Usado para exibir o login
  // real (username) no card da central, em vez do rótulo de perfil.
  atendenteUserId?: string | null;
  // Origem informada pelo requerente ao criar o pedido (gps/local/qr/descricao).
  origemTipo?: "gps" | "local" | "qr" | "descricao" | null;
  // Coordenadas marcadas manualmente pela central quando origem === 'descricao'.
  origemMarcadaLat?: number | null;
  origemMarcadaLng?: number | null;
};

export const TIPO_META: Record<TipoAjuda, { label: string; Icon: LucideIcon; cls: string }> = {
  acessibilidade: { label: "Acessibilidade", Icon: Accessibility, cls: "bg-card-access/25 text-foreground border-card-access" },
  transporte: { label: "Transporte acessível", Icon: Bus, cls: "bg-card-transport/25 text-foreground border-card-transport" },
  emergencia: { label: "Emergência médica", Icon: HeartPulse, cls: "bg-destructive/10 text-foreground border-destructive/40" },
  crianca_perdida: { label: "Criança perdida", Icon: Baby, cls: "bg-warning/15 text-foreground border-warning/50" },
};

export const STATUS_META: Record<StatusHistorico, { label: string; cls: string; dot: string; ordem: number }> = {
  aguardando: { label: "Aguardando monitor", cls: "bg-warning/15 border-warning/40", dot: "bg-warning", ordem: 1 },
  aguardando_coordenacao: { label: "Aguardando coordenação", cls: "bg-warning/15 border-warning/40", dot: "bg-warning", ordem: 1 },
  emergencia_registrada: { label: "Emergência registrada", cls: "bg-destructive/15 border-destructive/50", dot: "bg-destructive", ordem: 0 },
  ciencia_confirmada: { label: "Ciência confirmada", cls: "bg-warning/20 border-warning/50", dot: "bg-warning", ordem: 1 },
  equipe_acionada: { label: "Equipe acionada", cls: "bg-primary/10 border-primary/40", dot: "bg-primary", ordem: 2 },
  designado: { label: "Atendimento designado", cls: "bg-primary/10 border-primary/30", dot: "bg-primary", ordem: 2 },
  a_caminho: { label: "A caminho", cls: "bg-primary/10 border-primary/40", dot: "bg-primary", ordem: 3 },
  iniciado: { label: "Em atendimento", cls: "bg-accent/15 border-accent/40", dot: "bg-accent", ordem: 4 },
  embarcado: { label: "Passageiro embarcado", cls: "bg-accent/15 border-accent/40", dot: "bg-accent", ordem: 4 },
  concluido: { label: "Concluído", cls: "bg-success/15 border-success/40", dot: "bg-success", ordem: 5 },
  cancelada: { label: "Cancelado", cls: "bg-muted border-border", dot: "bg-muted-foreground", ordem: 6 },
  encaminhada: { label: "Encaminhado à coordenação", cls: "bg-accent/15 border-accent/40", dot: "bg-accent", ordem: 7 },
  // Eventos de linha do tempo (nunca são o status corrente do chamado).
  reatribuido: { label: "Reatribuído a outro monitor", cls: "bg-warning/15 border-warning/40", dot: "bg-warning", ordem: 2 },
  rejeitado_monitor: { label: "Recusado pelo monitor", cls: "bg-destructive/10 border-destructive/40", dot: "bg-destructive", ordem: 1 },
};

/**
 * Leitura segura de STATUS_META: status desconhecidos (vindos do banco, de
 * versões futuras) devolvem um rótulo neutro em vez de quebrar a tela.
 */
export function statusMeta(status: string) {
  return (
    STATUS_META[status as StatusHistorico] ?? {
      label: status,
      cls: "bg-muted border-border",
      dot: "bg-muted-foreground",
      ordem: 99,
    }
  );
}

export const PRIORIDADE_META: Record<Prioridade, { label: string; cls: string }> = {
  baixa: { label: "Baixa", cls: "bg-secondary/60 text-muted-foreground border-border" },
  normal: { label: "Normal", cls: "bg-secondary text-foreground border-border" },
  alta: { label: "Alta", cls: "bg-warning/20 text-foreground border-warning/50" },
  critica: { label: "Crítica", cls: "bg-destructive/15 text-foreground border-destructive/50" },
};


export const PERFIL_META: Record<PerfilMonitor, { label: string; Icon: LucideIcon; cls: string; descricao: string }> = {
  acessibilidade: {
    label: "Monitor de acessibilidade",
    Icon: Accessibility,
    cls: "bg-accent/20 text-foreground border-accent/60",
    descricao: "Especializado em apoio a pessoas com deficiência e mobilidade reduzida.",
  },
  coordenacao: {
    label: "Coordenação",
    Icon: Shield,
    cls: "bg-warning/20 text-foreground border-warning/60",
    descricao: "Visão completa e encaminhamento de casos prioritários (emergência, criança perdida, transporte).",
  },
};

// --- Mapeamento linha do banco <-> Solicitacao ---
type Row = {
  protocolo: string;
  tipo: string;
  status: string;
  prioridade: string;
  nome_usuario: string | null;
  contato: string | null;
  origem_local_id: string | null;
  origem_descricao: string | null;
  origem_lat: number | null;
  origem_lng: number | null;
  destino_local_id: string | null;
  destino_descricao: string | null;
  necessidades: string[] | null;
  observacoes: string | null;
  monitor_nome: string | null;
  monitor_perfil: string | null;
  historico: unknown;
  criada_em: string;
  atualizada_em: string;
  numero_pessoas: number | null;
  veiculo: string | null;
  responsavel: string | null;
  observacao_interna: string | null;
  aguardando_confirmacao?: boolean | null;
  atendente_user_id?: string | null;
  origem_tipo?: string | null;
  origem_marcada_lat?: number | null;
  origem_marcada_lng?: number | null;
};

function fromRow(r: Row): Solicitacao {
  const historico = Array.isArray(r.historico) ? (r.historico as HistoricoEntry[]) : [];
  return {
    protocolo: r.protocolo,
    tipo: (r.tipo as TipoAjuda) ?? "acessibilidade",
    status: (r.status as StatusSolicitacao) ?? "aguardando",
    prioridade: (r.prioridade as Prioridade) ?? "normal",
    criadaEm: r.criada_em ? new Date(r.criada_em).getTime() : Date.now(),
    nomeUsuario: r.nome_usuario ?? undefined,
    contato: r.contato ?? undefined,
    origemLocalId: r.origem_local_id,
    origemDescricao: r.origem_descricao ?? undefined,
    origemLat: r.origem_lat,
    origemLng: r.origem_lng,
    destinoLocalId: r.destino_local_id,
    destinoDescricao: r.destino_descricao ?? undefined,
    necessidades: r.necessidades ?? [],
    observacoes: r.observacoes ?? undefined,
    monitor:
      r.monitor_nome && r.monitor_perfil
        ? { nome: r.monitor_nome, perfil: r.monitor_perfil as PerfilMonitor }
        : null,
    historico,
    numeroPessoas: r.numero_pessoas,
    veiculo: r.veiculo,
    responsavel: r.responsavel,
    observacaoInterna: r.observacao_interna,
    aguardandoConfirmacao: Boolean(r.aguardando_confirmacao),
    atendenteUserId: r.atendente_user_id ?? null,
    origemTipo: (r.origem_tipo as Solicitacao["origemTipo"]) ?? null,
    origemMarcadaLat: r.origem_marcada_lat ?? null,
    origemMarcadaLng: r.origem_marcada_lng ?? null,
  };
}

// --- Cache em memória ---
const cache = new Map<string, Solicitacao>();
const listeners = new Set<() => void>();
let loaded = false;
let loadingPromise: Promise<void> | null = null;
let realtimeStarted = false;

function emit() {
  for (const l of listeners) l();
}

function upsert(s: Solicitacao) {
  cache.set(s.protocolo, s);
}

function isBrowser() {
  return typeof window !== "undefined";
}

async function loadAll() {
  if (!isBrowser()) return;
  // Direct table SELECT requires authenticated staff. Unauthenticated visitors
  // tracking a single protocolo use loadByProtocolo() instead.
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return;
  const { data, error } = await supabase
    .from("solicitacoes")
    .select("*")
    .order("criada_em", { ascending: false });
  if (error) {
    console.error("[solicitacoes] erro ao carregar:", error);
    return;
  }
  cache.clear();
  for (const row of data as unknown as Row[]) upsert(fromRow(row));
  loaded = true;
  emit();
}

async function loadByProtocolo(protocolo: string): Promise<boolean> {
  if (!isBrowser()) return false;
  const { data, error } = await supabase.rpc("get_solicitacao_publica", {
    p_protocolo: protocolo,
  });
  if (error) {
    console.error("[solicitacoes] erro ao buscar protocolo:", error);
    return false;
  }
  const row = Array.isArray(data) ? (data[0] as unknown as Row | undefined) : undefined;
  if (row) {
    upsert(fromRow(row));
    emit();
    return true;
  }
  return false;
}

function startRealtime() {
  if (realtimeStarted || !isBrowser()) return;
  realtimeStarted = true;
  supabase
    .channel("solicitacoes-rt")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "solicitacoes" },
      (payload) => {
        if (payload.eventType === "DELETE") {
          const old = payload.old as { protocolo?: string };
          if (old?.protocolo) cache.delete(old.protocolo);
        } else {
          const row = payload.new as unknown as Row;
          upsert(fromRow(row));
        }
        emit();
      },
    )
    .subscribe();
}

function ensureLoaded() {
  if (!isBrowser()) return;
  startRealtime();
  if (loaded || loadingPromise) return;
  loadingPromise = loadAll().finally(() => {
    loadingPromise = null;
  });
}

// Snapshot estável para useSyncExternalStore (mesma referência se nada mudou).
let snapshot: Solicitacao[] = [];
let snapshotVersion = -1;
let cacheVersion = 0;
listeners.add(() => {
  cacheVersion++;
});

function getSnapshot(): Solicitacao[] {
  if (snapshotVersion !== cacheVersion) {
    snapshot = Array.from(cache.values()).sort((a, b) => b.criadaEm - a.criadaEm);
    snapshotVersion = cacheVersion;
  }
  return snapshot;
}

export const solicitacoesStore = {
  list(): Solicitacao[] {
    ensureLoaded();
    return getSnapshot();
  },
  get(protocolo: string): Solicitacao | undefined {
    ensureLoaded();
    return cache.get(protocolo);
  },
  subscribe(l: () => void) {
    ensureLoaded();
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  async refresh() {
    await loadAll();
  },
  async refreshProtocolo(protocolo: string): Promise<boolean> {
    return loadByProtocolo(protocolo);
  },
  async create(
    input: Omit<Solicitacao, "protocolo" | "criadaEm" | "status" | "historico" | "monitor"> & {
      statusInicial?: StatusSolicitacao;
    },
  ): Promise<Solicitacao> {
    // Telefone é obrigatório para qualquer tipo de solicitação.
    const contatoTrim = (input.contato ?? "").trim();
    if (contatoTrim.replace(/\D/g, "").length < 8) {
      throw new Error("Informe um telefone de contato válido (obrigatório).");
    }
    // Gera protocolo no banco
    const { data: protoData, error: protoErr } = await supabase.rpc("next_protocolo");
    if (protoErr || !protoData) throw protoErr ?? new Error("Falha ao gerar protocolo");
    const protocolo = protoData as string;
    const agora = Date.now();
    const status: StatusSolicitacao = input.statusInicial ?? "aguardando";
    const historico: HistoricoEntry[] = [{ em: agora, status }];

    const insertRow = {
      protocolo,
      tipo: input.tipo,
      status,
      prioridade: input.prioridade,
      nome_usuario: input.nomeUsuario ?? null,
      contato: contatoTrim,
      origem_local_id: input.origemLocalId ?? null,
      origem_descricao: input.origemDescricao ?? null,
      origem_lat: input.origemLat ?? null,
      origem_lng: input.origemLng ?? null,
      destino_local_id: input.destinoLocalId ?? null,
      destino_descricao: input.destinoDescricao ?? null,
      necessidades: input.necessidades ?? [],
      observacoes: input.observacoes ?? null,
      numero_pessoas: input.numeroPessoas ?? null,
      veiculo: input.veiculo ?? null,
      responsavel: input.responsavel ?? null,
      observacao_interna: input.observacaoInterna ?? null,
      origem_tipo: input.origemTipo ?? null,
      historico: historico as unknown as never,
    };

    // Não usamos .select() porque visitantes anônimos não têm permissão de SELECT
    // na tabela (RLS restringe leitura à equipe). Como já temos o protocolo gerado
    // pelo RPC, construímos a Solicitacao localmente e deixamos o realtime/
    // loadByProtocolo (SECURITY DEFINER) refrescar depois.
    const { error } = await supabase.from("solicitacoes").insert(insertRow as never);
    if (error) throw error;
    // Notifica a equipe da central por push (fire-and-forget).
    try {
      const { notifyNovaSolicitacao } = await import("@/lib/notify-equipe.functions");
      void notifyNovaSolicitacao({
        data: {
          protocolo,
          tipo: input.tipo as any,
          prioridade: input.prioridade ?? null,
        },
      }).catch((e) => console.warn("[solicitacoes] notifyNovaSolicitacao:", e));
    } catch (e) {
      console.warn("[solicitacoes] notify import:", e);
    }
    const sol: Solicitacao = {
      protocolo,
      tipo: input.tipo,
      criadaEm: agora,
      status,
      prioridade: input.prioridade,
      nomeUsuario: input.nomeUsuario,
      contato: contatoTrim,
      origemLocalId: input.origemLocalId ?? null,
      origemDescricao: input.origemDescricao,
      origemLat: input.origemLat ?? null,
      origemLng: input.origemLng ?? null,
      destinoLocalId: input.destinoLocalId ?? null,
      destinoDescricao: input.destinoDescricao,
      necessidades: input.necessidades ?? [],
      observacoes: input.observacoes,
      monitor: null,
      historico,
      numeroPessoas: input.numeroPessoas ?? null,
      veiculo: input.veiculo ?? null,
      responsavel: input.responsavel ?? null,
      observacaoInterna: null,
      origemTipo: input.origemTipo ?? null,
      origemMarcadaLat: null,
      origemMarcadaLng: null,
    };
    upsert(sol);
    emit();
    return sol;
  },
  async cancelarPublico(protocolo: string) {
    const { error } = await supabase.rpc("cancelar_solicitacao_publica", {
      p_protocolo: protocolo,
    });
    if (error) {
      console.error("[solicitacoes] cancelarPublico:", error);
      throw error;
    }
    await loadByProtocolo(protocolo);
  },
  async marcarCriancaEncontradaPublico(protocolo: string) {
    const { error } = await supabase.rpc("marcar_crianca_encontrada" as never, {
      p_protocolo: protocolo,
    } as never);
    if (error) {
      console.error("[solicitacoes] marcarCriancaEncontradaPublico:", error);
      throw error;
    }
    await loadByProtocolo(protocolo);
  },
  async updateStatus(
    protocolo: string,
    status: StatusSolicitacao,
    monitor?: Monitor | null,
  ) {
    const atual = cache.get(protocolo);
    const monitorFinal = monitor !== undefined ? monitor : atual?.monitor ?? null;
    const novoHist: HistoricoEntry[] = [
      ...(atual?.historico ?? []),
      { em: Date.now(), status, por: monitorFinal?.nome },
    ];
    const patch = {
      status,
      monitor_nome: monitorFinal?.nome ?? null,
      monitor_perfil: monitorFinal?.perfil ?? null,
      historico: novoHist as unknown as never,
    };
    const { data, error } = await supabase
      .from("solicitacoes")
      .update(patch as never)
      .eq("protocolo", protocolo)
      .select("*")
      .single();
    if (error) {
      console.error("[solicitacoes] updateStatus:", error);
      throw error;
    }
    if (data) {
      upsert(fromRow(data as unknown as Row));
      emit();
    }
  },
  async updateTransporte(
    protocolo: string,
    patch: { veiculo?: string | null; responsavel?: string | null; observacaoInterna?: string | null },
  ) {
    const update: Record<string, unknown> = {};
    if ("veiculo" in patch) update.veiculo = patch.veiculo ?? null;
    if ("responsavel" in patch) update.responsavel = patch.responsavel ?? null;
    if ("observacaoInterna" in patch) update.observacao_interna = patch.observacaoInterna ?? null;
    if (Object.keys(update).length === 0) return;
    const { data, error } = await supabase
      .from("solicitacoes")
      .update(update as never)
      .eq("protocolo", protocolo)
      .select("*")
      .single();
    if (error) {
      console.error("[solicitacoes] updateTransporte:", error);
      throw error;
    }
    if (data) {
      upsert(fromRow(data as unknown as Row));
      emit();
    }
  },
  async marcarLocalizacaoEstimada(protocolo: string, lat: number, lng: number) {
    const { data, error } = await supabase
      .from("solicitacoes")
      .update({ origem_marcada_lat: lat, origem_marcada_lng: lng } as never)
      .eq("protocolo", protocolo)
      .select("*")
      .single();
    if (error) {
      console.error("[solicitacoes] marcarLocalizacaoEstimada:", error);
      throw error;
    }
    if (data) {
      upsert(fromRow(data as unknown as Row));
      emit();
    }
  },
};


const EMPTY: Solicitacao[] = [];
const getEmpty = () => EMPTY;

export function useSolicitacoes(): Solicitacao[] {
  return useSyncExternalStore(solicitacoesStore.subscribe, getSnapshot, getEmpty);
}

export function useSolicitacao(protocolo: string | undefined): Solicitacao | undefined {
  // Garante o subscribe (e o load inicial) sempre que o hook é montado.
  const all = useSyncExternalStore(solicitacoesStore.subscribe, getSnapshot, getEmpty);
  useEffect(() => {
    if (protocolo && !cache.has(protocolo)) {
      void loadByProtocolo(protocolo);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [protocolo]);
  if (!protocolo) return undefined;
  return all.find((s) => s.protocolo === protocolo);
}

// --- Sessão do monitor (mantida em localStorage, prototipagem) ---
const KEY_PERFIL = "sbpc.monitor.perfil.v1";
const perfilListeners = new Set<() => void>();
let monitorSnapshot: Monitor | null = null;
let monitorSnapshotLoaded = false;

function readMonitor(): Monitor | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(KEY_PERFIL);
    return raw ? (JSON.parse(raw) as Monitor) : null;
  } catch {
    return null;
  }
}

function refreshMonitorSnapshot() {
  const next = readMonitor();
  const same =
    (next === null && monitorSnapshot === null) ||
    (next !== null &&
      monitorSnapshot !== null &&
      next.nome === monitorSnapshot.nome &&
      next.perfil === monitorSnapshot.perfil);
  if (!same) monitorSnapshot = next;
  monitorSnapshotLoaded = true;
}

function emitPerfil() {
  refreshMonitorSnapshot();
  for (const l of perfilListeners) l();
}

if (isBrowser()) {
  refreshMonitorSnapshot();
  window.addEventListener("storage", (e) => {
    if (e.key === KEY_PERFIL || e.key === null) emitPerfil();
  });
}

export const monitorSessao = {
  get(): Monitor | null {
    if (!monitorSnapshotLoaded) refreshMonitorSnapshot();
    return monitorSnapshot;
  },
  set(m: Monitor | null) {
    if (!isBrowser()) return;
    if (m) localStorage.setItem(KEY_PERFIL, JSON.stringify(m));
    else localStorage.removeItem(KEY_PERFIL);
    emitPerfil();
  },
  subscribe(l: () => void) {
    perfilListeners.add(l);
    return () => {
      perfilListeners.delete(l);
    };
  },
};

export function useMonitorSessao(): Monitor | null {
  return useSyncExternalStore(monitorSessao.subscribe, monitorSessao.get, () => null);
}

export function tipoFromAjudaParam(tipo: string | undefined): TipoAjuda {
  if (tipo === "transporte") return "transporte";
  if (tipo === "emergencia") return "emergencia";
  if (tipo === "crianca_perdida") return "crianca_perdida";
  return "acessibilidade";
}

export function prioridadeFromTipo(tipo: TipoAjuda, necessidades?: string[]): Prioridade {
  if (tipo === "emergencia" || tipo === "crianca_perdida") return "critica";
  if (tipo === "acessibilidade" || tipo === "transporte") return "alta";
  if (necessidades && necessidades.length > 0) return "alta";
  return "normal";
}
