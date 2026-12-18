import type { ReactNode } from "react";
import { AlertTriangle, Check, Compass, Accessibility, Bus, Ambulance } from "lucide-react";

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p
      id={id}
      role="alert"
      aria-live="assertive"
      className="flex items-start gap-1.5 text-sm font-medium text-destructive"
    >
      <AlertTriangle size={20} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span>{error}</span>
    </p>
  );
}

export function FieldText({
  id, label, value, onChange, placeholder, required, type = "text", error, hint,
}: {
  id: string; label: string; value: string;
  onChange: (v: string) => void;
  placeholder?: string; required?: boolean; type?: string;
  error?: string; hint?: string;
}) {
  const errId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid min-w-0 gap-1.5">

      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}{required ? <span className="text-destructive"> *<span className="sr-only">obrigatório</span></span> : null}
      </label>
      {hint ? <p id={hintId} className="text-xs text-muted-foreground">{hint}</p> : null}
      <input
        id={id} type={type} value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder} required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-12 w-full min-w-0 rounded-xl border bg-card px-4 py-3 text-base text-foreground placeholder:text-muted-foreground ${error ? "border-destructive border-2" : "border-input"}`}
      />
      <FieldError id={errId} error={error} />
    </div>
  );
}

export function FieldTextarea({
  id, label, value, onChange, placeholder, required, error, hint,
}: {
  id: string; label: string; value: string;
  onChange: (v: string) => void;
  placeholder?: string; required?: boolean;
  error?: string; hint?: string;
}) {
  const errId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}{required ? <span className="text-destructive"> *<span className="sr-only">obrigatório</span></span> : null}
      </label>
      {hint ? <p id={hintId} className="text-xs text-muted-foreground">{hint}</p> : null}
      <textarea
        id={id} value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder} required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        rows={4}
        className={`min-h-28 w-full min-w-0 rounded-xl border bg-card px-4 py-3 text-base text-foreground placeholder:text-muted-foreground ${error ? "border-destructive border-2" : "border-input"}`}
      />
      <FieldError id={errId} error={error} />
    </div>
  );
}

export function FormErrorSummary({ errors }: { errors: Array<{ id: string; message: string }> }) {
  if (errors.length === 0) return null;
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-xl border-2 border-destructive bg-destructive/10 p-4"
    >
      <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
        <AlertTriangle size={20} strokeWidth={2.25} aria-hidden="true" />
        Faltam {errors.length} {errors.length === 1 ? "campo" : "campos"} para enviar
      </p>
      <ul className="mt-2 list-disc pl-6 text-sm text-foreground">
        {errors.map((e) => (
          <li key={e.id}>
            <a href={`#${e.id}`} className="underline font-medium">{e.message}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ConfirmacaoEnvio({
  titulo, mensagem, onNovo, tone = "success",
}: {
  titulo: string; mensagem: string; onNovo: () => void;
  tone?: "success" | "destructive";
}) {
  const colors =
    tone === "destructive"
      ? "border-destructive/40 bg-destructive/5"
      : "border-success/40 bg-success/5";
  return (
    <div role="status" aria-live="polite" className={`rounded-2xl border-2 p-6 ${colors}`}>
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`flex size-10 items-center justify-center rounded-full ${
            tone === "destructive"
              ? "bg-destructive text-destructive-foreground"
              : "bg-success text-success-foreground"
          }`}
        ><Check size={20} /></span>
        <div>
          <p className="text-lg font-semibold text-foreground">{titulo}</p>
          <p className="mt-1 text-sm text-muted-foreground">{mensagem}</p>
        </div>
      </div>
      <button
        type="button" onClick={onNovo}
        className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
      >
        Fazer nova solicitação
      </button>
    </div>
  );
}

export type { ReactNode };

type SolicitacaoTipo = "Orientação" | "Acessibilidade" | "Transporte" | "Emergência";
type SolicitacaoStatus = "aberta" | "atendendo" | "concluida";

export function TipoBadge({ tipo }: { tipo: SolicitacaoTipo }) {
  const icons: Record<SolicitacaoTipo, typeof Compass> = {
    Orientação: Compass, Acessibilidade: Accessibility, Transporte: Bus, Emergência: Ambulance,
  };
  const styles: Record<SolicitacaoTipo, string> = {
    Orientação: "bg-primary/10 text-foreground border-primary/30",
    Acessibilidade: "bg-accent/15 text-foreground border-accent/40",
    Transporte: "bg-secondary text-foreground border-border",
    Emergência: "bg-destructive/10 text-foreground border-destructive/40",
  };
  const Icon = icons[tipo];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${styles[tipo]}`}>
      <Icon size={16} strokeWidth={2.25} aria-hidden="true" />{tipo}
    </span>
  );
}

export function StatusBadge({ status }: { status: SolicitacaoStatus }) {
  const map: Record<SolicitacaoStatus, { label: string; cls: string; dot: string }> = {
    aberta: { label: "Aberta", cls: "bg-warning/15 text-foreground border-warning/40", dot: "bg-warning" },
    atendendo: { label: "Em atendimento", cls: "bg-primary/10 text-foreground border-primary/30", dot: "bg-primary" },
    concluida: { label: "Concluída", cls: "bg-success/15 text-foreground border-success/40", dot: "bg-success" },
  };
  const s = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${s.cls}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export type { SolicitacaoTipo, SolicitacaoStatus };
