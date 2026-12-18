// Acompanhamento de chamados (admin): dois kanbans verticais empilhados,
// um por central. Somente leitura — cada card abre a solicitação.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Accessibility, Ambulance, ChevronDown, ChevronRight } from "lucide-react";
import { announce } from "@/lib/a11y";
import {
  PRIORIDADE_META,
  statusMeta,
  TIPO_META,
  useSolicitacoes,
  type Solicitacao,
  type StatusSolicitacao,
  type TipoAjuda,
} from "@/lib/solicitacoes";


type EtapaDef = { id: string; titulo: string; statuses: StatusSolicitacao[] };

// Acessibilidade: fluxo com designação e deslocamento.
const ETAPAS_ACESSIBILIDADE: EtapaDef[] = [
  {
    id: "novas",
    titulo: "Novas / Triagem",
    statuses: ["aguardando", "aguardando_coordenacao"],
  },
  {
    id: "designadas",
    titulo: "Designadas",
    statuses: ["designado", "ciencia_confirmada", "equipe_acionada"],
  },
  {
    id: "andamento",
    titulo: "Em andamento",
    statuses: ["a_caminho", "iniciado", "embarcado"],
  },
  {
    id: "encerradas",
    titulo: "Encerradas",
    statuses: ["concluido", "cancelada", "encaminhada"],
  },
];

// Emergências: sem designação individual — registro/validação e busca coletiva.
const ETAPAS_EMERGENCIA: EtapaDef[] = [
  {
    id: "registradas",
    titulo: "Registradas / Aguardando validação",
    statuses: ["emergencia_registrada", "aguardando_coordenacao"],
  },
  {
    id: "busca",
    titulo: "Em busca / Equipe acionada",
    statuses: ["equipe_acionada"],
  },
  {
    id: "encerradas",
    titulo: "Encerradas",
    statuses: ["concluido", "cancelada", "encaminhada"],
  },
];

const CENTRAIS: {
  id: string;
  titulo: string;
  Icon: typeof Accessibility;
  tipos: TipoAjuda[];
  etapas: EtapaDef[];
  // Status considerados "ainda não atendidos" (aguardando triagem/validação).
  pendentes: StatusSolicitacao[];
  rota: "/central-acessibilidade" | "/central-emergencia";
}[] = [
  {
    id: "acessibilidade",
    titulo: "Central de Acessibilidade",
    Icon: Accessibility,
    tipos: ["acessibilidade", "transporte"],
    etapas: ETAPAS_ACESSIBILIDADE,
    pendentes: ["aguardando", "aguardando_coordenacao"],
    rota: "/central-acessibilidade",
  },
  {
    id: "emergencia",
    titulo: "Central de Emergências",
    Icon: Ambulance,
    tipos: ["emergencia", "crianca_perdida"],
    etapas: ETAPAS_EMERGENCIA,
    pendentes: ["emergencia_registrada", "aguardando_coordenacao"],
    rota: "/central-emergencia",
  },
];


function tempoRelativo(ms: number, agora: number): string {
  const min = Math.max(0, Math.round((agora - ms) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h${min % 60 ? ` ${min % 60}min` : ""}`;
  const d = Math.floor(h / 24);
  return `há ${d}d`;
}

// Um chamado é "novo" enquanto estiver há menos de 2 min visível no painel.
const JANELA_NOVO_MS = 2 * 60 * 1000;

export function AcompanhamentoAdmin() {
  const solicitacoes = useSolicitacoes();
  const [incluirEncerrados, setIncluirEncerrados] = useState(false);

  // Relógio próprio: mantém "há X min" envelhecendo mesmo sem novos eventos.
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  // Primeiro instante em que cada protocolo apareceu no painel.
  const vistosRef = useRef<Map<string, number> | null>(null);
  if (vistosRef.current === null) {
    // Na primeira renderização tudo que já existe conta como "já visto".
    vistosRef.current = new Map(solicitacoes.map((s) => [s.protocolo, 0]));
  }

  const novos = useMemo(() => {
    const vistos = vistosRef.current!;
    const t = Date.now();
    const chegando: Solicitacao[] = [];
    for (const s of solicitacoes) {
      if (!vistos.has(s.protocolo)) {
        vistos.set(s.protocolo, t);
        chegando.push(s);
      }
    }
    for (const p of Array.from(vistos.keys())) {
      if (!solicitacoes.some((s) => s.protocolo === p)) vistos.delete(p);
    }
    return chegando;
  }, [solicitacoes]);

  useEffect(() => {
    for (const s of novos) {
      const central = CENTRAIS.find((c) => c.tipos.includes(s.tipo));
      announce(
        `Novo chamado ${s.protocolo}${central ? ` na ${central.titulo}` : ""}`,
      );
    }
  }, [novos]);

  const ehNovo = (s: Solicitacao) => {
    const visto = vistosRef.current!.get(s.protocolo);
    return visto !== undefined && visto > 0 && agora - visto < JANELA_NOVO_MS;
  };

  return (
    <section aria-labelledby="acomp-h" className="grid gap-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:justify-between">
        <div className="min-w-0">
          <h2 id="acomp-h" className="text-lg font-bold">
            Acompanhamento de chamados
          </h2>
          <p className="text-sm text-muted-foreground">
            Onde cada chamado está no processo, por central.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIncluirEncerrados((v) => !v)}
          aria-pressed={incluirEncerrados}
          className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium ${
            incluirEncerrados
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:bg-secondary"
          }`}
        >
          {incluirEncerrados ? "Incluindo encerrados" : "Somente ativos"}
        </button>
      </div>

      {CENTRAIS.map((c) => (
        <KanbanCentral
          key={c.id}
          titulo={c.titulo}
          rota={c.rota}
          Icon={c.Icon}
          etapas={c.etapas}
          pendentes={c.pendentes}
          solicitacoes={solicitacoes.filter((s) => c.tipos.includes(s.tipo))}
          incluirEncerrados={incluirEncerrados}
          agora={agora}
          ehNovo={ehNovo}
        />
      ))}
    </section>
  );
}


function KanbanCentral({
  titulo,
  rota,
  Icon,
  etapas,
  pendentes,
  solicitacoes,
  incluirEncerrados,
  agora,
  ehNovo,
}: {
  titulo: string;
  rota: "/central-acessibilidade" | "/central-emergencia";
  Icon: typeof Accessibility;
  etapas: EtapaDef[];
  pendentes: StatusSolicitacao[];
  solicitacoes: Solicitacao[];
  incluirEncerrados: boolean;
  agora: number;
  ehNovo: (s: Solicitacao) => boolean;
}) {
  const grupos = useMemo(() => {
    const base = etapas.map((e) => ({
      ...e,
      itens: solicitacoes
        .filter((s) => e.statuses.includes(s.status))
        .sort((a, b) => b.criadaEm - a.criadaEm),
    }));
    const cobertos = new Set(etapas.flatMap((e) => e.statuses));
    const restantes = solicitacoes
      .filter((s) => !cobertos.has(s.status))
      .sort((a, b) => b.criadaEm - a.criadaEm);
    if (restantes.length > 0) {
      base.push({ id: "outros", titulo: "Outros", statuses: [], itens: restantes });
    }
    return base;
  }, [etapas, solicitacoes]);

  const ativos = grupos
    .filter((g) => g.id !== "encerradas")
    .reduce((acc, g) => acc + g.itens.length, 0);

  // Não atendidos: ainda em triagem/validação, independentemente de quando chegaram.
  const qtdPendentes = solicitacoes.filter((s) => pendentes.includes(s.status)).length;

  const etapasVisiveis = incluirEncerrados
    ? grupos
    : grupos.filter((g) => g.id !== "encerradas");


  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="mb-3 flex min-w-0 flex-wrap items-center gap-2">
        <Icon size={20} aria-hidden="true" className="shrink-0" />
        <h3 className="truncate text-base font-bold">{titulo}</h3>
        {qtdPendentes > 0 ? (
          <span className="shrink-0 rounded-full border border-warning/60 bg-warning/15 px-2 py-0.5 text-xs font-semibold">
            {qtdPendentes} aguardando
          </span>
        ) : null}
        <span className="ml-auto shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold">
          {ativos} ativo{ativos === 1 ? "" : "s"}
        </span>
        <Link
          to={rota}
          className="shrink-0 rounded-full border border-primary bg-card px-3 py-1 text-xs font-semibold text-primary hover:bg-secondary"
        >
          Abrir {titulo}
        </Link>
      </div>

      <div className="grid gap-3">
        {etapasVisiveis.map((g) => (
          <Etapa
            key={g.id}
            titulo={g.titulo}
            itens={g.itens}
            recolhidaInicial={g.id === "encerradas"}
            agora={agora}
            ehNovo={ehNovo}
          />
        ))}
      </div>
    </div>
  );
}


function Etapa({
  titulo,
  itens,
  recolhidaInicial,
  agora,
  ehNovo,
}: {
  titulo: string;
  itens: Solicitacao[];
  recolhidaInicial: boolean;
  agora: number;
  ehNovo: (s: Solicitacao) => boolean;
}) {
  const [aberta, setAberta] = useState(!recolhidaInicial);

  return (
    <div className="rounded-xl border border-border bg-background p-2">
      <button
        type="button"
        onClick={() => setAberta((v) => !v)}
        aria-expanded={aberta}
        className="flex w-full min-w-0 items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-secondary"
      >
        {aberta ? (
          <ChevronDown size={16} aria-hidden="true" className="shrink-0" />
        ) : (
          <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
        )}
        <span className="truncate text-sm font-semibold">{titulo}</span>
        <span className="ml-auto shrink-0 rounded-full border border-border bg-card px-2 py-0.5 text-xs font-semibold">
          {itens.length}
        </span>
      </button>

      {aberta ? (
        itens.length === 0 ? (
          <p className="px-2 py-2 text-xs text-muted-foreground">Nenhum chamado.</p>
        ) : (
          <ul className="mt-2 grid gap-2">
            {itens.map((s) => (
              <li key={s.protocolo}>
                <CardChamado s={s} agora={agora} novo={ehNovo(s)} />
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

function CardChamado({
  s,
  agora,
  novo,
}: {
  s: Solicitacao;
  agora: number;
  novo: boolean;
}) {
  const tipo = TIPO_META[s.tipo];
  const status = statusMeta(s.status);
  const prio = PRIORIDADE_META[s.prioridade];
  const destacarPrioridade = s.prioridade === "alta" || s.prioridade === "critica";

  return (
    <Link
      to="/solicitacao/$protocolo"
      params={{ protocolo: s.protocolo }}
      className={`block rounded-xl border p-2.5 transition hover:shadow ${status.cls} ${
        novo
          ? "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 ring-2 ring-primary"
          : ""
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <tipo.Icon size={18} aria-hidden="true" className="shrink-0" />
        <span className="truncate text-sm font-bold">{s.protocolo}</span>
        {novo ? (
          <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">
            Novo
          </span>
        ) : null}
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
          {tempoRelativo(s.criadaEm, agora)}
        </span>
      </div>

      {s.nomeUsuario || s.contato ? (
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {s.nomeUsuario ? <span className="text-foreground">{s.nomeUsuario}</span> : null}
          {s.nomeUsuario && s.contato ? " · " : null}
          {s.contato ? <span className="text-foreground">{s.contato}</span> : null}
        </p>
      ) : null}


      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-border bg-card px-2 py-0.5 text-xs">
          {tipo.label}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-xs font-medium">
          <span className={`h-2 w-2 shrink-0 rounded-full ${status.dot}`} aria-hidden="true" />
          {status.label}
        </span>
        {s.aguardandoConfirmacao ? (
          <span className="rounded-full border border-warning/60 bg-warning/15 px-2 py-0.5 text-xs font-semibold">
            Aguardando confirmação
          </span>
        ) : null}
        {destacarPrioridade ? (
          <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${prio.cls}`}>
            {prio.label}
          </span>
        ) : null}

      </div>
    </Link>
  );
}
