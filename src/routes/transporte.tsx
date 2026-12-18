import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Accessibility, PersonStanding, Bus, MapPin, Info,
  type LucideIcon,
} from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { AvisoForaHorario } from "@/components/AvisoForaHorario";
import { useDisponibilidade } from "@/lib/disponibilidade";
import { MODO_DEMONSTRACAO, envioPublicoPermitido } from "@/lib/demonstracao";

import { FieldText, FieldTextarea } from "@/components/ui-bits";
import {
  SeletorLocalizacao,
  type LocalizacaoResolvida,
} from "@/components/SeletorLocalizacao";

import { LOCAIS, useLocaisSubscription, getLocalById } from "@/lib/locais";
import { solicitacoesStore, type Prioridade } from "@/lib/solicitacoes";
import { addProtocolo } from "@/lib/meus-protocolos";
import { useReadLocalFromSearch } from "@/components/LocationPanel";
import { coerceQcodeSearch } from "@/lib/qr-parse";
import { pontoEmbarqueMaisProximo } from "@/lib/pontos-embarque";
import {
  useIntervaloMotoristas,
  emIntervaloMotoristas,
  MENSAGEM_INTERVALO_MOTORISTAS,
} from "@/lib/intervalo-motoristas";

type SearchParams = { local?: string; qcode?: number };

export const Route = createFileRoute("/transporte")({
  validateSearch: (s: Record<string, unknown>): SearchParams => ({
    local: typeof s.local === "string" ? s.local : undefined,
    qcode: coerceQcodeSearch(s),
  }),

  head: () => ({
    meta: [
      { title: "Solicitar transporte acessível — SBPC 2026 na UFF" },
      {
        name: "description",
        content:
          "Solicite apoio de veículo adaptado para deslocamento no Campus do Gragoatá durante a SBPC.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://sbpc.lovable.app/transporte" },
      { property: "og:title", content: "Transporte acessível — SBPC 2026 na UFF" },
      { property: "og:description", content: "Solicite veículo adaptado para deslocamento no Campus do Gragoatá durante a SBPC 2026." },
      { property: "og:image", content: "https://sbpc.lovable.app/og-home.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://sbpc.lovable.app/og-home.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://sbpc.lovable.app/transporte" }],
  }),
  component: TransportePage,
});

type Necessidade = "cadeira" | "mobilidade";

const NECESSIDADES: { id: Necessidade; label: string; Icon: LucideIcon }[] = [
  { id: "cadeira", label: "Pessoa em cadeira de rodas", Icon: Accessibility },
  { id: "mobilidade", label: "Pessoa com mobilidade reduzida", Icon: PersonStanding },
];

// 27/07/2026 08:00 BRT = 11:00 UTC
const LIMITE_AVISO_VEICULO = Date.UTC(2026, 6, 27, 11, 0, 0);

function useAvisoVeiculoAtivo() {
  const [ativo, setAtivo] = useState(() => Date.now() < LIMITE_AVISO_VEICULO);
  useEffect(() => {
    if (!ativo) return;
    const ms = LIMITE_AVISO_VEICULO - Date.now();
    if (ms <= 0) {
      setAtivo(false);
      return;
    }
    const t = setTimeout(() => setAtivo(false), ms);
    return () => clearTimeout(t);
  }, [ativo]);
  return ativo;
}

function TransportePage() {
  useLocaisSubscription();
  const disponibilidade = useDisponibilidade("transporte");
  const foraHorario = disponibilidade.bloqueado && !MODO_DEMONSTRACAO;

  const navigate = useNavigate();
  const { local, qcode } = Route.useSearch();
  useReadLocalFromSearch(local, qcode);

  const [localizacao, setLocalizacao] = useState<LocalizacaoResolvida | null>(null);

  const [nome, setNome] = useState("");
  const [contato, setContato] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [necessidade, setNecessidade] = useState<Necessidade | null>(null);
  const [numPessoas, setNumPessoas] = useState<number>(0);
  const [observacoes, setObservacoes] = useState("");
  const urgencia: Prioridade = "normal";
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const avisoVeiculoAtivo = useAvisoVeiculoAtivo();
  const intervaloMotoristas = useIntervaloMotoristas();


  const locaisSelecionaveis = LOCAIS.filter(
    (l) => l.listarEmTransporte && !l.tipos.includes("ponto_embarque") && l.latitude != null && l.longitude != null,
  );


  // Local de destino
  const destinoLocal = destinoId ? LOCAIS.find((l) => l.id === destinoId) ?? null : null;

  // Ponto de embarque derivado da localização informada
  const pontoEmbarque = useMemo(() => {
    if (!localizacao || !localizacao.ok) return null;
    if (localizacao.localId) {
      const l = getLocalById(localizacao.localId);
      if (l?.pontoEmbarqueId) return getLocalById(l.pontoEmbarqueId) ?? null;
    }
    if (localizacao.lat != null && localizacao.lng != null) {
      return pontoEmbarqueMaisProximo(localizacao.lat, localizacao.lng);
    }
    return null;
  }, [localizacao]);

  const pontoDesembarque = destinoLocal?.pontoEmbarqueId
    ? getLocalById(destinoLocal.pontoEmbarqueId) ?? null
    : null;

  const mesmoPonto = Boolean(
    pontoEmbarque && pontoDesembarque && pontoEmbarque.id === pontoDesembarque.id,
  );

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envioPublicoPermitido()) {
      setErro("Modo de demonstração: os serviços estão encerrados e o envio de solicitações está desativado.");
      return;
    }
    if (enviando) return;

    if (emIntervaloMotoristas()) {
      setErro(MENSAGEM_INTERVALO_MOTORISTAS);
      return;
    }

    if (mesmoPonto) {
      setErro(
        "O ponto de desembarque é o mesmo do embarque. Solicite o apoio para mobilidade reduzida.",
      );
      return;
    }




    if (!nome.trim()) {
      setErro("Informe seu nome.");
      return;
    }
    if (!contato.trim() || contato.replace(/\D/g, "").length < 8) {
      setErro("Informe um telefone de contato válido.");
      return;
    }

    // Origem
    if (!localizacao || !localizacao.ok) {
      setErro("Informe onde você está: selecione um local, fotografe um QR code, use o GPS ou descreva o local.");
      return;
    }
    const origemLocalId = localizacao.localId;
    const origemLat = localizacao.lat;
    const origemLng = localizacao.lng;
    const origemBase = localizacao.descricao;
    const origemTipo = localizacao.origemTipo;

    if (!destinoLocal) {
      setErro("Selecione o local de destino na lista.");
      return;
    }

    if (!necessidade) {
      setErro("Selecione o perfil de acessibilidade.");
      return;
    }

    const origemDescricao = pontoEmbarque
      ? `${origemBase} (embarque em ${pontoEmbarque.nome})`
      : origemBase;
    const destinoBase = `${destinoLocal.nome}${destinoLocal.referencia ? ` — ${destinoLocal.referencia}` : ""}`;
    const destinoDescricao = pontoDesembarque
      ? `${destinoBase} (desembarque em ${pontoDesembarque.nome})`
      : destinoBase;

    setErro(null);
    setEnviando(true);
    try {
      const nova = await solicitacoesStore.create({
        tipo: "transporte",
        statusInicial: "aguardando_coordenacao",
        prioridade: urgencia,
        nomeUsuario: nome.trim() || undefined,
        contato: contato.trim(),
        origemLocalId,
        origemDescricao,
        origemTipo,
        origemLat,
        origemLng,
        destinoLocalId: destinoLocal.id,
        destinoDescricao,
        necessidades: [NECESSIDADES.find((n) => n.id === necessidade)!.label],
        observacoes: observacoes.trim() || undefined,
        numeroPessoas: numPessoas,
      });
      addProtocolo({ protocolo: nova.protocolo, tipo: nova.tipo, criadaEm: nova.criadaEm });
      navigate({ to: "/solicitacao/$protocolo", params: { protocolo: nova.protocolo } });
    } catch (err) {
      console.error(err);
      setErro("Não foi possível enviar agora. Tente novamente em instantes.");
      setEnviando(false);
    }
  };

  if (foraHorario) {
    return (
      <PageLayout
        title="Solicitar transporte acessível"
        intro="Use esta opção se você precisa de apoio de veículo adaptado para deslocamento no Campus do Gragoatá durante a SBPC."
        tone="transport"
      >
        <AvisoForaHorario servico="transporte" />
      </PageLayout>
    );
  }

  return (

    <PageLayout
      title="Solicitar transporte acessível"
      intro="Use esta opção se você precisa de apoio de veículo adaptado para deslocamento no Campus do Gragoatá durante a SBPC."
      tone="transport"
    >
      {avisoVeiculoAtivo && !MODO_DEMONSTRACAO ? (
        <div
          role="note"
          className="mb-4 flex items-start gap-3 rounded-2xl border-2 border-warning/60 bg-warning/10 px-4 py-3 text-sm text-foreground"
        >
          <Info size={20} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-foreground" />
          <p>
            O veículo acessível/adaptado estará disponível a partir das <strong>8 horas do dia 27/07 (segunda-feira)</strong>.
          </p>
        </div>
      ) : null}

      <div
        role="note"
        className="mb-4 flex items-start gap-3 rounded-2xl border-2 border-warning/60 bg-warning/10 px-4 py-3 text-sm text-foreground"
      >
        <Info size={20} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-foreground" />
        <p>
          <span className="font-semibold">Atenção:</span> este serviço destina-se{" "}
          <strong>exclusivamente ao transporte de pessoas com cadeira de rodas ou mobilidade reduzida</strong>.
          Não transporta itens ou objetos além dos utilizados para mobilidade, como cadeira de rodas.
        </p>
      </div>

      <div
        role="note"
        className="mb-4 flex items-start gap-3 rounded-2xl border-2 border-warning/60 bg-warning/10 px-4 py-3 text-sm text-foreground"
      >
        <Info size={20} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-foreground" />
        <p>
          O serviço <strong>não permite agendamento</strong> prévio e o atendimento será feito por ordem
          de recebimento. Caso sua solicitação não possa ser atendida, informaremos.
        </p>
      </div>


      {erro ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-foreground"
        >
          {erro}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          <legend className="text-sm font-semibold text-foreground">1. Quem é você?</legend>
          <FieldText id="nome" label="Como quer ser chamado?" value={nome} onChange={setNome} placeholder="Ex.: Maria" required />
          <FieldText
            id="contato"
            label="Telefone ou WhatsApp"
            value={contato}
            onChange={setContato}
            placeholder="(21) 9 9999-0000"
            type="tel"
            required
          />
        </fieldset>

        <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          <legend className="text-sm font-semibold text-foreground">2. Onde você está agora? <span className="text-destructive">*</span><span className="sr-only">obrigatório</span></legend>
          <SeletorLocalizacao
            onChange={setLocalizacao}
            nomeGrupo="origem-transporte"
            filtrarLocais={(l) => l.listarEmTransporte && !l.tipos.includes("ponto_embarque")}
          />
          <PontoDerivado tipo="embarque" ponto={pontoEmbarque} origemDefinida={!!localizacao?.ok} />
        </fieldset>

        <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          <legend className="text-sm font-semibold text-foreground">3. Local de destino</legend>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-foreground">
              Escolher local do evento <span className="text-destructive">*</span>
              <span className="sr-only">obrigatório</span>
            </span>
            <select
              value={destinoId}
              onChange={(e) => setDestinoId(e.target.value)}
              required
              className="min-h-12 rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground"
            >
              <option value="">— Selecione um local —</option>
              {locaisSelecionaveis.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </select>
          </label>
          <PontoDerivado tipo="desembarque" ponto={pontoDesembarque} origemDefinida={!!destinoLocal} />
        </fieldset>


        <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
          <legend className="text-sm font-semibold text-foreground">
            4. Perfil de acessibilidade <span className="text-destructive">*</span>
            <span className="sr-only">obrigatório</span>
          </legend>
          <div className="grid grid-cols-1 gap-2">
            {NECESSIDADES.map((n) => {
              const checked = necessidade === n.id;
              return (
                <label
                  key={n.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition ${
                    checked ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-secondary"
                  }`}
                >
                  <input
                    type="radio"
                    name="necessidade"
                    value={n.id}
                    checked={checked}
                    required
                    onChange={() => setNecessidade(n.id)}
                    className="size-5 accent-[color:var(--primary)]"
                  />
                  <n.Icon size={22} aria-hidden="true" className="text-foreground" />
                  <span className="text-base font-medium text-foreground">{n.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          <legend className="text-sm font-semibold text-foreground">5. Número de acompanhantes (máximo 1)</legend>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setNumPessoas((n) => Math.max(0, n - 1))}
              aria-label="Diminuir"
              className="size-12 rounded-xl border border-border bg-card text-xl font-semibold hover:bg-secondary"
            >
              −
            </button>
            <input
              aria-label="Número de acompanhantes"
              type="number"
              min={0}
              max={1}
              value={numPessoas}
              onChange={(e) => setNumPessoas(Math.max(0, Math.min(1, Number(e.target.value) || 0)))}
              className="min-h-12 w-20 rounded-xl border border-input bg-card px-3 py-2 text-center text-base font-semibold text-foreground"
            />
            <button
              type="button"
              onClick={() => setNumPessoas((n) => Math.min(1, n + 1))}
              aria-label="Aumentar"
              className="size-12 rounded-xl border border-border bg-card text-xl font-semibold hover:bg-secondary"
            >
              +
            </button>
            <span className="text-sm text-muted-foreground">
              {numPessoas === 1 ? "acompanhante" : "acompanhantes"}
            </span>
          </div>
        </fieldset>

        <FieldTextarea
          id="obs"
          label="6. Observações"
          value={observacoes}
          onChange={setObservacoes}
          placeholder="Algo que o motorista deve saber"
        />


        {intervaloMotoristas ? (
          <div
            role="status"
            className="mt-2 flex items-start gap-3 rounded-xl border-2 border-warning/60 bg-warning/10 px-4 py-3 text-base font-semibold text-foreground"
          >
            <Info size={22} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-foreground" />
            <span>{MENSAGEM_INTERVALO_MOTORISTAS}</span>
          </div>
        ) : mesmoPonto ? (
          <div
            role="status"
            className="mt-2 flex items-start gap-3 rounded-xl border-2 border-warning/60 bg-warning/10 px-4 py-3 text-base font-semibold text-foreground"
          >
            <Info size={22} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-foreground" />
            <span>
              Quando o sistema informar local de desembarque igual ao de embarque, é porque há
              acessibilidade do trajeto ou não há rota de veículo. Nesse caso, você pode solicitar o{" "}
              <Link
                to="/acessibilidade"
                search={{ apoio: "mobilidade" }}
                className="font-bold underline underline-offset-2"
              >
                apoio para mobilidade aqui
              </Link>
              .
            </span>
          </div>
        ) : (
          <button
            type="submit"
            disabled={enviando || MODO_DEMONSTRACAO}
            data-tone="transport"
            className="mt-2 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-card-transport px-6 py-3 text-base font-semibold text-card-on-color shadow-sm hover:brightness-105 disabled:opacity-60"
          >
            <Bus size={20} aria-hidden="true" />
            {MODO_DEMONSTRACAO ? "Envio desativado — demonstração" : enviando ? "Enviando…" : "Solicitar transporte"}
          </button>
        )}


        <p className="text-xs text-muted-foreground">
          Este formulário demonstra como o transporte era solicitado durante o evento. Os serviços estão encerrados.
        </p>
      </form>
    </PageLayout>
  );
}

function PontoDerivado({
  tipo,
  ponto,
  origemDefinida,
}: {
  tipo: "embarque" | "desembarque";
  ponto: { nome: string; referencia?: string | null } | null;
  origemDefinida: boolean;
}) {
  if (ponto) {
    return (
      <div className="flex items-start gap-3 rounded-xl border-2 border-card-transport/60 bg-card-transport/10 px-4 py-3 text-sm">
        <MapPin size={22} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0 text-card-transport" />
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-card-transport">
            Ponto de {tipo} sugerido
          </div>
          <div className="text-base font-semibold text-foreground">{ponto.nome}</div>
          {ponto.referencia ? (
            <div className="text-xs text-muted-foreground">{ponto.referencia}</div>
          ) : null}
        </div>
      </div>
    );
  }
  if (origemDefinida) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        <Info size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span>Ponto de {tipo} será definido pela central.</span>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
      <MapPin size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span>
        {tipo === "embarque"
          ? "Ao definir onde você está, mostraremos o ponto de embarque sugerido."
          : "Ao escolher o destino, mostraremos o ponto de desembarque sugerido."}
      </span>
    </div>
  );
}
