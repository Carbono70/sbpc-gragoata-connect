import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Megaphone,
  Send,
  Users,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  enviarAviso,
  listarAvisos,
  listarLeitoresAviso,
  listarAtendentesParaAviso,
  type AvisoListado,
} from "@/lib/avisos.functions";

const PAPEIS_OPCOES_POR_CENTRAL: Record<
  "acessibilidade" | "emergencia",
  { value: string; label: string }[]
> = {
  acessibilidade: [
    { value: "monitor_acessibilidade", label: "Monitores de acessibilidade" },
    { value: "motorista", label: "Motoristas" },
    { value: "monitor", label: "Monitores (genéricos)" },
  ],
  emergencia: [
    { value: "equipe_medica", label: "Equipe médica" },
  ],
};

type Atendente = { user_id: string; nome: string; papeis: string[] };

function tempo(ts: string): string {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CentralAvisosPanel({
  central,
}: {
  central: "acessibilidade" | "emergencia";
}) {
  const fnEnviar = useServerFn(enviarAviso);
  const fnListar = useServerFn(listarAvisos);
  const fnAtendentes = useServerFn(listarAtendentesParaAviso);

  const papeisOpcoes = PAPEIS_OPCOES_POR_CENTRAL[central];

  const [texto, setTexto] = useState("");
  const [prioridade, setPrioridade] = useState<"normal" | "urgente">("normal");
  const [alvo, setAlvo] = useState<"todos" | "papel" | "individual">("todos");
  const [papel, setPapel] = useState<string>(papeisOpcoes[0]?.value ?? "");
  const [atendenteId, setAtendenteId] = useState<string>("");
  const [atendentes, setAtendentes] = useState<Atendente[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<AvisoListado[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [verLeitores, setVerLeitores] = useState<AvisoListado | null>(null);
  const [mostrarTodas, setMostrarTodas] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const lista = await fnListar({ data: { limite: 50, central } });
      setAvisos(lista as AvisoListado[]);
    } catch (e) {
      console.error("[central-avisos] listar:", e);
    } finally {
      setCarregando(false);
    }
  }, [fnListar, central]);

  useEffect(() => {
    setCarregando(true);
    void carregar();
    fnAtendentes({ data: { central } })
      .then((a) => setAtendentes(a as Atendente[]))
      .catch((e) => console.error("[central-avisos] atendentes:", e));
    const ch = supabase
      .channel(`central-avisos-${central}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "avisos" },
        () => void carregar(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "avisos_leituras" },
        () => void carregar(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [carregar, fnAtendentes, central]);

  const enviar = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!texto.trim()) return;
      setEnviando(true);
      setFeedback(null);
      try {
        const r = await fnEnviar({
          data: {
            texto: texto.trim(),
            prioridade,
            alvo_tipo: alvo,
            alvo_papel: alvo === "papel" ? papel : null,
            alvo_user_id: alvo === "individual" ? atendenteId || null : null,
            central,
          },
        });
        setFeedback(
          `Enviado para ${r.destinatarios} atendente(s). Push: ${r.push_enviados} entregue(s)${
            r.push_removidos ? `, ${r.push_removidos} assinatura(s) expirada(s)` : ""
          }.`,
        );
        setTexto("");
      } catch (err: any) {
        setFeedback(`Erro: ${String(err?.message ?? err)}`);
      } finally {
        setEnviando(false);
      }
    },
    [texto, prioridade, alvo, papel, atendenteId, fnEnviar, central],
  );

  const avisosVisiveis = mostrarTodas
    ? avisos
    : avisos.filter(
        (a) => !/^seu status foi alterado/i.test(a.texto.trim()),
      );

  const podeEnviar =
    texto.trim().length > 0 &&
    !enviando &&
    (alvo !== "individual" || atendenteId);

  const tituloCentral =
    central === "acessibilidade"
      ? "Acessibilidade"
      : "Emergências";

  return (
    <section
      aria-labelledby={`central-avisos-titulo-${central}`}
      className="rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <header className="mb-3 flex items-center gap-2">
        <Megaphone size={18} className="text-primary" aria-hidden="true" />
        <h2
          id={`central-avisos-titulo-${central}`}
          className="font-display text-base font-semibold"
        >
          Avisos para atendentes — {tituloCentral}
        </h2>
      </header>

      <form onSubmit={enviar} className="grid gap-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Mensagem</span>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Ex.: Reforço de monitores no portão B em 10 minutos."
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            required
          />
          <span className="text-right text-[11px] text-muted-foreground">
            {texto.length}/2000
          </span>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Prioridade</span>
            <select
              value={prioridade}
              onChange={(e) =>
                setPrioridade(e.target.value as "normal" | "urgente")
              }
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="normal">Normal</option>
              <option value="urgente">Urgente (com som)</option>
            </select>
          </label>

          <label className="grid gap-1 text-sm">
            <span className="font-medium">Destinatário</span>
            <select
              value={alvo}
              onChange={(e) =>
                setAlvo(e.target.value as "todos" | "papel" | "individual")
              }
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="todos">Todos os atendentes da central</option>
              {papeisOpcoes.length > 1 ? (
                <option value="papel">Por categoria/papel</option>
              ) : null}
              <option value="individual">Atendente específico</option>
            </select>
          </label>
        </div>

        {alvo === "papel" ? (
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Categoria</span>
            <select
              value={papel}
              onChange={(e) => setPapel(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              {papeisOpcoes.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {alvo === "individual" ? (
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Atendente</span>
            <select
              value={atendenteId}
              onChange={(e) => setAtendenteId(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
              required
            >
              <option value="">Selecione…</option>
              {atendentes.map((a) => (
                <option key={a.user_id} value={a.user_id}>
                  {a.nome} ({a.papeis.join(", ")})
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!podeEnviar}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {enviando ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Send size={14} aria-hidden="true" />
            )}
            Enviar aviso
          </button>
          {feedback ? (
            <span className="text-xs text-muted-foreground">{feedback}</span>
          ) : null}
        </div>
      </form>

      <div className="mt-5">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold">Avisos recentes</h3>
          <label className="ml-auto inline-flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={mostrarTodas}
              onChange={(e) => setMostrarTodas(e.target.checked)}
              className="size-4 accent-[hsl(var(--primary))]"
            />
            Selecionar todas (incluir mudanças de status)
          </label>
        </div>
        {carregando ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            Carregando…
          </p>
        ) : avisosVisiveis.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sem avisos.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {avisosVisiveis.map((a) => (
              <li
                key={a.id}
                className="rounded-xl border border-border bg-background p-3 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {a.prioridade === "urgente" ? (
                    <span className="rounded-full bg-destructive px-2 py-0.5 font-semibold text-destructive-foreground">
                      Urgente
                    </span>
                  ) : (
                    <span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-foreground">
                      Normal
                    </span>
                  )}
                  <span>{descreverAlvo(a, papeisOpcoes)}</span>
                  <span className="ml-auto inline-flex items-center gap-1">
                    <Clock size={12} aria-hidden="true" />
                    {tempo(a.criado_em)}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-foreground">{a.texto}</p>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setVerLeitores(a)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary"
                  >
                    <Users size={12} aria-hidden="true" />
                    Ver leituras
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {verLeitores ? (
        <LeitoresModal
          aviso={verLeitores}
          onClose={() => setVerLeitores(null)}
        />
      ) : null}
    </section>
  );
}

function descreverAlvo(
  a: AvisoListado,
  papeisOpcoes: { value: string; label: string }[],
): string {
  if (a.alvo_tipo === "todos") return "Todos os atendentes";
  if (a.alvo_tipo === "papel")
    return `Categoria: ${
      papeisOpcoes.find((p) => p.value === a.alvo_papel)?.label ??
      a.alvo_papel ??
      "?"
    }`;
  return "Atendente individual";
}

function LeitoresModal({
  aviso,
  onClose,
}: {
  aviso: AvisoListado;
  onClose: () => void;
}) {
  const fnLeitores = useServerFn(listarLeitoresAviso);
  const [linhas, setLinhas] = useState<
    { user_id: string; nome: string; lido_em: string | null }[] | null
  >(null);

  useEffect(() => {
    fnLeitores({ data: { aviso_id: aviso.id } })
      .then((r) => setLinhas(r as any))
      .catch((e) => console.error("[central-avisos] leitores:", e));
  }, [aviso.id, fnLeitores]);

  const lidos = (linhas ?? []).filter((l) => l.lido_em).length;
  const total = (linhas ?? []).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leitores-titulo"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[80vh] w-full max-w-md overflow-auto rounded-2xl bg-card p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-3 flex items-center gap-2">
          <h3 id="leitores-titulo" className="font-display text-base font-semibold">
            Leituras
          </h3>
          <span className="text-xs text-muted-foreground">
            {lidos} de {total}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="ml-auto rounded-lg p-1 hover:bg-secondary"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        {!linhas ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            Carregando…
          </p>
        ) : linhas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sem destinatários.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm">
            {linhas.map((l) => (
              <li
                key={l.user_id}
                className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2"
              >
                <span className="font-medium">{l.nome}</span>
                {l.lido_em ? (
                  <span className="inline-flex items-center gap-1 text-xs text-success">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    {tempo(l.lido_em)}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    Ainda não leu
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
