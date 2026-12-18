// Pequeno store de "origem do usuário" compartilhado entre rotas.
// Combina:
//  - localId vindo de QR code (?qcode=...) ou seleção manual
//  - coordenadas (geolocation) quando o usuário autoriza
//
// O estado é persistido em localStorage (validade de 12h) para que a
// localização lida de um QR code sobreviva a reloads e a abertura de
// novas abas — ela é o default de qualquer chamado iniciado depois.
//
// Usa useSyncExternalStore para funcionar em SSR sem warnings.
import { useEffect, useSyncExternalStore } from "react";
import { qrcodeIdFromSearchString } from "./qr-parse";

export type OrigemFonte = "qrcode" | "manual" | "geolocation" | null;

export type OrigemState = {
  localId: string | null;
  descricaoManual: string;
  lat: number | null;
  lng: number | null;
  precisaoMetros: number | null;
  fonte: OrigemFonte;
  /** Número do último QR code lido, quando houver. */
  qrcodeid: number | null;
  /** Nome do ponto do último QR code lido, quando houver. */
  qrNome: string | null;
  /** local_id do último QR code lido (mantido mesmo se a origem mudar). */
  qrLocalId: string | null;
  qrLat: number | null;
  qrLng: number | null;
  /** Número lido na URL que NÃO está cadastrado pela equipe (ou inativo). */
  qrDesconhecido: number | null;
  /** QR code da URL ainda sendo resolvido no servidor. */
  qrPendente: number | null;
  /** Falha ao resolver o QR code da URL. */
  qrErro: number | null;
};


const initial: OrigemState = {
  localId: null,
  descricaoManual: "",
  lat: null,
  lng: null,
  precisaoMetros: null,
  fonte: null,
  qrcodeid: null,
  qrNome: null,
  qrLocalId: null,
  qrLat: null,
  qrLng: null,
  qrDesconhecido: null,
  qrPendente: null,
  qrErro: null,
};

const STORAGE_KEY = "sbpc.origem.v1";
const TTL_MS = 12 * 60 * 60 * 1000;

let state: OrigemState = initial;
let hydrated = false;
/**
 * Trava de hidratação: quando a URL traz `?qcode=`, o QR code é a fonte de
 * verdade e a localização guardada em localStorage NUNCA pode ser aplicada
 * (nem temporariamente), sob pena de o app abrir com o ponto anterior.
 */
let qrLock = false;
let qrcodeAtivo: number | null = null;
let qrcodeAtivoFonte: "url" | "scanner" | null = null;
const listeners = new Set<() => void>();


function emit() {
  for (const l of listeners) l();
}

function removePersistido() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignora (modo privado / cota)
  }
}

function devePersistir(next: OrigemState): boolean {
  if (next.qrPendente !== null || next.qrErro !== null || next.qrDesconhecido !== null) {
    return false;
  }

  const qcodeUrl = qcodeDaUrl();
  if (qcodeUrl !== null) {
    return next.fonte === "qrcode" && next.qrcodeid === qcodeUrl;
  }

  return true;
}

function persist() {
  if (typeof window === "undefined") return;
  if (!devePersistir(state)) {
    removePersistido();
    return;
  }
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ em: Date.now(), state }),
    );
  } catch {
    // ignora (modo privado / cota)
  }
}

function ativarQr(qrcodeid: number, fonte: "url" | "scanner") {
  qrLock = true;
  hydrated = true;
  qrcodeAtivo = qrcodeid;
  qrcodeAtivoFonte = fonte;

  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { state?: Partial<OrigemState> };
    if (parsed.state?.qrcodeid !== qrcodeid || parsed.state.fonte !== "qrcode") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    removePersistido();
  }
}

function qrAtualCorresponde(qrcodeid: number): boolean {
  const qcodeUrl = qcodeDaUrl();
  if (qcodeUrl !== null && qrcodeAtivoFonte !== "scanner") return qcodeUrl === qrcodeid;
  if (qrcodeAtivo !== null) return qrcodeAtivo === qrcodeid;
  return true;
}

function set(next: OrigemState) {
  state = next;
  persist();
  emit();
}

/** Lê `?qcode=` (ou `?qrcodeid=` legado) direto da URL atual. */
function qcodeDaUrl(): number | null {
  if (typeof window === "undefined") return null;
  return qrcodeIdFromSearchString(window.location.search);
}

/** Reidrata do localStorage (idempotente, só no cliente). */
export function hydrateOrigem() {
  if (typeof window === "undefined") return;

  // Blindagem independente da ordem de execução dos módulos/render:
  // se a URL traz um QR code, ele é a fonte de verdade e deve ser lido do
  // banco no cliente. Não reaproveitamos localStorage nem mesmo para o mesmo
  // número, para evitar qualquer cache/persistência indevida.
  const qcodeUrl = qcodeDaUrl();

  if (qcodeUrl !== null) {
    ativarQr(qcodeUrl, "url");

    if (state.qrcodeid === qcodeUrl && state.fonte === "qrcode") return;
    if (state.qrPendente === qcodeUrl) return;

    set({ ...initial, qrPendente: qcodeUrl });
    return;
  }

  if (hydrated || qrLock) return;
  hydrated = true;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { em?: number; state?: Partial<OrigemState> };
    if (!parsed?.state) return;
    if (!parsed.em || Date.now() - parsed.em > TTL_MS) {
      window.localStorage.removeItem(STORAGE_KEY);
      return;
    }
    // Só aplica se ainda estamos no estado inicial (não sobrescreve o que
    // a URL (?qcode=) já resolveu nesta navegação).
    if (state !== initial) return;
    state = { ...initial, ...parsed.state };
    emit();
  } catch {
    // ignora
  }
}


export const origemStore = {
  get(): OrigemState {
    return state;
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  setLocalFromQR(localId: string) {
    set({
      ...state,
      localId,
      fonte: "qrcode",
      qrLocalId: localId,
    });
  },
  /**
   * Registra o ponto de QR code EXATAMENTE como cadastrado pela equipe.
   * O cadastro é a fonte de verdade: nome, local vinculado e coordenadas
   * substituem qualquer valor anterior (inclusive GPS).
   */
  setFromQrPonto(ponto: {
    local_id: string | null;
    lat: number | null;
    lng: number | null;
    nome?: string | null;
    qrcodeid?: number | null;
  }): boolean {
    const qrcodeid = ponto.qrcodeid ?? null;
    if (qrcodeid !== null) {
      if (!qrAtualCorresponde(qrcodeid)) return false;
      if (qrcodeAtivo === null) {
        qrcodeAtivo = qrcodeid;
        qrcodeAtivoFonte = qcodeDaUrl() === qrcodeid ? "url" : "scanner";
      }
    }
    set({
      ...state,
      localId: ponto.local_id,
      descricaoManual: ponto.nome ?? "",
      lat: ponto.lat,
      lng: ponto.lng,
      precisaoMetros: null,
      fonte: "qrcode",
      qrcodeid,
      qrNome: ponto.nome ?? null,
      qrLocalId: ponto.local_id,
      qrLat: ponto.lat,
      qrLng: ponto.lng,
      qrDesconhecido: null,
      qrPendente: null,
      qrErro: null,
    });
    return true;
  },
  /**
   * A URL trouxe `?qcode=N`: o ponto ainda será resolvido no servidor.
   * Descarta imediatamente qualquer localização anterior (inclusive a
   * reidratada do localStorage) para o app nunca exibir o QR code anterior.
   */
  setQrPendente(qrcodeid: number, fonte: "url" | "scanner" = "url") {
    ativarQr(qrcodeid, fonte);
    if (state.qrPendente === qrcodeid) return;
    if (fonte !== "url" && state.qrcodeid === qrcodeid && state.fonte === "qrcode") return;
    set({
      ...initial,
      qrPendente: qrcodeid,
    });
  },
  /** Número de QR code lido que não está cadastrado (ou está inativo). */
  setQrDesconhecido(qrcodeid: number) {
    if (!qrAtualCorresponde(qrcodeid)) return;
    set({ ...initial, qrDesconhecido: qrcodeid });
  },
  /** Falha (rede/servidor) ao resolver o QR code da URL. */
  setQrErro(qrcodeid: number) {
    if (!qrAtualCorresponde(qrcodeid)) return;
    set({ ...initial, qrErro: qrcodeid });
  },

  isQrAtual(qrcodeid: number): boolean {
    return qrAtualCorresponde(qrcodeid);
  },


  /** Volta a usar o último QR code lido como origem ativa. */
  usarUltimoQr() {
    if (!state.qrLocalId && state.qrLat == null && !state.qrNome) return;
    set({
      ...state,
      localId: state.qrLocalId,
      descricaoManual: state.qrNome ?? "",
      lat: state.qrLat,
      lng: state.qrLng,
      precisaoMetros: null,
      fonte: "qrcode",
    });
  },
  setLocalManual(localId: string | null, descricao: string) {
    set({
      ...state,
      localId,
      descricaoManual: descricao,
      lat: null,
      lng: null,
      precisaoMetros: null,
      fonte: "manual",
    });
  },
  setCoords(lat: number, lng: number, precisao: number | null) {
    set({
      ...state,
      localId: null,
      descricaoManual: "",
      lat,
      lng,
      precisaoMetros: precisao,
      fonte: "geolocation",
    });
  },
  clear() {
    state = initial;
    qrLock = false;
    qrcodeAtivo = null;
    qrcodeAtivoFonte = null;
    removePersistido();
    emit();
  },
};

export function useOrigem(): OrigemState {
  useEffect(() => {
    hydrateOrigem();
  }, []);
  return useSyncExternalStore(
    origemStore.subscribe,
    origemStore.get,
    () => initial,
  );
}

/** Deriva o tipo de origem a ser gravado na solicitação (gps/local/qr/descricao). */
export function computeOrigemTipo(
  o: OrigemState,
): "gps" | "local" | "qr" | "descricao" | null {
  if (o.fonte === "qrcode") return "qr";
  if (o.localId) return "local";
  if (o.lat != null && o.lng != null) return "gps";
  if ((o.descricaoManual ?? "").trim()) return "descricao";
  return null;
}

/** Há um QR code lido anteriormente disponível como alternativa? */
export function temUltimoQr(o: OrigemState): boolean {
  return !!(o.qrLocalId || o.qrNome || o.qrLat != null);
}

/**
 * Dados do último QR code lido, **como cadastrados pela equipe**.
 * Não depende da lista de locais do evento (que carrega de forma assíncrona),
 * portanto está disponível já no primeiro render dos formulários.
 */
export type QrAtivo = {
  qrcodeid: number | null;
  nome: string | null;
  localId: string | null;
  lat: number | null;
  lng: number | null;
};

export function qrAtivo(o: OrigemState): QrAtivo | null {
  if (!temUltimoQr(o)) return null;
  return {
    qrcodeid: o.qrcodeid,
    nome: o.qrNome,
    localId: o.qrLocalId,
    lat: o.qrLat,
    lng: o.qrLng,
  };
}

/** Rótulo do ponto do QR code: nome cadastrado + local do evento, quando houver. */
function normalizaNome(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function rotuloQr(qr: QrAtivo | null, nomeLocal?: string | null): string {
  if (!qr) return "";
  const nome = qr.nome?.trim() ?? "";
  const local = nomeLocal?.trim() ?? "";
  const base = nome || local || `QR code ${qr.qrcodeid ?? ""}`.trim();
  if (!nome || !local) return base;
  const a = normalizaNome(nome);
  const b = normalizaNome(local);
  // Evita repetir o local quando o nome do ponto já o contém (ou vice-versa).
  if (a === b || a.includes(b) || b.includes(a)) return base;
  return `${base} (${local})`;
}


export type PrecisaoQualidade = "alta" | "media" | "baixa" | "desconhecida";

/**
 * Classifica a precisão do GPS (em metros) para exibição ao usuário.
 * Alta: até 20 m · Média: 21 a 75 m · Baixa: acima de 75 m.
 */
export function classificarPrecisao(metros: number | null | undefined): {
  qualidade: PrecisaoQualidade;
  rotulo: string;
  classe: string;
} {
  if (metros == null || !Number.isFinite(metros)) {
    return { qualidade: "desconhecida", rotulo: "não informada", classe: "text-muted-foreground" };
  }
  if (metros <= 20) return { qualidade: "alta", rotulo: "alta", classe: "text-success" };
  if (metros <= 75) return { qualidade: "media", rotulo: "média", classe: "text-warning-foreground" };
  return { qualidade: "baixa", rotulo: "baixa", classe: "text-destructive" };
}
