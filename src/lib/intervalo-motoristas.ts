import { useEffect, useState } from "react";

export const MENSAGEM_INTERVALO_MOTORISTAS =
  "Intervalo dos motoristas - serviço retorna às 12:30";

/** Minutos desde a meia-noite no fuso de Brasília (independe do fuso do aparelho). */
function minutosBRT(d: Date = new Date()): number {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const h = Number(partes.find((p) => p.type === "hour")?.value ?? "0");
  const m = Number(partes.find((p) => p.type === "minute")?.value ?? "0");
  return (h % 24) * 60 + m;
}

/** true entre 12:00 e 12:29 (BRT) — intervalo diário dos motoristas. */
export function emIntervaloMotoristas(d: Date = new Date()): boolean {
  const min = minutosBRT(d);
  return min >= 12 * 60 && min < 12 * 60 + 30;
}

export function useIntervaloMotoristas(): boolean {
  const [ativo, setAtivo] = useState(() => emIntervaloMotoristas());

  useEffect(() => {
    const t = setInterval(() => setAtivo(emIntervaloMotoristas()), 15_000);
    setAtivo(emIntervaloMotoristas());
    return () => clearInterval(t);
  }, []);

  return ativo;
}
