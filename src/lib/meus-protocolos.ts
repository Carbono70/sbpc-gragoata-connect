// Lista de protocolos criados neste dispositivo (localStorage).
import { useSyncExternalStore } from "react";
import type { TipoAjuda } from "@/lib/solicitacoes";

const KEY = "sbpc.meus-protocolos.v1";
const MAX = 50;

export type MeuProtocolo = {
  protocolo: string;
  tipo: TipoAjuda;
  criadaEm: number;
};

const listeners = new Set<() => void>();
let snapshot: MeuProtocolo[] = [];
let snapshotLoaded = false;

function isBrowser() {
  return typeof window !== "undefined";
}

function read(): MeuProtocolo[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is MeuProtocolo =>
        x && typeof x.protocolo === "string" && typeof x.tipo === "string" && typeof x.criadaEm === "number",
    );
  } catch {
    return [];
  }
}

function write(list: MeuProtocolo[]) {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* ignore quota */
  }
}

function refresh() {
  snapshot = read().sort((a, b) => b.criadaEm - a.criadaEm);
  snapshotLoaded = true;
  for (const l of listeners) l();
}

if (isBrowser()) {
  refresh();
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) refresh();
  });
}

export function addProtocolo(entry: MeuProtocolo) {
  if (!isBrowser()) return;
  const cur = read().filter((x) => x.protocolo !== entry.protocolo);
  const next = [entry, ...cur].slice(0, MAX);
  write(next);
  refresh();
}

export function removeProtocolo(protocolo: string) {
  if (!isBrowser()) return;
  const next = read().filter((x) => x.protocolo !== protocolo);
  write(next);
  refresh();
}

export function listProtocolos(): MeuProtocolo[] {
  if (!snapshotLoaded) refresh();
  return snapshot;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const EMPTY: MeuProtocolo[] = [];
function getServerSnapshot() {
  return EMPTY;
}

export function useMeusProtocolos(): MeuProtocolo[] {
  return useSyncExternalStore(subscribe, listProtocolos, getServerSnapshot);
}

export function normalizarProtocolo(input: string): string | null {
  const s = input.trim().toUpperCase().replace(/\s+/g, "");
  if (!s) return null;
  // Aceita: "7", "0007", "SBPC-7", "SBPC0007", "sbpc-0007"
  const m = s.match(/^(?:SBPC[-]?)?(\d{1,6})$/);
  if (!m) return null;
  const n = m[1].padStart(4, "0");
  return `SBPC-${n}`;
}
