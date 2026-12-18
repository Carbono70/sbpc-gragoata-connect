import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, Pencil, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  DIAS_SEMANA,
  ESCOPOS,
  SERVICOS,
  avaliarRegras,
  descreverRegra,
  formatarMinutos,
  parseHoraParaMinutos,
  regrasQueryKey,
  useRegrasDisponibilidade,
  type EscopoRegra,
  type RegraDisponibilidade,
} from "@/lib/disponibilidade";

interface FormState {
  id: string | null;
  escopo: EscopoRegra;
  tipo: "periodica" | "esporadica";
  horaInicio: string;
  horaFim: string;
  dias: number[];
  inicioEm: string;
  fimEm: string;
  mensagem: string;
  prioridade: number;
  ativa: boolean;
}

const FORM_VAZIO: FormState = {
  id: null,
  escopo: "todos",
  tipo: "periodica",
  horaInicio: "20:00",
  horaFim: "08:00",
  dias: [],
  inicioEm: "",
  fimEm: "",
  mensagem: "",
  prioridade: 0,
  ativa: true,
};

/** ISO (UTC) -> valor de <input type="datetime-local"> no fuso de Brasília. */
function isoParaLocal(iso: string | null): string {
  if (!iso) return "";
  const partes = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
  return partes.replace(" ", "T");
}

/** valor de <input type="datetime-local"> (BRT) -> ISO UTC. */
function localParaIso(valor: string): string | null {
  if (!valor) return null;
  // Brasília é UTC-3 o ano todo (sem horário de verão).
  return new Date(`${valor}:00-03:00`).toISOString();
}

function rotuloEscopo(escopo: EscopoRegra): string {
  return ESCOPOS.find((e) => e.value === escopo)?.label ?? escopo;
}

export function DisponibilidadeAdmin() {
  const { data: regras, isLoading, error } = useRegrasDisponibilidade();
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const agora = new Date();
  const estados = useMemo(
    () =>
      SERVICOS.map((s) => ({
        ...s,
        estado: avaliarRegras(regras ?? [], s.value, agora),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [regras],
  );

  const salvar = useMutation({
    mutationFn: async (f: FormState) => {
      const payload: {
        escopo: string;
        tipo: string;
        mensagem: string;
        prioridade: number;
        ativa: boolean;
        hora_inicio: number | null;
        hora_fim: number | null;
        dias_semana: number[] | null;
        inicio_em: string | null;
        fim_em: string | null;
      } = {
        escopo: f.escopo,
        tipo: f.tipo,
        mensagem: f.mensagem.trim(),
        prioridade: f.prioridade,
        ativa: f.ativa,
        hora_inicio: null,
        hora_fim: null,
        dias_semana: null,
        inicio_em: null,
        fim_em: null,
      };

      if (f.tipo === "periodica") {
        const ini = parseHoraParaMinutos(f.horaInicio);
        const fim = parseHoraParaMinutos(f.horaFim);
        if (ini == null || fim == null) throw new Error("Informe horários válidos (HH:MM).");
        payload.hora_inicio = ini;
        payload.hora_fim = fim;
        payload.dias_semana = f.dias.length > 0 ? f.dias : null;
      } else {
        if (!f.inicioEm || !f.fimEm) throw new Error("Informe início e fim da interrupção.");
        payload.inicio_em = localParaIso(f.inicioEm);
        payload.fim_em = localParaIso(f.fimEm);
      }

      if (!payload.mensagem) throw new Error("Informe a mensagem exibida ao público.");

      if (f.id) {
        const { error } = await supabase
          .from("disponibilidade_regras")
          .update(payload)
          .eq("id", f.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("disponibilidade_regras").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      setForm(null);
      setErro(null);
      qc.invalidateQueries({ queryKey: regrasQueryKey });
    },
    onError: (e: Error) => setErro(e.message),
  });

  const alternarAtiva = useMutation({
    mutationFn: async (r: RegraDisponibilidade) => {
      const { error } = await supabase
        .from("disponibilidade_regras")
        .update({ ativa: !r.ativa })
        .eq("id", r.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: regrasQueryKey }),
    onError: (e: Error) => setErro(e.message),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("disponibilidade_regras").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: regrasQueryKey }),
    onError: (e: Error) => setErro(e.message),
  });

  function editar(r: RegraDisponibilidade) {
    setErro(null);
    setForm({
      id: r.id,
      escopo: r.escopo,
      tipo: r.tipo,
      horaInicio: formatarMinutos(r.hora_inicio),
      horaFim: formatarMinutos(r.hora_fim),
      dias: r.dias_semana ?? [],
      inicioEm: isoParaLocal(r.inicio_em),
      fimEm: isoParaLocal(r.fim_em),
      mensagem: r.mensagem,
      prioridade: r.prioridade,
      ativa: r.ativa,
    });
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Disponibilidade dos serviços</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure janelas periódicas (todo dia) ou interrupções pontuais (datas específicas)
          para cada serviço ou para todos ao mesmo tempo. Chamados já abertos continuam normalmente
          na central.
        </p>
      </div>

      {erro ? (
        <div role="alert" className="rounded-xl border-2 border-destructive/50 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground">
          {erro}
        </div>
      ) : null}

      {/* Estado atual */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {estados.map(({ value, label, estado }) => (
          <div
            key={value}
            className={`rounded-2xl border-2 p-4 shadow-sm ${
              estado.bloqueado ? "border-warning/60 bg-warning/10" : "border-border bg-card"
            }`}
          >
            <div className="flex items-center gap-2">
              {estado.bloqueado ? (
                <AlertTriangle size={20} aria-hidden="true" className="text-warning-foreground" />
              ) : (
                <CheckCircle2 size={20} aria-hidden="true" className="text-success" />
              )}
              <span className="font-semibold text-foreground">{label}</span>
              <span className="ml-auto text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {estado.bloqueado ? "Interrompido" : "Disponível"}
              </span>
            </div>
            {estado.bloqueado ? (
              <p className="mt-2 text-sm text-foreground">{estado.mensagem}</p>
            ) : null}
          </div>
        ))}
      </div>

      {/* Formulário */}
      {form ? (
        <form
          className="space-y-4 rounded-2xl border-2 border-border bg-card p-4 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            setErro(null);
            salvar.mutate(form);
          }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground">
              {form.id ? "Editar regra" : "Nova regra"}
            </h3>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              aria-label="Fechar formulário"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-foreground">
              Serviço
              <select
                value={form.escopo}
                onChange={(e) => setForm({ ...form, escopo: e.target.value as EscopoRegra })}
                className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {ESCOPOS.map((e) => (
                  <option key={e.value} value={e.value}>
                    {e.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-foreground">
              Tipo
              <select
                value={form.tipo}
                onChange={(e) =>
                  setForm({ ...form, tipo: e.target.value as "periodica" | "esporadica" })
                }
                className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="periodica">Periódica (todo dia / dias da semana)</option>
                <option value="esporadica">Esporádica (datas específicas)</option>
              </select>
            </label>
          </div>

          {form.tipo === "periodica" ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-medium text-foreground">
                  Indisponível a partir de
                  <input
                    type="time"
                    value={form.horaInicio}
                    onChange={(e) => setForm({ ...form, horaInicio: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm font-medium text-foreground">
                  Volta a funcionar às
                  <input
                    type="time"
                    value={form.horaFim}
                    onChange={(e) => setForm({ ...form, horaFim: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <fieldset>
                <legend className="text-sm font-medium text-foreground">
                  Dias da semana (nenhum marcado = todos os dias)
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DIAS_SEMANA.map((d) => {
                    const marcado = form.dias.includes(d.value);
                    return (
                      <button
                        key={d.value}
                        type="button"
                        aria-pressed={marcado}
                        onClick={() =>
                          setForm({
                            ...form,
                            dias: marcado
                              ? form.dias.filter((x) => x !== d.value)
                              : [...form.dias, d.value].sort((a, b) => a - b),
                          })
                        }
                        className={`rounded-lg border-2 px-3 py-1.5 text-sm font-semibold ${
                          marcado
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium text-foreground">
                Início da interrupção
                <input
                  type="datetime-local"
                  value={form.inicioEm}
                  onChange={(e) => setForm({ ...form, inicioEm: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-foreground">
                Retorno do serviço
                <input
                  type="datetime-local"
                  value={form.fimEm}
                  onChange={(e) => setForm({ ...form, fimEm: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                />
              </label>
            </div>
          )}

          <label className="block text-sm font-medium text-foreground">
            Mensagem exibida ao público <span className="text-destructive">*</span>
            <textarea
              value={form.mensagem}
              onChange={(e) => setForm({ ...form, mensagem: e.target.value })}
              rows={3}
              required
              className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              placeholder="Ex.: Intervalo dos motoristas - serviço retorna às 12:30"
            />
          </label>

          <div className="flex flex-wrap items-center gap-4">
            <label className="text-sm font-medium text-foreground">
              Prioridade
              <input
                type="number"
                value={form.prioridade}
                onChange={(e) => setForm({ ...form, prioridade: Number(e.target.value) || 0 })}
                className="ml-2 w-20 rounded-lg border border-input bg-background px-2 py-1.5 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={form.ativa}
                onChange={(e) => setForm({ ...form, ativa: e.target.checked })}
                className="h-4 w-4"
              />
              Regra ativa
            </label>
            <button
              type="submit"
              disabled={salvar.isPending}
              className="ml-auto rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {salvar.isPending ? "Salvando…" : "Salvar regra"}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setErro(null);
            setForm({ ...FORM_VAZIO });
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          <Plus size={18} aria-hidden="true" />
          Nova regra
        </button>
      )}

      {/* Lista */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-foreground">Regras cadastradas</h3>
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p> : null}
        {error ? (
          <p className="text-sm text-destructive">Não foi possível carregar as regras.</p>
        ) : null}
        {(regras ?? []).length === 0 && !isLoading ? (
          <p className="text-sm text-muted-foreground">Nenhuma regra cadastrada.</p>
        ) : null}

        {(regras ?? []).map((r) => (
          <div
            key={r.id}
            className={`rounded-2xl border-2 p-4 shadow-sm ${
              r.ativa ? "border-border bg-card" : "border-dashed border-border bg-muted/40"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-primary/10 px-2 py-1 text-xs font-bold uppercase tracking-wide text-primary">
                {rotuloEscopo(r.escopo)}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Clock size={14} aria-hidden="true" />
                {r.tipo === "periodica" ? "Periódica" : "Esporádica"}
              </span>
              {!r.ativa ? (
                <span className="text-xs font-bold uppercase text-muted-foreground">Inativa</span>
              ) : null}
              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => alternarAtiva.mutate(r)}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  {r.ativa ? "Desativar" : "Ativar"}
                </button>
                <button
                  type="button"
                  onClick={() => editar(r)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label="Editar regra"
                >
                  <Pencil size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Excluir esta regra?")) excluir.mutate(r.id);
                  }}
                  className="rounded-lg p-1.5 text-destructive hover:bg-destructive/10"
                  aria-label="Excluir regra"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <p className="mt-2 text-sm font-medium text-foreground">{descreverRegra(r)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{r.mensagem}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
