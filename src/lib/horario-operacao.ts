import { useEffect, useState } from "react";

export const MENSAGEM_FORA_HORARIO =
  "O horário de operação da Central de Apoio é das 8 às 20 horas";

/**
 * Suspensão extraordinária: serviços encerrados por orientação da Defesa Civil.
 * Retorno automático em 30/07/2026 às 8h (BRT = 11:00 UTC).
 */
export const SUSPENSAO_ATE_MS = Date.parse("2026-07-30T11:00:00Z");

export const MENSAGEM_SUSPENSAO =
  "Em razão dos fortes ventos, e orientações da Defesa Civil, as atividades estão encerradas no dia de hoje. Nossos serviços retornão amanhã.";

/** true enquanto a suspensão extraordinária estiver vigente. */
export function suspensaoAtiva(d: Date = new Date()): boolean {
  return d.getTime() < SUSPENSAO_ATE_MS;
}

/** Hora (0-23) no fuso de Brasília, independente do fuso do aparelho. */
function horaBRT(d: Date = new Date()): number {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const h = Number(partes.find((p) => p.type === "hour")?.value ?? "0");
  return h % 24;
}

/** true entre 20:00 e 07:59 (BRT) ou durante a suspensão extraordinária. */
export function foraDoHorarioOperacao(d: Date = new Date()): boolean {
  if (suspensaoAtiva(d)) return true;
  const h = horaBRT(d);
  return h >= 20 || h < 8;
}

/** Reavalia periodicamente para virar sozinho às 8h e às 20h. */
export function useForaDoHorario(): boolean {
  const [fora, setFora] = useState(() => foraDoHorarioOperacao());

  useEffect(() => {
    const t = setInterval(() => setFora(foraDoHorarioOperacao()), 15_000);
    setFora(foraDoHorarioOperacao());
    return () => clearInterval(t);
  }, []);

  return fora;
}

/** Reavalia a suspensão extraordinária (para escolher a mensagem exibida). */
export function useSuspensaoAtiva(): boolean {
  const [ativa, setAtiva] = useState(() => suspensaoAtiva());

  useEffect(() => {
    const t = setInterval(() => setAtiva(suspensaoAtiva()), 15_000);
    setAtiva(suspensaoAtiva());
    return () => clearInterval(t);
  }, []);

  return ativa;
}
