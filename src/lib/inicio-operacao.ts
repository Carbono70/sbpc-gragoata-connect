import { useEffect, useState } from "react";

// Início da operação: 27/07/2026 08:00 BRT (= 11:00 UTC)
export const INICIO_OPERACAO = Date.UTC(2026, 6, 27, 11, 0, 0);

/**
 * Retorna true quando a operação já começou (a partir de 27/07 às 8h BRT).
 * Antes disso, agenda automaticamente a virada — sem precisar recarregar.
 */
export function useOperacaoAtiva(): boolean {
  const [ativa, setAtiva] = useState(() => Date.now() >= INICIO_OPERACAO);

  useEffect(() => {
    if (ativa) return;
    const ms = INICIO_OPERACAO - Date.now();
    if (ms <= 0) {
      setAtiva(true);
      return;
    }
    // setTimeout tem limite de ~24,8 dias; reavalia periodicamente se for maior.
    const delay = Math.min(ms, 60_000);
    const t = setTimeout(() => setAtiva(Date.now() >= INICIO_OPERACAO), delay);
    return () => clearTimeout(t);
  }, [ativa]);

  return ativa;
}
