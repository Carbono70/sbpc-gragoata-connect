import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listarDuvidas, responderDuvida, reabrirDuvida } from "@/lib/duvidas.functions";
import { HelpCircle, Mail, Phone, RefreshCw, Send, CheckCircle2, RotateCcw } from "lucide-react";

type Duvida = {
  id: string;
  criado_em: string;
  nome: string;
  telefone: string;
  email: string;
  secao: string;
  tipo: string;
  descricao: string;
  respondida: boolean;
  respondida_em: string | null;
  respondida_por: string | null;
  resposta: string | null;
};

type Filtro = "pendentes" | "respondidas" | "todas";

export function DuvidasAdmin() {
  const listar = useServerFn(listarDuvidas);
  const [items, setItems] = useState<Duvida[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("pendentes");
  const [busca, setBusca] = useState("");

  const carregar = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      const r = await listar();
      setItems((r?.items ?? []) as Duvida[]);
    } catch (e: any) {
      setErro(e?.message ?? "Falha ao carregar dúvidas.");
    } finally {
      setLoading(false);
    }
  }, [listar]);

  useEffect(() => { void carregar(); }, [carregar]);

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return items.filter((d) => {
      if (filtro === "pendentes" && d.respondida) return false;
      if (filtro === "respondidas" && !d.respondida) return false;
      if (!q) return true;
      const hay = `${d.nome} ${d.email} ${d.telefone} ${d.secao} ${d.tipo} ${d.descricao}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, filtro, busca]);

  const pendentes = items.filter((d) => !d.respondida).length;

  return (
    <section aria-labelledby="duv-h" className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="duv-h" className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <HelpCircle size={20} aria-hidden="true" /> Dúvidas recebidas
        </h2>
        <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-medium text-foreground">
          {pendentes} pendente{pendentes === 1 ? "" : "s"}
        </span>
        <button
          type="button"
          onClick={() => void carregar()}
          className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm hover:bg-secondary"
        >
          <RefreshCw size={16} aria-hidden="true" /> Atualizar
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <input
          type="search"
          placeholder="Buscar por nome, email, seção ou texto…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="min-h-11 rounded-xl border border-input bg-card px-4 py-2 text-sm"
          aria-label="Buscar dúvidas"
        />
        <select
          value={filtro}
          onChange={(e) => setFiltro(e.target.value as Filtro)}
          className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm"
          aria-label="Filtrar dúvidas"
        >
          <option value="pendentes">Pendentes</option>
          <option value="respondidas">Respondidas</option>
          <option value="todas">Todas</option>
        </select>
      </div>

      {erro ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">
          {erro}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : filtradas.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
          Nenhuma dúvida {filtro === "pendentes" ? "pendente" : filtro === "respondidas" ? "respondida" : ""}.
        </p>
      ) : (
        <ul className="grid gap-3">
          {filtradas.map((d) => (
            <DuvidaCard key={d.id} duvida={d} onChanged={carregar} />
          ))}
        </ul>
      )}
    </section>
  );
}

function DuvidaCard({ duvida, onChanged }: { duvida: Duvida; onChanged: () => void | Promise<void> }) {
  const responder = useServerFn(responderDuvida);
  const reabrir = useServerFn(reabrirDuvida);
  const [aberto, setAberto] = useState(!duvida.respondida);
  const [texto, setTexto] = useState(duvida.resposta ?? "");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    setTexto(duvida.resposta ?? "");
  }, [duvida.resposta]);

  const salvar = async () => {
    const t = texto.trim();
    if (t.length < 1) {
      setErro("Escreva a resposta antes de salvar.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await responder({ data: { id: duvida.id, resposta: t } });
      await onChanged();
    } catch (e: any) {
      setErro(e?.message ?? "Erro ao salvar resposta.");
    } finally {
      setEnviando(false);
    }
  };

  const salvarEEnviarEmail = async () => {
    const t = texto.trim();
    if (t.length < 1) {
      setErro("Escreva a resposta antes de enviar.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await responder({ data: { id: duvida.id, resposta: t } });
      const assunto = `Resposta à sua dúvida — SBPC (${duvida.tipo})`;
      const corpo = `Olá ${duvida.nome},\n\nRecebemos sua dúvida enviada pelo aplicativo da SBPC:\n\n> Seção: ${duvida.secao}\n> Tipo: ${duvida.tipo}\n> Descrição: ${duvida.descricao}\n\nResposta:\n\n${t}\n\nAtenciosamente,\nEquipe SBPC`;
      const href = `mailto:${encodeURIComponent(duvida.email)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
      window.open(href, "_blank", "noopener");
      await onChanged();
    } catch (e: any) {
      setErro(e?.message ?? "Erro ao salvar resposta.");
    } finally {
      setEnviando(false);
    }
  };

  const reabrirDuv = async () => {
    setEnviando(true);
    setErro(null);
    try {
      await reabrir({ data: { id: duvida.id } });
      setAberto(true);
      await onChanged();
    } catch (e: any) {
      setErro(e?.message ?? "Erro ao reabrir.");
    } finally {
      setEnviando(false);
    }
  };

  const dataStr = new Date(duvida.criado_em).toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  const respStr = duvida.respondida_em
    ? new Date(duvida.respondida_em).toLocaleString("pt-BR", {
        day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit",
      })
    : null;

  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="grow">
          <p className="font-semibold text-foreground">{duvida.nome}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Mail size={12} aria-hidden="true" /> {duvida.email}</span>
            <span className="inline-flex items-center gap-1"><Phone size={12} aria-hidden="true" /> {duvida.telefone}</span>
            <span>· {dataStr}</span>
          </p>
        </div>
        {duvida.respondida ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success/10 px-2 py-0.5 text-xs text-foreground">
            <CheckCircle2 size={14} aria-hidden="true" /> Respondida{respStr ? ` em ${respStr}` : ""}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full border border-warning/40 bg-warning/15 px-2 py-0.5 text-xs text-foreground">
            Pendente
          </span>
        )}
      </div>

      <div className="mt-3 grid gap-2 text-sm">
        <p><span className="text-xs uppercase tracking-wide text-muted-foreground">Seção:</span> {duvida.secao}</p>
        <p><span className="text-xs uppercase tracking-wide text-muted-foreground">Tipo:</span> {duvida.tipo}</p>
        <div className="rounded-xl bg-secondary/50 p-3 whitespace-pre-wrap">{duvida.descricao}</div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm hover:bg-secondary"
        >
          {aberto ? "Ocultar resposta" : duvida.respondida ? "Ver/editar resposta" : "Responder"}
        </button>
        {duvida.respondida ? (
          <button
            type="button"
            onClick={() => void reabrirDuv()}
            disabled={enviando}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-60"
          >
            <RotateCcw size={14} aria-hidden="true" /> Marcar como pendente
          </button>
        ) : null}
      </div>

      {aberto ? (
        <div className="mt-3 grid gap-2">
          <label className="text-xs font-medium text-muted-foreground" htmlFor={`resp-${duvida.id}`}>
            Resposta
          </label>
          <textarea
            id={`resp-${duvida.id}`}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={5}
            maxLength={8000}
            placeholder="Escreva a resposta que será enviada ao remetente…"
            className="min-h-24 w-full rounded-xl border border-input bg-card p-3 text-sm"
          />
          {erro ? (
            <p role="alert" className="text-xs text-destructive">{erro}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void salvarEEnviarEmail()}
              disabled={enviando}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-[color:var(--sbpc-blue)] disabled:opacity-60"
            >
              <Send size={16} aria-hidden="true" /> Salvar e abrir email para {duvida.email}
            </button>
            <button
              type="button"
              onClick={() => void salvar()}
              disabled={enviando}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-secondary disabled:opacity-60"
            >
              Apenas salvar como respondida
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            O botão principal registra a resposta e abre seu cliente de email pessoal já preenchido para {duvida.email}. Envie a mensagem por lá.
          </p>
        </div>
      ) : duvida.respondida && duvida.resposta ? (
        <div className="mt-3 rounded-xl border border-success/30 bg-success/5 p-3 text-sm whitespace-pre-wrap">
          <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Resposta registrada</p>
          {duvida.resposta}
        </div>
      ) : null}
    </li>
  );
}
