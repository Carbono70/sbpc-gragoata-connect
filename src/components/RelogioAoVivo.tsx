// Relógio ao vivo: confirma visualmente que a tela está ativa/atualizando.
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

export function RelogioAoVivo({ className = "" }: { className?: string }) {
  const [agora, setAgora] = useState<Date | null>(null);

  useEffect(() => {
    setAgora(new Date());
    const id = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const hora = agora
    ? agora.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "--:--:--";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md bg-secondary px-2.5 py-1 text-sm font-medium tabular-nums text-foreground ${className}`}
      aria-label={agora ? `Hora atual: ${hora}` : "Carregando hora atual"}
      title="Hora atual do dispositivo"
    >
      <Clock size={14} aria-hidden="true" /> {hora}
    </span>
  );
}
