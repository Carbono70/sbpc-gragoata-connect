import { ArrowDown, ArrowUp, Minus, AlertTriangle } from "lucide-react";

export type NivelPrioridade = "baixa" | "normal" | "alta" | "critica";

type Props = {
  nivel: NivelPrioridade;
  size?: number;
  className?: string;
};

const MAP: Record<NivelPrioridade, { Icon: typeof Minus; cor: string }> = {
  baixa: { Icon: ArrowDown, cor: "text-muted-foreground" },
  normal: { Icon: Minus, cor: "text-foreground" },
  alta: { Icon: ArrowUp, cor: "text-card-transport-icon" },
  critica: { Icon: AlertTriangle, cor: "text-card-medical-icon" },
};

export function PrioridadeIcon({ nivel, size = 18, className = "" }: Props) {
  const { Icon, cor } = MAP[nivel];
  return <Icon size={size} aria-hidden="true" className={`${cor} ${className}`.trim()} />;
}
