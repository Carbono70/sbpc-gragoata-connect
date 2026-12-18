import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Handshake, EarOff, EyeOff, Accessibility, HandHelping, Send,
  type LucideIcon,
} from "lucide-react";
import { NeurodivergentInfinityIcon } from "@/components/icons/NeurodivergentInfinityIcon";
import { SixtyPlusIcon } from "@/components/icons/SixtyPlusIcon";
import type { ComponentType, SVGProps } from "react";
import { PageLayout } from "@/components/PageLayout";
import { AvisoForaHorario } from "@/components/AvisoForaHorario";
import { useDisponibilidade } from "@/lib/disponibilidade";
import { MODO_DEMONSTRACAO, envioPublicoPermitido } from "@/lib/demonstracao";

import { FieldText, FieldTextarea } from "@/components/ui-bits";
import { useLocaisSubscription } from "@/lib/locais";
import {
  SeletorLocalizacao,
  type LocalizacaoResolvida,
} from "@/components/SeletorLocalizacao";
import { solicitacoesStore } from "@/lib/solicitacoes";
import { addProtocolo } from "@/lib/meus-protocolos";

type TipoApoioId = "nao_sei" | "surdez" | "visual" | "neuro" | "mobilidade" | "idoso" | "cuidador";

export const Route = createFileRoute("/acessibilidade")({
  head: () => ({
    meta: [
      { title: "Apoio de acessibilidade — SBPC 2026 na UFF" },
      {
        name: "description",
        content: "Solicite apoio especializado de acessibilidade no Campus do Gragoatá durante a SBPC 2026.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://sbpc.lovable.app/acessibilidade" },
      { property: "og:title", content: "Apoio de acessibilidade — SBPC 2026 na UFF" },
      {
        property: "og:description",
        content:
          "Apoio especializado para PcD, mobilidade reduzida, idosos e neurodivergentes durante a SBPC 2026.",
      },
    ],
    links: [{ rel: "canonical", href: "https://sbpc.lovable.app/acessibilidade" }],
  }),
  validateSearch: (s: Record<string, unknown>): { apoio?: TipoApoioId } => {
    const ids: TipoApoioId[] = ["nao_sei", "surdez", "visual", "neuro", "mobilidade", "idoso", "cuidador"];
    const v = typeof s.apoio === "string" ? (s.apoio as TipoApoioId) : undefined;
    return { apoio: v && ids.includes(v) ? v : undefined };
  },
  component: AcessibilidadePage,
});

type ApoioIcon = LucideIcon | ComponentType<{ size?: number; strokeWidth?: number; className?: string } & Record<string, unknown>>;

type ApoioMeta = {
  id: TipoApoioId;
  label: string;
  descricao: string;
  Icon: ApoioIcon;
  necessidades: string[];
  subOpcoes?: string[];
};

const TIPOS_APOIO: ApoioMeta[] = [
  {
    id: "neuro",
    label: "Apoio para pessoas neurodivergentes",
    descricao: "",
    Icon: NeurodivergentInfinityIcon,
    necessidades: ["neuro"],
    subOpcoes: [
      "Estou com sobrecarga sensorial",
      "Preciso de um local tranquilo",
      "Estou ansioso(a)",
      "Estou com dificuldade para me comunicar",
      "Preciso de comunicação objetiva",
    ],
  },
  {
    id: "surdez",
    label: "Apoio para pessoas surdas ou com deficiência auditiva",
    descricao: "",
    Icon: EarOff,
    necessidades: ["surdez"],
    subOpcoes: [
      "Preciso de intérprete de Libras",
      "Preciso de auxílio para leitura de informações",
    ],
  },
  {
    id: "visual",
    label: "Apoio para pessoas com deficiência visual",
    descricao: "",
    Icon: EyeOff,
    necessidades: ["visual"],
    subOpcoes: [
      "Preciso de guia humano",
      "Preciso de leitura assistida",
      "Preciso de auxílio para localização",
    ],
  },
  {
    id: "mobilidade",
    label: "Apoio para mobilidade reduzida",
    descricao: "Preciso de cadeira de rodas ou apoio humano",
    Icon: Accessibility,
    necessidades: ["mobilidade"],
    subOpcoes: [
      "Preciso de cadeira de rodas",
      "Preciso de apoio para deslocamento",
      "Preciso de rota acessível (rampa, elevador)",
      "Preciso de assistência humana para locomoção",
    ],
  },
  {
    id: "cuidador",
    label: "Apoio de cuidador",
    descricao: "",
    Icon: HandHelping,
    necessidades: ["cuidador"],
    subOpcoes: [
      "Auxílio para alimentação",
      "Auxílio para cuidados de higiene",
    ],
  },
  {
    id: "idoso",
    label: "Apoio para pessoa idosa",
    descricao: "",
    Icon: SixtyPlusIcon,
    necessidades: ["idoso"],
    subOpcoes: [
      "Preciso de acompanhamento durante o trajeto",
      "Preciso de prioridade no atendimento",
      "Preciso de apoio para subir escadas",
    ],
  },
  {
    id: "nao_sei",
    label: "Não sei qual opção escolher",
    descricao: "Tudo bem. Um monitor vai até você para entender a necessidade.",
    Icon: Handshake,
    necessidades: ["sem_categoria"],
  },
];

function AcessibilidadePage() {
  useLocaisSubscription();
  const foraHorario = useDisponibilidade("acessibilidade").bloqueado && !MODO_DEMONSTRACAO;

  const navigate = useNavigate();
  const { apoio: apoioInicial } = Route.useSearch();

  const [tipoApoio, setTipoApoio] = useState<TipoApoioId | "">(apoioInicial ?? "");
  const [subOpcao, setSubOpcao] = useState<string>("");
  const [subOpcaoLivre, setSubOpcaoLivre] = useState<string>("");
  const [nome, setNome] = useState("");
  const [contato, setContato] = useState("");
  const [descricao, setDescricao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [localizacao, setLocalizacao] = useState<LocalizacaoResolvida | null>(null);

  const apoio = useMemo(() => TIPOS_APOIO.find((t) => t.id === tipoApoio), [tipoApoio]);
  const isSelected = (id: TipoApoioId) => tipoApoio === id;


  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envioPublicoPermitido()) {
      setErro("Modo de demonstração: os serviços estão encerrados e o envio de solicitações está desativado.");
      return;
    }
    if (enviando) return;

    if (tipoApoio === "") {
      setErro("Selecione o tipo de apoio.");
      return;
    }

    if (!nome.trim()) {
      setErro("Informe como quer ser chamado.");
      return;
    }

    const apoioSelecionado = TIPOS_APOIO.find((t) => t.id === tipoApoio)!;

    if (!localizacao || !localizacao.ok) {
      setErro("Informe onde você está: selecione um local, fotografe um QR code, use o GPS ou descreva o local.");
      return;
    }
    const origemLocalId = localizacao.localId;
    const origemDescricao = localizacao.descricao;
    const origemLat = localizacao.lat;
    const origemLng = localizacao.lng;

    if (!contato.trim()) {
      setErro("Informe um telefone de contato.");
      return;
    }

    setErro(null);
    setEnviando(true);
    try {
      const origemTipo = localizacao.origemTipo;
      const nova = await solicitacoesStore.create({
        tipo: "acessibilidade",
        prioridade: "normal",
        nomeUsuario: nome.trim(),
        contato: contato.trim(),
        origemLocalId,
        origemDescricao,
        origemLat,
        origemLng,
        origemTipo,
        necessidades: [
          ...apoioSelecionado.necessidades,
          subOpcao,
          subOpcaoLivre ? `Outro: ${subOpcaoLivre}` : "",
        ].filter(Boolean),
        observacoes: descricao.trim() || undefined,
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
        title="Apoio de acessibilidade"
        intro={MODO_DEMONSTRACAO ? "Conheça o formulário de apoio à acessibilidade utilizado durante a SBPC. Nenhum monitor será acionado." : "Conte o que você precisa. Um monitor especializado será acionado para ir até você."}
        tone="access"
      >
        <AvisoForaHorario servico="acessibilidade" />
      </PageLayout>
    );
  }

  return (

    <PageLayout
      title="Apoio de acessibilidade"
      intro={MODO_DEMONSTRACAO ? "Conheça o formulário de apoio à acessibilidade utilizado durante a SBPC. Nenhum monitor será acionado." : "Conte o que você precisa. Um monitor especializado será acionado para ir até você."}
      tone="access"
    >
      {erro ? (
        <div role="alert" className="mb-4 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-foreground">
          {erro}
        </div>
      ) : null}

      <form onSubmit={onSubmit} noValidate className="grid gap-6">
        <fieldset className="grid gap-2">
          <legend className="text-sm font-semibold text-foreground">1. Qual apoio você precisa? <span className="text-destructive">*</span><span className="sr-only">obrigatório</span></legend>
          <div className="grid grid-cols-1 gap-2">
            {tipoApoio ? (
              <div className="grid gap-2">
                {TIPOS_APOIO.filter((t) => t.id === tipoApoio).map((t) => {
                  const Icon = t.Icon;
                  return (
                    <div
                      key={t.id}
                      className="flex items-start gap-3 rounded-xl border-2 border-primary bg-primary/5 px-4 py-3"
                    >
                      <span
                        className="mt-0.5 inline-flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-primary bg-primary/10 text-primary"
                        aria-hidden="true"
                      >
                        <Icon size={28} strokeWidth={2.25} />
                      </span>
                      <div className="flex-1">
                        <p className="text-base font-semibold text-foreground">{t.label}</p>
                        {t.descricao ? <p className="mt-0.5 text-sm text-muted-foreground">{t.descricao}</p> : null}
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setTipoApoio("");
                    setSubOpcao("");
                    setSubOpcaoLivre("");
                  }}
                  className="self-start text-sm font-medium text-primary underline hover:text-[color:var(--sbpc-blue)]"
                >
                  Trocar opção
                </button>
              </div>
            ) : (
              TIPOS_APOIO.map((t) => {
                const checked = isSelected(t.id);
                return (
                  <label
                    key={t.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3 transition ${
                      checked ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-secondary"
                    }`}
                  >
                    <input
                      type="radio"
                      name="tipo-apoio"
                      value={t.id}
                      checked={checked}
                      onChange={() => {
                        setTipoApoio(t.id);
                        setSubOpcao("");
                        setSubOpcaoLivre("");
                      }}
                      className="mt-1 size-5 accent-[color:var(--primary)]"
                    />
                    <span
                      className={`mt-0.5 inline-flex size-12 shrink-0 items-center justify-center rounded-xl border-2 ${
                        checked ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-foreground"
                      }`}
                      aria-hidden="true"
                    >
                      <t.Icon size={28} strokeWidth={2.25} />
                    </span>
                    <div className="flex-1">
                      <p className="text-base font-semibold text-foreground">{t.label}</p>
                      {t.descricao ? <p className="mt-0.5 text-sm text-muted-foreground">{t.descricao}</p> : null}
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </fieldset>

        {apoio?.subOpcoes?.length ? (
          <fieldset className="grid gap-2 rounded-xl border-2 border-primary/30 bg-primary/5 p-4">
            <legend className="px-1 text-sm font-semibold text-foreground">Como podemos ajudar?</legend>
            <div className="grid gap-2">
              {apoio.subOpcoes.map((opt) => {
                const checked = subOpcao === opt;
                return (
                  <label
                    key={opt}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition ${
                      checked ? "border-primary bg-card" : "border-border bg-card hover:bg-secondary"
                    }`}
                  >
                    <input
                      type="radio"
                      name="sub-opcao"
                      value={opt}
                      checked={checked}
                      onChange={() => setSubOpcao(opt)}
                      className="size-4 accent-[color:var(--primary)]"
                    />
                    <span className="text-foreground">{opt}</span>
                  </label>
                );
              })}
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-foreground">Outro serviço (opcional)</span>
                <input
                  type="text"
                  value={subOpcaoLivre}
                  onChange={(e) => setSubOpcaoLivre(e.target.value)}
                  placeholder="Descreva em poucas palavras"
                  className="min-h-11 rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground"
                />
              </label>
            </div>
          </fieldset>
        ) : null}

        <fieldset className="grid gap-3">
          <legend className="text-sm font-semibold text-foreground">2. Quem é você?</legend>
          <FieldText id="nome" label="Como quer ser chamado?" placeholder="Ex.: Maria" value={nome} onChange={setNome} required />
          <FieldText id="contato" label="Telefone ou WhatsApp" placeholder="(21) 9 9999-0000" value={contato} onChange={setContato} type="tel" required />
          <p className="text-xs text-muted-foreground">
            Esses dados são usados apenas para o monitor te encontrar mais rápido.
          </p>
        </fieldset>

        <fieldset className="grid gap-3">
          <legend className="text-sm font-semibold text-foreground">3. Onde você está agora? <span className="text-destructive">*</span><span className="sr-only">obrigatório</span></legend>

          <SeletorLocalizacao onChange={setLocalizacao} nomeGrupo="origem-acessibilidade" />
        </fieldset>

        <FieldTextarea
          id="descricao"
          label="Algo a mais que o monitor precisa saber? (opcional)"
          placeholder="Ex.: Estou sozinho no evento"
          value={descricao}
          onChange={setDescricao}
        />

        <button
          type="submit"
          disabled={enviando || MODO_DEMONSTRACAO}
          aria-busy={enviando}
          data-tone="access"
          className="mt-2 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-card-access px-6 py-3 text-base font-semibold text-card-on-color shadow-sm hover:brightness-105 disabled:opacity-60"
        >
          <Send size={22} strokeWidth={2.25} aria-hidden="true" />
          {MODO_DEMONSTRACAO ? "Envio desativado — demonstração" : enviando ? "Enviando…" : "Acionar monitor agora"}
        </button>

        <p className="text-xs text-muted-foreground">
          Este formulário demonstra como o apoio era solicitado durante o evento. Os serviços estão encerrados.
        </p>
      </form>
    </PageLayout>
  );
}
