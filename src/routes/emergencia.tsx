import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Ambulance } from "lucide-react";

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
import { useReadLocalFromSearch } from "@/components/LocationPanel";
import { coerceQcodeSearch } from "@/lib/qr-parse";
import { useOrigem } from "@/lib/origem";

type SearchParams = { local?: string; qcode?: number };

export const Route = createFileRoute("/emergencia")({
  validateSearch: (s: Record<string, unknown>): SearchParams => ({
    local: typeof s.local === "string" ? s.local : undefined,
    qcode: coerceQcodeSearch(s),
  }),



  head: () => ({
    meta: [
      { title: "Emergência médica — SBPC 2026 na UFF" },
      {
        name: "description",
        content: "Acione apoio médico imediato no Campus do Gragoatá.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://sbpc.lovable.app/emergencia" },
      { property: "og:title", content: "Emergência médica — SBPC 2026 na UFF" },
      { property: "og:description", content: "Acione apoio médico imediato no Campus do Gragoatá durante a SBPC 2026." },
      { property: "og:image", content: "https://sbpc.lovable.app/og-home.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://sbpc.lovable.app/og-home.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://sbpc.lovable.app/emergencia" }],
  }),
  component: EmergenciaPage,
});

type Risco = "sim" | "nao_sei" | "nao";
type Destinatario = "eu" | "outra";
type SimNao = "sim" | "nao";

const RISCOS: { id: Risco; label: string }[] = [
  { id: "sim", label: "Sim" },
  { id: "nao_sei", label: "Não sei" },
  { id: "nao", label: "Não" },
];

const DESTINATARIOS: { id: Destinatario; label: string }[] = [
  { id: "eu", label: "Sim, é para mim" },
  { id: "outra", label: "É para outra pessoa" },
];


const SIM_NAO: { id: SimNao; label: string }[] = [
  { id: "sim", label: "Sim" },
  { id: "nao", label: "Não" },
];


function EmergenciaPage() {
  useLocaisSubscription();
  const { local, qcode } = Route.useSearch();
  useReadLocalFromSearch(local, qcode);
  const origem = useOrigem();
  const foraHorario = useDisponibilidade("emergencia_medica").bloqueado && !MODO_DEMONSTRACAO;

  return (
    <PageLayout
      title="Emergência médica"
      intro="Use esta opção apenas em situações que exigem atendimento imediato durante a SBPC."
      tone="medical"
    >
      {foraHorario ? (
        <AvisoForaHorario servico="emergencia_medica" />
      ) : (
        <FormularioEmergencia
          key={`${origem.fonte ?? ""}|${origem.localId ?? ""}|${origem.qrcodeid ?? ""}|${origem.lat ?? ""}`}
        />
      )}
    </PageLayout>
  );
}



function FormularioEmergencia() {
  const navigate = useNavigate();
  const [localizacao, setLocalizacao] = useState<LocalizacaoResolvida | null>(null);
  const [relato, setRelato] = useState("");
  const [acompanhante, setAcompanhante] = useState<SimNao | null>(null);
  const [atendimentoLocal, setAtendimentoLocal] = useState<SimNao | null>(null);
  const [risco, setRisco] = useState<Risco>("nao_sei");
  const [destinatario, setDestinatario] = useState<Destinatario>("eu");
  const [nome, setNome] = useState("");
  const [contato, setContato] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);






  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envioPublicoPermitido()) {
      setErro("Modo de demonstração: os serviços estão encerrados e o envio de solicitações está desativado.");
      return;
    }
    if (enviando) return;

    if (!localizacao || !localizacao.ok) {
      setErro("Informe onde a pessoa está: selecione um local, fotografe um QR code, use o GPS ou descreva o local.");
      return;
    }
    const origemDescricao = localizacao.descricao;
    const origemLocalId = localizacao.localId;
    const origemLat = localizacao.lat;
    const origemLng = localizacao.lng;

    const relatoTrim = relato.trim();
    if (relatoTrim.length < 3) {
      setErro("Conte brevemente o que está acontecendo.");
      return;
    }
    if (acompanhante === null) {
      setErro("Informe se a pessoa está acompanhada.");
      return;
    }
    if (atendimentoLocal === null) {
      setErro("Informe se é necessário atendimento no local.");
      return;
    }
    if (!nome.trim()) {
      setErro("Informe seu nome (obrigatório).");
      return;
    }
    if (!contato.trim()) {
      setErro("Informe um telefone para contato (obrigatório).");
      return;
    }
    if (contato.replace(/\D/g, "").length < 8) {
      setErro("Telefone incompleto. Informe o número com DDD, ex.: (21) 9 9999-0000.");
      return;
    }



    setErro(null);
    setEnviando(true);
    try {
      const riscoLabel = RISCOS.find((r) => r.id === risco)!.label;
      const destLabel = destinatario === "eu" ? "Atendimento para o próprio solicitante" : "Atendimento para outra pessoa";
      const acompLabel = acompanhante === "sim" ? "Acompanhante: Sim" : "Acompanhante: Não";
      const localLabel = atendimentoLocal === "sim" ? "Atendimento no local: Sim" : "Atendimento no local: Não";
      const MAX = 200;
      const relatoCurto = relatoTrim.length > MAX ? relatoTrim.slice(0, MAX) + "…" : relatoTrim;
      const obsTrim = observacoes.trim();
      const obsFinal = relatoTrim.length > MAX
        ? (obsTrim ? `${obsTrim}\n\nRelato completo: ${relatoTrim}` : `Relato completo: ${relatoTrim}`)
        : (obsTrim || undefined);
      const origemTipo = localizacao.origemTipo;
      const nova = await solicitacoesStore.create({
        tipo: "emergencia",
        statusInicial: "emergencia_registrada",
        prioridade: "critica",
        nomeUsuario: nome.trim(),
        contato: contato.trim(),
        origemLocalId,
        origemDescricao,
        origemLat,
        origemLng,
        origemTipo,
        necessidades: [`Relato: ${relatoCurto}`, `Risco imediato: ${riscoLabel}`, destLabel, acompLabel, localLabel],
        observacoes: obsFinal,
      });
      addProtocolo({ protocolo: nova.protocolo, tipo: nova.tipo, criadaEm: nova.criadaEm });
      navigate({ to: "/solicitacao/$protocolo", params: { protocolo: nova.protocolo } });
    } catch (err) {
      console.error(err);
      setErro("Não foi possível enviar agora. Tente novamente ou ligue 192.");
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6" aria-label="Formulário de emergência">
      {erro ? (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-foreground">
          {erro}
        </div>
      ) : null}

      <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
        <legend className="text-sm font-semibold text-foreground">1. Onde está a pessoa? <span className="text-destructive">*</span><span className="sr-only">obrigatório</span></legend>
        <SeletorLocalizacao onChange={setLocalizacao} nomeGrupo="origem-emergencia" />
      </fieldset>

      <FieldTextarea
        id="relato"
        label="2. O que aconteceu?"
        value={relato}
        onChange={setRelato}
        placeholder="Descreva em poucas palavras o que está acontecendo."
        required
      />

      <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        <legend className="text-sm font-semibold text-foreground">3. Há risco imediato? <span className="text-destructive">*</span><span className="sr-only">obrigatório</span></legend>
        <div className="grid grid-cols-3 gap-2">
          {RISCOS.map((r) => {
            const checked = risco === r.id;
            return (
              <label
                key={r.id}
                className={`flex cursor-pointer items-center justify-center rounded-xl border-2 px-3 py-3 text-sm font-medium transition ${
                  checked ? "border-destructive bg-destructive/5" : "border-border bg-card hover:bg-secondary"
                }`}
              >
                <input
                  type="radio"
                  name="risco"
                  value={r.id}
                  checked={checked}
                  onChange={() => setRisco(r.id)}
                  className="sr-only"
                />
                {r.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        <legend className="text-sm font-semibold text-foreground">4. O atendimento é para você?</legend>
        <div className="grid grid-cols-2 gap-2">
          {DESTINATARIOS.map((d) => {
            const checked = destinatario === d.id;
            return (
              <label
                key={d.id}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 px-3 py-3 text-sm font-medium transition ${
                  checked ? "border-destructive bg-destructive/5" : "border-border bg-card hover:bg-secondary"
                }`}
              >
                <input
                  type="radio"
                  name="destinatario"
                  value={d.id}
                  checked={checked}
                  onChange={() => setDestinatario(d.id)}
                  className="sr-only"
                />
                {d.label}

              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        <legend className="text-sm font-semibold text-foreground">5. A pessoa está acompanhada?</legend>
        <div className="grid grid-cols-2 gap-2">
          {SIM_NAO.map((o) => {
            const checked = acompanhante === o.id;
            return (
              <label
                key={o.id}
                className={`flex cursor-pointer items-center justify-center rounded-xl border-2 px-3 py-3 text-sm font-medium transition ${
                  checked ? "border-destructive bg-destructive/5" : "border-border bg-card hover:bg-secondary"
                }`}
              >
                <input
                  type="radio"
                  name="acompanhante"
                  value={o.id}
                  checked={checked}
                  onChange={() => setAcompanhante(o.id)}
                  className="sr-only"
                />
                {o.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        <legend className="text-sm font-semibold text-foreground">6. Precisa de atendimento no local onde está?</legend>
        <div className="grid grid-cols-2 gap-2">
          {SIM_NAO.map((o) => {
            const checked = atendimentoLocal === o.id;
            return (
              <label
                key={o.id}
                className={`flex cursor-pointer items-center justify-center rounded-xl border-2 px-3 py-3 text-sm font-medium transition ${
                  checked ? "border-destructive bg-destructive/5" : "border-border bg-card hover:bg-secondary"
                }`}
              >
                <input
                  type="radio"
                  name="atendimento-local"
                  value={o.id}
                  checked={checked}
                  onChange={() => setAtendimentoLocal(o.id)}
                  className="sr-only"
                />
                {o.label}
              </label>
            );
          })}
        </div>
      </fieldset>


      <FieldText
        id="nome"
        label="Seu nome"
        value={nome}
        onChange={setNome}
        placeholder="Ex.: Maria"
        required
      />

      <FieldText
        id="contato"
        label="Telefone para contato"
        value={contato}
        onChange={setContato}
        placeholder="(21) 9 9999-0000"
        type="tel"
        required
      />


      <FieldTextarea
        id="obs"
        label="Observações"
        value={observacoes}
        onChange={setObservacoes}
        placeholder="Ex.: pessoa consciente, alergia conhecida, está acompanhada."
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={enviando || MODO_DEMONSTRACAO}
          aria-busy={enviando}
          data-tone="medical"
          className="inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-card-medical px-6 py-3 text-base font-semibold text-card-on-color shadow hover:brightness-105 disabled:opacity-60"
        >
          <Ambulance size={22} aria-hidden="true" />
          {MODO_DEMONSTRACAO ? "Envio desativado — demonstração" : enviando ? "Enviando…" : "Acionar apoio imediato para você ou outra pessoa"}
        </button>
      </div>
    </form>
  );
}
