import { AlertTriangle, Clock } from "lucide-react";
import { MENSAGEM_FORA_HORARIO } from "@/lib/horario-operacao";
import {
  useDisponibilidade,
  type ServicoDisponibilidade,
} from "@/lib/disponibilidade";

/**
 * Card padrão exibido quando um serviço está indisponível, segundo as regras
 * configuradas pelo administrador (ou os temporizadores padrão).
 * Substitui botões da home e formulários.
 */
export function AvisoForaHorario({
  className = "",
  servico = "acessibilidade",
}: {
  className?: string;
  servico?: ServicoDisponibilidade;
}) {
  const { mensagem, regra } = useDisponibilidade(servico);
  const excepcional = regra?.tipo === "esporadica";
  const Icon = excepcional ? AlertTriangle : Clock;

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-2xl border-4 border-warning/70 bg-warning/10 px-4 py-4 shadow-lg ${className}`}
    >
      <Icon
        size={28}
        strokeWidth={2.5}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-warning-foreground"
      />
      <p className="text-base font-semibold leading-snug text-foreground">
        {mensagem ?? MENSAGEM_FORA_HORARIO}
      </p>
    </div>
  );
}
