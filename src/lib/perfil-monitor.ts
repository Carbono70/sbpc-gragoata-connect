/**
 * Deriva o tipo de monitor adequado a partir das necessidades registradas na
 * solicitação de acessibilidade (regra descrita no Manual do Operador).
 *
 * - Libras / surdez  -> monitor de Libras
 * - Apoio de cuidador -> monitor cuidador
 * - Demais casos      -> monitor de acessibilidade
 */
export type PerfilMonitor = "monitor_libras" | "monitor_cuidador" | "monitor_acessibilidade";

export function perfilMonitorSugerido(necessidades?: string[] | null): PerfilMonitor {
  const txt = (necessidades ?? []).join(" | ").toLowerCase();
  if (/libras|surdez|surda|surdo|auditiv/.test(txt)) return "monitor_libras";
  if (/cuidador/.test(txt)) return "monitor_cuidador";
  return "monitor_acessibilidade";
}

/** Papéis aceitos para cada perfil de monitor (inclui o papel legado "monitor"). */
export function papeisDoPerfilMonitor(perfil: PerfilMonitor): string[] {
  if (perfil === "monitor_libras") return ["monitor_libras"];
  if (perfil === "monitor_cuidador") return ["monitor_cuidador"];
  return ["monitor_acessibilidade", "monitor"];
}

export const LABEL_PERFIL_MONITOR: Record<PerfilMonitor, string> = {
  monitor_libras: "Monitor de Libras",
  monitor_cuidador: "Monitor cuidador",
  monitor_acessibilidade: "Monitor de acessibilidade",
};
