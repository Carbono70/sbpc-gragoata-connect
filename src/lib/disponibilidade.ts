import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  MENSAGEM_FORA_HORARIO,
  MENSAGEM_SUSPENSAO,
  foraDoHorarioOperacao,
  suspensaoAtiva,
} from "@/lib/horario-operacao";
import {
  MENSAGEM_INTERVALO_MOTORISTAS,
  emIntervaloMotoristas,
} from "@/lib/intervalo-motoristas";

export type ServicoDisponibilidade =
  | "transporte"
  | "acessibilidade"
  | "emergencia_medica"
  | "crianca_perdida";

export type EscopoRegra = "todos" | ServicoDisponibilidade;

export const SERVICOS: { value: ServicoDisponibilidade; label: string }[] = [
  { value: "transporte", label: "Transporte acessível" },
  { value: "acessibilidade", label: "Apoio à acessibilidade" },
  { value: "emergencia_medica", label: "Emergência médica" },
  { value: "crianca_perdida", label: "Criança perdida" },
];

export const ESCOPOS: { value: EscopoRegra; label: string }[] = [
  { value: "todos", label: "Todos os serviços" },
  ...SERVICOS,
];

export interface RegraDisponibilidade {
  id: string;
  ativa: boolean;
  escopo: EscopoRegra;
  tipo: "periodica" | "esporadica";
  hora_inicio: number | null;
  hora_fim: number | null;
  dias_semana: number[] | null;
  inicio_em: string | null;
  fim_em: string | null;
  mensagem: string;
  prioridade: number;
  criada_em: string;
  atualizada_em: string;
}

export const DIAS_SEMANA = [
  { value: 0, label: "Dom" },
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
];

/** Minutos desde a meia-noite, no fuso de Brasília. */
export function minutosBRT(d: Date = new Date()): number {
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

/** Dia da semana (0=domingo) no fuso de Brasília. */
function diaSemanaBRT(d: Date = new Date()): number {
  const nome = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
  }).format(d);
  const mapa: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return mapa[nome] ?? 0;
}

export function formatarMinutos(min: number | null | undefined): string {
  if (min == null) return "--:--";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function parseHoraParaMinutos(valor: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(valor.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** Descrição legível da janela de uma regra. */
export function descreverRegra(r: RegraDisponibilidade): string {
  if (r.tipo === "periodica") {
    const dias =
      r.dias_semana && r.dias_semana.length > 0 && r.dias_semana.length < 7
        ? ` (${r.dias_semana
            .map((d) => DIAS_SEMANA.find((x) => x.value === d)?.label ?? d)
            .join(", ")})`
        : " (todos os dias)";
    return `Indisponível das ${formatarMinutos(r.hora_inicio)} às ${formatarMinutos(r.hora_fim)}${dias}`;
  }
  const fmt = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleString("pt-BR", {
          timeZone: "America/Sao_Paulo",
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "—";
  return `Indisponível de ${fmt(r.inicio_em)} até ${fmt(r.fim_em)}`;
}

/** true se a regra está vigente no instante informado. */
export function regraVigente(r: RegraDisponibilidade, d: Date = new Date()): boolean {
  if (!r.ativa) return false;

  if (r.tipo === "esporadica") {
    const t = d.getTime();
    const ini = r.inicio_em ? Date.parse(r.inicio_em) : -Infinity;
    const fim = r.fim_em ? Date.parse(r.fim_em) : Infinity;
    return t >= ini && t < fim;
  }

  if (r.hora_inicio == null || r.hora_fim == null) return false;

  const min = minutosBRT(d);
  const dentro =
    r.hora_inicio <= r.hora_fim
      ? min >= r.hora_inicio && min < r.hora_fim
      : min >= r.hora_inicio || min < r.hora_fim; // janela que cruza a meia-noite

  if (!dentro) return false;

  if (r.dias_semana && r.dias_semana.length > 0 && r.dias_semana.length < 7) {
    // Para janelas que cruzam a meia-noite, o dia de referência é o do início.
    const cruzaMeiaNoite = r.hora_inicio > r.hora_fim;
    const ref =
      cruzaMeiaNoite && min < r.hora_fim
        ? new Date(d.getTime() - 24 * 60 * 60 * 1000)
        : d;
    if (!r.dias_semana.includes(diaSemanaBRT(ref))) return false;
  }

  return true;
}

export interface EstadoDisponibilidade {
  bloqueado: boolean;
  mensagem: string | null;
  regra: RegraDisponibilidade | null;
}

/** Avalia as regras para um serviço: escopo específico vence o escopo "todos". */
export function avaliarRegras(
  regras: RegraDisponibilidade[],
  servico: ServicoDisponibilidade,
  d: Date = new Date(),
): EstadoDisponibilidade {
  const vigentes = regras.filter(
    (r) => (r.escopo === servico || r.escopo === "todos") && regraVigente(r, d),
  );
  if (vigentes.length === 0) return { bloqueado: false, mensagem: null, regra: null };

  vigentes.sort((a, b) => {
    const espA = a.escopo === "todos" ? 0 : 1;
    const espB = b.escopo === "todos" ? 0 : 1;
    if (espA !== espB) return espB - espA;
    if (a.prioridade !== b.prioridade) return b.prioridade - a.prioridade;
    return Date.parse(b.atualizada_em) - Date.parse(a.atualizada_em);
  });

  const regra = vigentes[0];
  return { bloqueado: true, mensagem: regra.mensagem, regra };
}

/** Comportamento herdado, usado enquanto as regras não carregam ou se não houver nenhuma. */
export function fallbackHardcoded(
  servico: ServicoDisponibilidade,
  d: Date = new Date(),
): EstadoDisponibilidade {
  if (suspensaoAtiva(d)) {
    return { bloqueado: true, mensagem: MENSAGEM_SUSPENSAO, regra: null };
  }
  if (foraDoHorarioOperacao(d)) {
    return { bloqueado: true, mensagem: MENSAGEM_FORA_HORARIO, regra: null };
  }
  if (servico === "transporte" && emIntervaloMotoristas(d)) {
    return { bloqueado: true, mensagem: MENSAGEM_INTERVALO_MOTORISTAS, regra: null };
  }
  return { bloqueado: false, mensagem: null, regra: null };
}

export async function carregarRegras(): Promise<RegraDisponibilidade[]> {
  const { data, error } = await supabase
    .from("disponibilidade_regras")
    .select("*")
    .order("prioridade", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as RegraDisponibilidade[];
}

export const regrasQueryKey = ["disponibilidade_regras"] as const;

export function useRegrasDisponibilidade() {
  return useQuery({
    queryKey: regrasQueryKey,
    queryFn: carregarRegras,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

/** Relógio compartilhado que avança a cada 15s para reavaliar as janelas. */
function useTick(intervalo = 15_000): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), intervalo);
    return () => clearInterval(t);
  }, [intervalo]);
  return agora;
}

/**
 * Estado de disponibilidade de um serviço, considerando as regras cadastradas
 * pelo administrador. Enquanto as regras não carregam (ou se não houver
 * nenhuma), mantém o comportamento antigo dos temporizadores fixos.
 */
export function useDisponibilidade(
  servico: ServicoDisponibilidade,
): EstadoDisponibilidade {
  const { data: regras } = useRegrasDisponibilidade();
  const agora = useTick();

  const d = new Date(agora);
  if (!regras || regras.length === 0) return fallbackHardcoded(servico, d);
  return avaliarRegras(regras, servico, d);
}
