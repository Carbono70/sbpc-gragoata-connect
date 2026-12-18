// Prototipagem: monitores cadastrados ficam em localStorage do dispositivo.
// (A lista de locais foi migrada para o banco — ver src/lib/locais.ts e
// src/components/LocaisEventoAdmin.tsx.)
import { useSyncExternalStore } from "react";
import {
  Accessibility,
  HeartPulse,
  Shield,
  type LucideIcon,
} from "lucide-react";

const KEY_MONITORES = "sbpc.admin.monitores.v1";

function isBrowser() {
  return typeof window !== "undefined";
}

// ============= MONITORES =============
export type TipoMonitor = "acessibilidade" | "coordenacao" | "saude";
export type StatusMonitor = "disponivel" | "em_atendimento" | "pausado" | "indisponivel";

export type MonitorCadastrado = {
  id: string;
  nome: string;
  tipo: TipoMonitor;
  status: StatusMonitor;
  localAproximado?: string;
};

export const TIPO_MONITOR_META: Record<TipoMonitor, { label: string; Icon: LucideIcon; cls: string }> = {
  acessibilidade: { label: "Acessibilidade", Icon: Accessibility, cls: "bg-accent/15 border-accent/40" },
  coordenacao: { label: "Coordenação", Icon: Shield, cls: "bg-warning/15 border-warning/40" },
  saude: { label: "Saúde / Emergência", Icon: HeartPulse, cls: "bg-destructive/10 border-destructive/40" },
};

export const STATUS_MONITOR_META: Record<StatusMonitor, { label: string; cls: string; dot: string }> = {
  disponivel: { label: "Disponível", cls: "bg-success/15 border-success/40", dot: "bg-success" },
  em_atendimento: { label: "Em atendimento", cls: "bg-primary/10 border-primary/30", dot: "bg-primary" },
  pausado: { label: "Pausado", cls: "bg-warning/15 border-warning/40", dot: "bg-warning" },
  indisponivel: { label: "Indisponível", cls: "bg-muted border-border", dot: "bg-muted-foreground" },
};

let monitoresSnap: MonitorCadastrado[] = readMonitores();
const monitoresListeners = new Set<() => void>();

function readMonitores(): MonitorCadastrado[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(KEY_MONITORES);
    return raw ? (JSON.parse(raw) as MonitorCadastrado[]) : [];
  } catch {
    return [];
  }
}

function persistMonitores() {
  if (!isBrowser()) return;
  localStorage.setItem(KEY_MONITORES, JSON.stringify(monitoresSnap));
}

function emitMonitores() {
  for (const fn of monitoresListeners) fn();
}

export const monitoresStore = {
  list() {
    return monitoresSnap;
  },
  subscribe(fn: () => void) {
    monitoresListeners.add(fn);
    return () => {
      monitoresListeners.delete(fn);
    };
  },
  criar(input: Omit<MonitorCadastrado, "id">) {
    const novo: MonitorCadastrado = { id: `m-${Date.now()}`, ...input };
    monitoresSnap = [...monitoresSnap, novo];
    persistMonitores();
    emitMonitores();
    return novo;
  },
  atualizar(id: string, patch: Partial<Omit<MonitorCadastrado, "id">>) {
    monitoresSnap = monitoresSnap.map((m) => (m.id === id ? { ...m, ...patch } : m));
    persistMonitores();
    emitMonitores();
  },
  remover(id: string) {
    monitoresSnap = monitoresSnap.filter((m) => m.id !== id);
    persistMonitores();
    emitMonitores();
  },
};

export function useMonitores(): MonitorCadastrado[] {
  return useSyncExternalStore(monitoresStore.subscribe, monitoresStore.list, () => []);
}
