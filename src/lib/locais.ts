// Locais do evento — store dinâmica alimentada pela tabela `locais_evento`
// no banco (Lovable Cloud). Mantém a API pública histórica (`LOCAIS`,
// `CATEGORIAS`, `Local`, `CategoriaId`) para preservar os ~15 consumidores
// existentes e adiciona:
//   - `useLocais()` / `useCategorias()` — hooks que re-renderizam quando o
//     snapshot muda (via `useSyncExternalStore`).
//   - `getLocalById(id)` — lookup rápido no snapshot atual.
//   - Novos campos por local: `tipos`, `pontoEmbarqueId`, `geometria`,
//     `ativo`, `localizacaoTexto`.
//
// A inicialização (fetch + realtime) é disparada em `src/routes/__root.tsx`
// via `initLocaisStore()`. Consumidores que iteram `LOCAIS` fora de um
// componente (ex.: helpers, seed) continuam funcionando — só recebem os
// dados depois do primeiro fetch.
import { useSyncExternalStore } from "react";
import {
  Accessibility,
  BedDouble,
  Building2,
  Car,
  Drama,
  FlaskConical,
  HeartPulse,
  MapPin,
  Mic,
  Store,
  Tent,
  Ticket,
  Toilet,
  Trophy,
  Users,
  Utensils,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

// Ícones reconhecidos por nome (usados no campo `icone` de `tipos_local`).
const ICONE_POR_NOME: Record<string, LucideIcon> = {
  Accessibility,
  BedDouble,
  Building2,
  Car,
  Drama,
  FlaskConical,
  HeartPulse,
  MapPin,
  Mic,
  Store,
  Tent,
  Ticket,
  Toilet,
  Trophy,
  Users,
  Utensils,
  Wrench,
};

export function iconeParaCategoria(nome?: string | null): LucideIcon {
  if (!nome) return MapPin;
  return ICONE_POR_NOME[nome] ?? MapPin;
}

// ---------------------------------------------------------------------------
// Tipos públicos (compatíveis com a versão estática anterior)
// ---------------------------------------------------------------------------

export type CategoriaId = string;

export type Categoria = {
  id: CategoriaId;
  label: string;
  Icon: LucideIcon;
  cor: string;
  iconeNome?: string | null;
};

export type PontoGeometria = { x: number; y: number };

export type Local = {
  /** UUID no banco. */
  id: string;
  /** Slug legado (compatibilidade com QR codes existentes). */
  slugLegado?: string | null;
  numeroMapa?: string;
  nome: string;
  sigla?: string;
  /** Categoria principal (= primeiro tipo). Mantido por compat. */
  categoria: CategoriaId;
  /** Todos os tipos vinculados ao local. */
  tipos: CategoriaId[];
  descricao: string;
  referencia: string;
  acessibilidade: string;
  localizacaoTexto?: string;
  palavrasChave?: string[];
  /** Posição percentual (0–100) derivada de `geometria` (ponto único ou centroide). */
  x: number;
  y: number;
  /** Lista de vértices (%x,%y) — 1 ponto = local pontual; ≥ 3 = polígono. */
  geometria: PontoGeometria[];
  latitude?: number | null;
  longitude?: number | null;
  /** UUID do local do tipo `ponto_embarque` mais próximo. */
  pontoEmbarqueId?: string | null;
  ativo: boolean;
  /** Se true, aparece no seletor de origem/destino da Solicitação de Transporte Acessível. */
  listarEmTransporte: boolean;
};


// ---------------------------------------------------------------------------
// Snapshots mutáveis (compat com consumidores que fazem `import { LOCAIS }`)
// ---------------------------------------------------------------------------

export const LOCAIS: Local[] = [];
export const CATEGORIAS: Categoria[] = [];

let locaisSnap: Local[] = LOCAIS;
let categoriasSnap: Categoria[] = CATEGORIAS;
const listenersLocais = new Set<() => void>();
const listenersCategorias = new Set<() => void>();

function emitLocais() {
  for (const fn of listenersLocais) fn();
}
function emitCategorias() {
  for (const fn of listenersCategorias) fn();
}

function replaceInPlace<T>(target: T[], next: T[]) {
  target.length = 0;
  for (const item of next) target.push(item);
}

// ---------------------------------------------------------------------------
// Fetch inicial + realtime
// ---------------------------------------------------------------------------

type TipoRow = {
  id: string;
  slug: string;
  label: string;
  icone: string | null;
  cor: string | null;
};

type LocalRow = {
  id: string;
  slug_legado: string | null;
  nome: string;
  sigla: string | null;
  numero_mapa: string | null;
  localizacao_texto: string | null;
  observacoes: string | null;
  referencia: string | null;
  acessibilidade: string | null;
  geometria: PontoGeometria[] | null;
  latitude: number | null;
  longitude: number | null;
  ponto_embarque_id: string | null;
  ativo: boolean;
  listar_em_transporte: boolean;
  locais_evento_tipos: { tipo_id: string }[] | null;
};

function centroide(geometria: PontoGeometria[]): { x: number; y: number } {
  if (!Array.isArray(geometria) || geometria.length === 0) return { x: 50, y: 50 };
  if (geometria.length === 1) return { x: geometria[0].x, y: geometria[0].y };
  const somaX = geometria.reduce((s, p) => s + p.x, 0);
  const somaY = geometria.reduce((s, p) => s + p.y, 0);
  return { x: somaX / geometria.length, y: somaY / geometria.length };
}

function normalizarLocal(row: LocalRow, tiposIndex: Map<string, string>): Local {
  const geometria = Array.isArray(row.geometria) ? row.geometria : [];
  const { x, y } = centroide(geometria);
  const tiposVinculados = (row.locais_evento_tipos ?? [])
    .map((v) => tiposIndex.get(v.tipo_id))
    .filter((s): s is string => Boolean(s));
  return {
    id: row.id,
    slugLegado: row.slug_legado,
    numeroMapa: row.numero_mapa ?? undefined,
    nome: row.nome,
    sigla: row.sigla ?? undefined,
    categoria: tiposVinculados[0] ?? "servicos",
    tipos: tiposVinculados,
    descricao: row.observacoes ?? "",
    referencia: row.referencia ?? row.localizacao_texto ?? "",
    acessibilidade: row.acessibilidade ?? "",
    localizacaoTexto: row.localizacao_texto ?? undefined,
    x,
    y,
    geometria,
    latitude: row.latitude,
    longitude: row.longitude,
    pontoEmbarqueId: row.ponto_embarque_id,
    ativo: row.ativo,
    listarEmTransporte: row.listar_em_transporte ?? false,
  };
}


function normalizarCategoria(row: TipoRow): Categoria {
  return {
    id: row.slug,
    label: row.label,
    Icon: iconeParaCategoria(row.icone),
    cor: row.cor ?? "#334155",
    iconeNome: row.icone,
  };
}

let carregando: Promise<void> | null = null;
let carregado = false;

export async function recarregarLocais(): Promise<void> {
  if (carregando) return carregando;
  carregando = (async () => {
    try {
      const [tiposRes, locaisRes] = await Promise.all([
        supabase.from("tipos_local").select("id, slug, label, icone, cor").order("label"),
        supabase
          .from("locais_evento")
          .select(
            "id, slug_legado, nome, sigla, numero_mapa, localizacao_texto, observacoes, referencia, acessibilidade, geometria, latitude, longitude, ponto_embarque_id, ativo, listar_em_transporte, locais_evento_tipos ( tipo_id )",
          )

          .order("nome"),
      ]);
      if (tiposRes.error) throw tiposRes.error;
      if (locaisRes.error) throw locaisRes.error;

      const tipos = (tiposRes.data ?? []) as TipoRow[];
      const tiposIndex = new Map(tipos.map((t) => [t.id, t.slug]));

      const novasCategorias = tipos.map(normalizarCategoria);
      const novosLocais = (locaisRes.data as unknown as LocalRow[] | null ?? [])
        .map((r) => normalizarLocal(r, tiposIndex));

      replaceInPlace(CATEGORIAS, novasCategorias);
      replaceInPlace(LOCAIS, novosLocais);
      categoriasSnap = [...CATEGORIAS];
      locaisSnap = [...LOCAIS];
      carregado = true;
      emitCategorias();
      emitLocais();
    } catch (err) {
      console.error("[locais] falha ao carregar", err);
    } finally {
      carregando = null;
    }
  })();
  return carregando;
}


let realtimeIniciado = false;

export function initLocaisStore() {
  if (typeof window === "undefined") return;
  if (!carregado && !carregando) void recarregarLocais();
  if (realtimeIniciado) return;
  realtimeIniciado = true;
  const canal = supabase
    .channel("locais-rt")
    .on(
      "postgres_changes" as never,
      { event: "*", schema: "public", table: "locais_evento" },
      () => void recarregarLocais(),
    )
    .on(
      "postgres_changes" as never,
      { event: "*", schema: "public", table: "locais_evento_tipos" },
      () => void recarregarLocais(),
    )
    .on(
      "postgres_changes" as never,
      { event: "*", schema: "public", table: "tipos_local" },
      () => void recarregarLocais(),
    );
  canal.subscribe();
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

function subscribeLocais(fn: () => void) {
  listenersLocais.add(fn);
  if (!carregado) void recarregarLocais();
  return () => {
    listenersLocais.delete(fn);
  };
}
function subscribeCategorias(fn: () => void) {
  listenersCategorias.add(fn);
  if (!carregado) void recarregarLocais();
  return () => {
    listenersCategorias.delete(fn);
  };
}


export function useLocais(): Local[] {
  return useSyncExternalStore(
    subscribeLocais,
    () => locaisSnap,
    () => locaisSnap,
  );
}

export function useCategorias(): Categoria[] {
  return useSyncExternalStore(
    subscribeCategorias,
    () => categoriasSnap,
    () => categoriasSnap,
  );
}

/**
 * Hook para consumidores que já usam `LOCAIS` diretamente no render.
 * Faz apenas assinatura — não precisa capturar o retorno.
 */
export function useLocaisSubscription(): void {
  useLocais();
  useCategorias();
}

export function getLocalById(id: string | null | undefined): Local | undefined {
  if (!id) return undefined;
  return locaisSnap.find((l) => l.id === id || l.slugLegado === id);
}

export function getPontosDeEmbarque(): Local[] {
  return locaisSnap.filter((l) => l.tipos.includes("ponto_embarque"));
}
