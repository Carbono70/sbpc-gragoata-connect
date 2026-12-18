import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  BarChart3, KanbanSquare, Hand, Bus, Ambulance, MapPin, Map, ScanLine, UserCircle, TrendingUp, FlaskConical, Accessibility, Bell, LogOut, MessageCircle, Download, HelpCircle, Navigation, BookOpen, Baby, PowerOff,
  type LucideIcon,
} from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { LOCAIS, useLocaisSubscription } from "@/lib/locais";
import {
  PRIORIDADE_META,
  statusMeta,
  TIPO_META,
  useSolicitacoes,
  type Solicitacao,
  type StatusSolicitacao,
  type TipoAjuda,
} from "@/lib/solicitacoes";


import { QRCodesAdmin } from "@/components/QRCodesAdmin";
import { UsuariosAdmin } from "@/components/UsuariosAdmin";
import { ContatosWhatsappAdmin } from "@/components/ContatosWhatsappAdmin";
import { LocaisEventoAdmin, TiposLocalAdmin } from "@/components/LocaisEventoAdmin";
import { ConfigCentralAdmin } from "@/components/ConfigCentralAdmin";
import { ExportacaoAdmin } from "@/components/ExportacaoAdmin";
import { MapaEventoAdmin } from "@/components/MapaEventoAdmin";
import { DuvidasAdmin } from "@/components/DuvidasAdmin";
import { PontoEncontroAdmin } from "@/components/PontoEncontroAdmin";
import { ManuaisAdmin } from "@/components/ManuaisAdmin";
import { CriancaFotosAdmin } from "@/components/CriancaFotosAdmin";
import { AcompanhamentoAdmin } from "@/components/AcompanhamentoAdmin";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth, isEquipeAppSomenteUsuarios } from "@/lib/auth";
import { RelogioAoVivo } from "@/components/RelogioAoVivo";
import { DisponibilidadeAdmin } from "@/components/DisponibilidadeAdmin";


export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel administrativo — SBPC 2026 na UFF" },
      { name: "description", content: "Painel da coordenação para acompanhar solicitações, locais, usuários e relatórios." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={["admin", "super", "coordenador", "equipe_app"]}>
      <AdminPage />
    </RequireAuth>
  ),

});

type SecaoId =
  | "visao"
  | "acompanhamento"
  | "solicitacoes"
  | "transporte"
  | "emergencias"
  | "duvidas"
  | "locais"
  | "mapa"
  | "ponto_encontro"
  | "qrcodes"
  | "usuarios"
  | "wpp_emergencia"
  | "config_central"
  | "disponibilidade"
  | "manuais"
  | "crianca_fotos"
  | "exportacao"
  | "relatorios";

const SECOES: { id: SecaoId; label: string; Icon: LucideIcon }[] = [
  { id: "acompanhamento", label: "Acompanhamento", Icon: KanbanSquare },
  { id: "visao", label: "Visão geral", Icon: BarChart3 },
  { id: "solicitacoes", label: "Solicitações de ajuda", Icon: Hand },
  { id: "transporte", label: "Transporte acessível", Icon: Bus },
  { id: "emergencias", label: "Emergências", Icon: Ambulance },
  { id: "duvidas", label: "Dúvidas recebidas", Icon: HelpCircle },
  { id: "locais", label: "Locais do evento", Icon: MapPin },
  { id: "mapa", label: "Mapa do evento", Icon: Map },
  { id: "ponto_encontro", label: "Ponto de encontro", Icon: Navigation },
  { id: "qrcodes", label: "QR codes", Icon: ScanLine },
  { id: "usuarios", label: "Usuários", Icon: UserCircle },
  { id: "wpp_emergencia", label: "Contatos WhatsApp (emergência)", Icon: MessageCircle },
  { id: "config_central", label: "Tempos de alerta (centrais)", Icon: Bell },
  { id: "disponibilidade", label: "Disponibilidade dos serviços", Icon: PowerOff },
  { id: "manuais", label: "Manuais", Icon: BookOpen },
  { id: "crianca_fotos", label: "Fotos de criança perdida", Icon: Baby },
  { id: "exportacao", label: "Exportação", Icon: Download },
  { id: "relatorios", label: "Relatórios", Icon: TrendingUp },
];

function AdminPage() {
  useLocaisSubscription();
  const auth = useAuth();
  // Equipe App (sem admin/super) só enxerga a gestão de usuários.
  const somenteUsuarios = isEquipeAppSomenteUsuarios(auth);


  const secoesVisiveis = somenteUsuarios ? SECOES.filter((s) => s.id === "usuarios") : SECOES;
  const [secaoRaw, setSecao] = useState<SecaoId>("acompanhamento");
  const secao: SecaoId = somenteUsuarios ? "usuarios" : secaoRaw;
  const navigate = useNavigate();
  const queryClient = useQueryClient();


  const handleSair = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <PageLayout
      title="Painel administrativo"
      intro={
        somenteUsuarios
          ? "Equipe App — gestão de contas de usuários da operação."
          : "Coordenação geral da SBPC 2026 — solicitações, locais, usuários e relatórios em um só lugar."
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <RelogioAoVivo />
        {somenteUsuarios ? null : (
          <>
            <Link
              to="/admin-simulacao"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 font-medium text-foreground hover:bg-primary/20"
            >
              <FlaskConical size={20} strokeWidth={2.25} aria-hidden="true" /> Abrir Simulação SBPC
            </Link>
            <Link
              to="/admin-teste-push"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 font-medium text-foreground hover:bg-primary/20"
            >
              <Bell size={20} strokeWidth={2.25} aria-hidden="true" /> Teste de push
            </Link>
          </>
        )}

        <button
          type="button"
          onClick={handleSair}
          className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-medium text-foreground hover:bg-secondary"
          title="Sair"
        >
          <LogOut size={16} aria-hidden="true" /> Sair
        </button>
      </div>
      {secao === "acompanhamento" ? (
        <div className="mb-6">
          <AcompanhamentoAdmin />
        </div>
      ) : null}

      <nav aria-label="Seções do painel" className="mb-6">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {secoesVisiveis.map((s) => {
            const ativo = secao === s.id;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setSecao(s.id)}
                  aria-pressed={ativo}
                  className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border px-4 py-6 text-center font-semibold transition ${
                    ativo
                      ? "border-primary bg-primary text-primary-foreground shadow-md"
                      : "border-border bg-card text-foreground shadow-sm hover:bg-secondary hover:shadow"
                  }`}
                >
                  <s.Icon size={28} aria-hidden="true" className="shrink-0" />
                  <span className="text-sm leading-tight">{s.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {secao === "visao" ? <VisaoGeral /> : null}
      
      {secao === "solicitacoes" ? <SolicitacoesAdmin /> : null}
      {secao === "transporte" ? <TransporteAdmin /> : null}
      {secao === "emergencias" ? <EmergenciasAdmin /> : null}
      {secao === "duvidas" ? <DuvidasAdmin /> : null}
      {secao === "locais" ? (
        <div className="grid gap-6">
          <LocaisEventoAdmin />
          <TiposLocalAdmin />
        </div>
      ) : null}
      {secao === "mapa" ? <MapaEventoAdmin /> : null}
      {secao === "ponto_encontro" ? <PontoEncontroAdmin /> : null}
      {secao === "qrcodes" ? <QRCodesAdmin /> : null}
      {secao === "usuarios" ? <UsuariosAdmin /> : null}
      {secao === "wpp_emergencia" ? <ContatosWhatsappAdmin /> : null}
      {secao === "config_central" ? <ConfigCentralAdmin /> : null}
      {secao === "disponibilidade" ? <DisponibilidadeAdmin /> : null}
      {secao === "manuais" ? <ManuaisAdmin /> : null}
      {secao === "crianca_fotos" ? <CriancaFotosAdmin /> : null}
      {secao === "exportacao" ? <ExportacaoAdmin /> : null}
      {secao === "relatorios" ? <Relatorios /> : null}
    </PageLayout>
  );
}

// ============================== VISÃO GERAL ==============================

function VisaoGeral() {
  const solicitacoes = useSolicitacoes();
  const stats = useMemo(() => computeStats(solicitacoes), [solicitacoes]);

  const cards: { label: string; value: string | number; tom: TomCard; sub?: string }[] = [
    { label: "Solicitações abertas", value: stats.abertas, tom: "warning" },
    { label: "Em atendimento", value: stats.emAtendimento, tom: "primary" },
    { label: "Concluídas", value: stats.concluidas, tom: "success" },
    { label: "Acessibilidade", value: stats.acessibilidade, tom: "accent" },
    { label: "Transporte acessível", value: stats.transporte, tom: "neutral" },
    { label: "Emergências registradas", value: stats.emergencias, tom: "destructive" },
    {
      label: "Tempo médio de atendimento",
      value: stats.tempoMedio ? formatarDuracao(stats.tempoMedio) : "— min",
      tom: "primary",
      sub: stats.tempoMedio ? "média real" : "ainda sem dados",
    },
    { label: "Total no banco", value: stats.total, tom: "neutral" },
  ];

  return (
    <section aria-labelledby="visao-h" className="grid gap-5">
      <h2 id="visao-h" className="sr-only">Visão geral</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((c) => (
          <CardKPI key={c.label} {...c} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Os números são atualizados em tempo real a partir do banco. Tempo médio considera o
        intervalo entre o registro e a conclusão de cada solicitação encerrada.
      </p>
    </section>
  );
}

type TomCard = "primary" | "success" | "warning" | "accent" | "neutral" | "destructive";
function CardKPI({ label, value, tom, sub }: { label: string; value: string | number; tom: TomCard; sub?: string }) {
  const bar: Record<TomCard, string> = {
    primary: "bg-primary",
    success: "bg-success",
    warning: "bg-warning",
    accent: "bg-accent",
    neutral: "bg-muted-foreground/40",
    destructive: "bg-destructive",
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="font-display text-2xl font-semibold text-foreground sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
      {sub ? <p className="mt-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">{sub}</p> : null}
      <span aria-hidden="true" className={`mt-3 block h-1 w-10 rounded-full ${bar[tom]}`} />
    </div>
  );
}

function computeStats(arr: Solicitacao[]) {
  const ABERTAS: StatusSolicitacao[] = ["aguardando", "aguardando_coordenacao", "emergencia_registrada"];
  const EM_AT: StatusSolicitacao[] = [
    "designado",
    "a_caminho",
    "iniciado",
    "embarcado",
    "ciencia_confirmada",
    "equipe_acionada",
  ];
  let tempoSoma = 0;
  let tempoN = 0;
  for (const s of arr) {
    if (s.status === "concluido") {
      const fim = s.historico.find((h) => h.status === "concluido")?.em;
      if (fim) {
        tempoSoma += fim - s.criadaEm;
        tempoN++;
      }
    }
  }
  return {
    total: arr.length,
    abertas: arr.filter((s) => ABERTAS.includes(s.status)).length,
    emAtendimento: arr.filter((s) => EM_AT.includes(s.status)).length,
    concluidas: arr.filter((s) => s.status === "concluido").length,
    canceladas: arr.filter((s) => s.status === "cancelada").length,
    acessibilidade: arr.filter((s) => s.tipo === "acessibilidade").length,
    transporte: arr.filter((s) => s.tipo === "transporte").length,
    emergencias: arr.filter((s) => s.tipo === "emergencia").length,
    tempoMedio: tempoN > 0 ? tempoSoma / tempoN : 0,
  };
}

function formatarDuracao(ms: number) {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return `${h}h ${r.toString().padStart(2, "0")}m`;
}

// ============================== TABELA REUTILIZÁVEL ==============================

function TabelaSolicitacoes({ items, vazio }: { items: Solicitacao[]; vazio: string }) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
        {vazio}
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-secondary text-foreground">
          <tr>
            <th scope="col" className="px-4 py-2.5 text-xs font-semibold">Protocolo</th>
            <th scope="col" className="px-4 py-2.5 text-xs font-semibold">Tipo</th>
            <th scope="col" className="px-4 py-2.5 text-xs font-semibold">Status</th>
            <th scope="col" className="px-4 py-2.5 text-xs font-semibold">Prioridade</th>
            <th scope="col" className="px-4 py-2.5 text-xs font-semibold">Origem</th>
            <th scope="col" className="px-4 py-2.5 text-xs font-semibold">Monitor</th>
            <th scope="col" className="px-4 py-2.5 text-xs font-semibold">Quando</th>
          </tr>
        </thead>
        <tbody>
          {items.map((s) => {
            const t = TIPO_META[s.tipo];
            const st = statusMeta(s.status);
            const pr = PRIORIDADE_META[s.prioridade];
            const origem = nomeLocal(s.origemLocalId) ?? s.origemDescricao ?? "—";
            return (
              <tr key={s.protocolo} className="border-t border-border">
                <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{s.protocolo}</td>
                <td className="px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5"><t.Icon size={16} strokeWidth={2.25} aria-hidden="true" /> {t.label}</span>
                </td>
                <td className="px-4 py-2.5">
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs ${st.cls}`}>
                    <span aria-hidden="true" className={`size-1.5 rounded-full ${st.dot}`} />
                    {st.label}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs ${pr.cls}`}>
                    {pr.label}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{origem}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{s.monitor?.nome ?? "—"}</td>
                <td className="px-4 py-2.5 text-muted-foreground">
                  {new Date(s.criadaEm).toLocaleString("pt-BR", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function nomeLocal(id: string | null | undefined) {
  if (!id) return null;
  return LOCAIS.find((l) => l.id === id)?.nome ?? null;
}

// ============================== SOLICITAÇÕES ==============================

function SolicitacoesAdmin() {
  const solicitacoes = useSolicitacoes();
  const [busca, setBusca] = useState("");
  const [tipoF, setTipoF] = useState<"todas" | TipoAjuda>("todas");
  const [statusF, setStatusF] = useState<"todas" | "abertas" | "andamento" | "concluidas" | "canceladas">("todas");

  const filtradas = useMemo(() => {
    return solicitacoes.filter((s) => {
      if (tipoF !== "todas" && s.tipo !== tipoF) return false;
      if (statusF === "abertas" && !["aguardando", "aguardando_coordenacao", "emergencia_registrada"].includes(s.status)) return false;
      if (statusF === "andamento" && !["designado", "a_caminho", "iniciado", "embarcado", "ciencia_confirmada", "equipe_acionada"].includes(s.status)) return false;
      if (statusF === "concluidas" && s.status !== "concluido") return false;
      if (statusF === "canceladas" && s.status !== "cancelada") return false;
      if (busca) {
        const q = busca.toLowerCase();
        const hay = `${s.protocolo} ${s.nomeUsuario ?? ""} ${s.observacoes ?? ""} ${s.origemDescricao ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [solicitacoes, busca, tipoF, statusF]);

  return (
    <section className="grid gap-4" aria-labelledby="sol-h">
      <h2 id="sol-h" className="sr-only">Solicitações de ajuda</h2>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input
          type="search"
          placeholder="Buscar por protocolo, nome ou texto…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="min-h-11 rounded-xl border border-input bg-card px-4 py-2 text-sm"
          aria-label="Buscar solicitações"
        />
        <select
          value={tipoF}
          onChange={(e) => setTipoF(e.target.value as typeof tipoF)}
          className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm"
          aria-label="Filtrar por tipo"
        >
          <option value="todas">Todos os tipos</option>
          {(Object.keys(TIPO_META) as TipoAjuda[]).map((t) => (
            <option key={t} value={t}>{TIPO_META[t].label}</option>
          ))}
        </select>
        <select
          value={statusF}
          onChange={(e) => setStatusF(e.target.value as typeof statusF)}
          className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm"
          aria-label="Filtrar por status"
        >
          <option value="todas">Todos os status</option>
          <option value="abertas">Abertas</option>
          <option value="andamento">Em andamento</option>
          <option value="concluidas">Concluídas</option>
          <option value="canceladas">Canceladas</option>
        </select>
      </div>
      <p className="text-xs text-muted-foreground">
        {filtradas.length} de {solicitacoes.length} solicitações.
      </p>
      <TabelaSolicitacoes items={filtradas} vazio="Nenhuma solicitação encontrada com esses filtros." />
    </section>
  );
}

// ============================== TRANSPORTE ==============================

function TransporteAdmin() {
  const solicitacoes = useSolicitacoes();
  const items = useMemo(() => solicitacoes.filter((s) => s.tipo === "transporte"), [solicitacoes]);
  const fila = items.filter((s) =>
    ["aguardando_coordenacao", "designado", "a_caminho", "embarcado"].includes(s.status),
  );
  const encerradas = items.filter((s) => ["concluido", "cancelada"].includes(s.status));

  return (
    <section aria-labelledby="tr-h" className="grid gap-5">
      <h2 id="tr-h" className="text-lg font-semibold text-foreground">Transporte acessível</h2>
      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Fila de pedidos ({fila.length})
        </h3>
        <TabelaSolicitacoes items={fila} vazio="Sem pedidos ativos de transporte." />
        <Link to="/monitor" className="mt-3 inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-[color:var(--sbpc-blue)]">
          Abrir painel da coordenação
        </Link>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Encerradas ({encerradas.length})
        </h3>
        <TabelaSolicitacoes items={encerradas} vazio="Sem atendimentos encerrados ainda." />
      </div>
    </section>
  );
}

// ============================== EMERGÊNCIAS ==============================

function EmergenciasAdmin() {
  const solicitacoes = useSolicitacoes();
  const items = useMemo(() => solicitacoes.filter((s) => s.tipo === "emergencia"), [solicitacoes]);
  const ativas = items.filter((s) => !["concluido", "cancelada"].includes(s.status));
  const encerradas = items.filter((s) => ["concluido", "cancelada"].includes(s.status));

  return (
    <section aria-labelledby="em-h" className="grid gap-5">
      <h2 id="em-h" className="text-lg font-semibold text-foreground">Emergências médicas</h2>
      <div className="rounded-2xl border-2 border-destructive/50 bg-destructive/5 p-4 text-sm">
        <p className="font-semibold text-foreground">
          {ativas.length} emergência{ativas.length === 1 ? "" : "s"} ativa{ativas.length === 1 ? "" : "s"}
        </p>
        <p className="mt-1 text-muted-foreground">
          O fluxo (confirmar ciência → equipe acionada → atendimento → encerrar) é operado no painel da coordenação.
        </p>
        <Link
          to="/monitor"
          className="mt-3 inline-flex min-h-10 items-center justify-center rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground"
        >
          Abrir painel de atendimento
        </Link>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Ativas</h3>
        <TabelaSolicitacoes items={ativas} vazio="Nenhuma emergência ativa." />
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Histórico</h3>
        <TabelaSolicitacoes items={encerradas} vazio="Sem emergências encerradas." />
      </div>
    </section>
  );
}




// QRCodesAdmin é importado de @/components/QRCodesAdmin



// ============================== RELATÓRIOS ==============================

const FILTROS_TIPO: { id: "todos" | Solicitacao["tipo"]; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "acessibilidade", label: "Acessibilidade" },
  { id: "transporte", label: "Transporte acessível" },
  { id: "emergencia", label: "Emergência médica" },
  { id: "crianca_perdida", label: "Criança perdida" },
];

function Relatorios() {
  const todas = useSolicitacoes();
  const [filtro, setFiltro] = useState<"todos" | Solicitacao["tipo"]>("todos");
  const solicitacoes = useMemo(
    () => (filtro === "todos" ? todas : todas.filter((s) => s.tipo === filtro)),
    [todas, filtro],
  );
  const porTipo = useMemo(() => agruparPorTipo(solicitacoes), [solicitacoes]);
  const porHora = useMemo(() => agruparPorHora(solicitacoes), [solicitacoes]);
  const porLocal = useMemo(() => agruparPorLocal(solicitacoes), [solicitacoes]);
  const porStatus = useMemo(() => agruparPorStatus(solicitacoes), [solicitacoes]);
  const porDia = useMemo(() => agruparPorDia(solicitacoes), [solicitacoes]);
  const stats = useMemo(() => computeStats(solicitacoes), [solicitacoes]);
  const ciclo = useMemo(() => cicloDeVidaAcessibilidade(solicitacoes), [solicitacoes]);

  const exportar = () => baixarCSV(solicitacoes);

  return (
    <section className="grid gap-5" aria-labelledby="rel-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="rel-h" className="text-lg font-semibold text-foreground">Relatórios</h2>
        <button
          type="button"
          onClick={exportar}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-[color:var(--sbpc-blue)]"
          disabled={solicitacoes.length === 0}
        >
          <span aria-hidden="true">⬇️</span> Exportar CSV ({solicitacoes.length})
        </button>
      </div>

      <div className="rounded-2xl border border-border bg-card p-3">
        <p id="rel-filtro-h" className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Tipo de chamado
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="rel-filtro-h">
          {FILTROS_TIPO.map((f) => {
            const ativo = filtro === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltro(f.id)}
                aria-pressed={ativo}
                className={`min-h-9 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  ativo
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-secondary"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Resumo label="Total no filtro" value={solicitacoes.length} />
        <Resumo label="Em andamento" value={stats.abertas + stats.emAtendimento} />
        <Resumo label="Concluídas" value={stats.concluidas} />
        <Resumo label="Canceladas" value={stats.canceladas} />
        <Resumo label="Tempo médio até conclusão" value={stats.tempoMedio ? formatarDuracao(stats.tempoMedio) : "—"} />
        <Resumo
          label="Taxa de conclusão"
          value={
            solicitacoes.length > 0
              ? `${Math.round((stats.concluidas / solicitacoes.length) * 100)}%`
              : "—"
          }
        />
      </div>

      <Bloco titulo="Total de atendimentos por tipo">
        <Barras dados={porTipo} />
      </Bloco>

      <Bloco titulo="Atendimentos por horário (hora do dia)">
        <Barras dados={porHora} />
      </Bloco>

      <Bloco titulo="Atendimentos por dia">
        <Barras dados={porDia} />
      </Bloco>

      <Bloco titulo="Situação atual dos chamados">
        <Barras dados={porStatus} />
      </Bloco>

      <Bloco titulo="Atendimentos por local (top 10)">
        <Barras dados={porLocal.slice(0, 10)} />
      </Bloco>

      <div className="rounded-2xl border border-border bg-card p-4">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Ciclo de vida — Central de Acessibilidade
        </h3>
        <p className="mt-1 mb-3 text-xs text-muted-foreground">
          Acessibilidade e transporte acessível ({ciclo.total} chamado{ciclo.total === 1 ? "" : "s"} no filtro).
          Tempos calculados a partir do histórico de cada chamado.
        </p>
        {ciclo.total === 0 ? (
          <p className="text-sm text-muted-foreground">Sem chamados dessas centrais no filtro atual.</p>
        ) : (
          <div className="grid gap-2">
            {ciclo.etapas.map((e) => (
              <div key={e.label} className="rounded-xl border border-border bg-background px-3 py-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="text-sm font-semibold text-foreground">{e.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {e.n} chamado{e.n === 1 ? "" : "s"}
                  </p>
                </div>
                <dl className="mt-1 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Médio</dt>
                    <dd className="tabular-nums font-semibold text-foreground">
                      {e.media != null ? formatarDuracao(e.media) : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Mediana</dt>
                    <dd className="tabular-nums font-semibold text-foreground">
                      {e.mediana != null ? formatarDuracao(e.mediana) : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Máximo</dt>
                    <dd className="tabular-nums font-semibold text-foreground">
                      {e.max != null ? formatarDuracao(e.max) : "—"}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

const TIPOS_ACESSIBILIDADE: Solicitacao["tipo"][] = ["acessibilidade", "transporte"];

function primeiroEm(s: Solicitacao, status: StatusSolicitacao[]): number | null {
  const h = s.historico.find((x) => (status as string[]).includes(x.status));
  return h ? h.em : null;
}

function resumoTempos(valores: number[]) {
  if (valores.length === 0) return { n: 0, media: null, mediana: null, max: null };
  const ord = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ord.length / 2);
  const mediana = ord.length % 2 === 0 ? (ord[meio - 1] + ord[meio]) / 2 : ord[meio];
  return {
    n: valores.length,
    media: valores.reduce((a, b) => a + b, 0) / valores.length,
    mediana,
    max: ord[ord.length - 1],
  };
}

function cicloDeVidaAcessibilidade(arr: Solicitacao[]) {
  const itens = arr.filter((s) => TIPOS_ACESSIBILIDADE.includes(s.tipo));
  const ateTriagem: number[] = [];
  const ateDesignacao: number[] = [];
  const ateAtendimento: number[] = [];
  const emAtendimento: number[] = [];
  const ateConclusao: number[] = [];

  for (const s of itens) {
    const inicio = s.criadaEm;
    const triagem = primeiroEm(s, ["aguardando_coordenacao", "designado", "encaminhada"]);
    const designado = primeiroEm(s, ["designado"]);
    const atendendo = primeiroEm(s, ["a_caminho", "iniciado", "embarcado"]);
    const fim = primeiroEm(s, ["concluido"]);

    if (triagem != null) ateTriagem.push(triagem - inicio);
    if (designado != null) ateDesignacao.push(designado - inicio);
    if (atendendo != null) ateAtendimento.push(atendendo - inicio);
    if (atendendo != null && fim != null && fim >= atendendo) emAtendimento.push(fim - atendendo);
    if (fim != null) ateConclusao.push(fim - inicio);
  }

  return {
    total: itens.length,
    etapas: [
      { label: "Abertura → triagem", ...resumoTempos(ateTriagem) },
      { label: "Abertura → designação", ...resumoTempos(ateDesignacao) },
      { label: "Abertura → início do atendimento", ...resumoTempos(ateAtendimento) },
      { label: "Início do atendimento → conclusão", ...resumoTempos(emAtendimento) },
      { label: "Abertura → conclusão (total)", ...resumoTempos(ateConclusao) },
    ],
  };
}

function agruparPorStatus(arr: Solicitacao[]) {
  const acc: Record<string, number> = {};
  for (const s of arr) {
    const label = statusMeta(s.status).label;
    acc[label] = (acc[label] ?? 0) + 1;
  }
  return Object.entries(acc).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

function agruparPorDia(arr: Solicitacao[]) {
  const acc: Record<string, number> = {};
  for (const s of arr) {
    const d = new Date(s.criadaEm);
    const label = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    acc[label] = (acc[label] ?? 0) + 1;
  }
  return Object.entries(acc).map(([label, value]) => ({ label, value })).sort((a, b) => a.label.localeCompare(b.label));
}


function Resumo({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-2xl font-display font-semibold text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</h3>
      {children}
    </div>
  );
}

function Barras({ dados }: { dados: { label: string; value: number }[] }) {
  const max = Math.max(1, ...dados.map((d) => d.value));
  if (dados.length === 0) {
    return <p className="text-sm text-muted-foreground">Sem dados ainda.</p>;
  }
  return (
    <ul className="grid gap-1.5">
      {dados.map((d) => (
        <li key={d.label} className="grid grid-cols-[140px_1fr_40px] items-center gap-2 text-xs">
          <span className="truncate text-foreground" title={d.label}>{d.label}</span>
          <div className="h-2 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(d.value / max) * 100}%` }}
              aria-hidden="true"
            />
          </div>
          <span className="text-right tabular-nums text-muted-foreground">{d.value}</span>
        </li>
      ))}
    </ul>
  );
}

function agruparPorTipo(arr: Solicitacao[]) {
  const acc: Record<string, number> = {};
  for (const s of arr) {
    const label = TIPO_META[s.tipo].label;
    acc[label] = (acc[label] ?? 0) + 1;
  }
  return Object.entries(acc).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

function agruparPorHora(arr: Solicitacao[]) {
  const acc = new Array(24).fill(0) as number[];
  for (const s of arr) acc[new Date(s.criadaEm).getHours()]++;
  return acc.map((value, hora) => ({ label: `${hora.toString().padStart(2, "0")}h`, value }));
}

function agruparPorLocal(arr: Solicitacao[]) {
  const acc: Record<string, number> = {};
  for (const s of arr) {
    const label = nomeLocal(s.origemLocalId) ?? s.origemDescricao ?? "Não informado";
    acc[label] = (acc[label] ?? 0) + 1;
  }
  return Object.entries(acc).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

function baixarCSV(arr: Solicitacao[]) {
  const cols = [
    "protocolo",
    "tipo",
    "status",
    "prioridade",
    "criada_em",
    "concluida_em",
    "duracao_min",
    "nome_usuario",
    "contato",
    "origem",
    "origem_lat",
    "origem_lng",
    "destino",
    "monitor",
    "perfil_monitor",
    "veiculo",
    "responsavel",
    "necessidades",
    "observacoes",
  ];
  const esc = (v: unknown) => {
    if (v == null) return "";
    const s = String(v).replace(/"/g, '""');
    return /[",\n;]/.test(s) ? `"${s}"` : s;
  };
  const linhas = [cols.join(",")];
  for (const s of arr) {
    const fim = s.historico.find((h) => h.status === "concluido")?.em ?? null;
    const dur = fim ? Math.round((fim - s.criadaEm) / 60000) : "";
    linhas.push([
      s.protocolo,
      TIPO_META[s.tipo].label,
      statusMeta(s.status).label,
      PRIORIDADE_META[s.prioridade].label,
      new Date(s.criadaEm).toISOString(),
      fim ? new Date(fim).toISOString() : "",
      dur,
      s.nomeUsuario ?? "",
      s.contato ?? "",
      nomeLocal(s.origemLocalId) ?? s.origemDescricao ?? "",
      s.origemLat ?? "",
      s.origemLng ?? "",
      nomeLocal(s.destinoLocalId) ?? s.destinoDescricao ?? "",
      s.monitor?.nome ?? "",
      s.monitor?.perfil ?? "",
      s.veiculo ?? "",
      s.responsavel ?? "",
      (s.necessidades ?? []).join(" | "),
      s.observacoes ?? "",
    ].map(esc).join(","));
  }
  const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sbpc-solicitacoes-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
