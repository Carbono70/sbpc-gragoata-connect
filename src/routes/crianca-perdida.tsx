import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Baby, Upload, X } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { AvisoForaHorario } from "@/components/AvisoForaHorario";
import { useDisponibilidade } from "@/lib/disponibilidade";
import { MODO_DEMONSTRACAO, envioPublicoPermitido } from "@/lib/demonstracao";

import { FieldText, FieldTextarea } from "@/components/ui-bits";
import { LOCAIS, useLocaisSubscription } from "@/lib/locais";
import { solicitacoesStore } from "@/lib/solicitacoes";
import { addProtocolo } from "@/lib/meus-protocolos";
import { supabase } from "@/integrations/supabase/client";
import { useReadLocalFromSearch } from "@/components/LocationPanel";
import { coerceQcodeSearch } from "@/lib/qr-parse";
import { useOrigem } from "@/lib/origem";

type SearchParams = { local?: string; qcode?: number };

export const Route = createFileRoute("/crianca-perdida")({
  validateSearch: (s: Record<string, unknown>): SearchParams => ({
    local: typeof s.local === "string" ? s.local : undefined,
    qcode: coerceQcodeSearch(s),
  }),

  head: () => ({
    meta: [
      { title: "Criança perdida — SBPC 2026 na UFF" },
      {
        name: "description",
        content:
          "Solicite apoio imediato da equipe da SBPC 2026 para localizar uma criança perdida no Campus do Gragoatá.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://sbpc.lovable.app/crianca-perdida" },
      { property: "og:title", content: "Criança perdida — SBPC 2026 na UFF" },
      {
        property: "og:description",
        content:
          "Acione a equipe da SBPC 2026 para ajudar a localizar uma criança perdida no Campus do Gragoatá.",
      },
    ],
    links: [{ rel: "canonical", href: "https://sbpc.lovable.app/crianca-perdida" }],
  }),
  component: CriancaPerdidaPage,
});

const MAX_FOTO_BYTES = 5 * 1024 * 1024;

function CriancaPerdidaPage() {
  useLocaisSubscription();
  const foraHorario = useDisponibilidade("crianca_perdida").bloqueado && !MODO_DEMONSTRACAO;

  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const { local, qcode } = Route.useSearch();
  useReadLocalFromSearch(local, qcode);

  const [nomeCrianca, setNomeCrianca] = useState("");
  const [idade, setIdade] = useState("");
  const [descricao, setDescricao] = useState("");
  const [roupa, setRoupa] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [autorizaFoto, setAutorizaFoto] = useState(false);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [localId, setLocalId] = useState("");
  const [localTexto, setLocalTexto] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [contato, setContato] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const origem = useOrigem();
  const prefilledRef = useRef(false);
  useEffect(() => {
    if (prefilledRef.current) return;
    if (origem.localId && LOCAIS.some((l) => l.id === origem.localId)) {
      prefilledRef.current = true;
      setLocalId(origem.localId);
    } else if (origem.fonte === "qrcode" && origem.qrNome) {
      prefilledRef.current = true;
      setLocalTexto(origem.qrNome);
    } else if (origem.descricaoManual) {
      prefilledRef.current = true;
      setLocalTexto(origem.descricaoManual);
    }
  }, [origem.localId, origem.descricaoManual, origem.fonte, origem.qrNome]);


  const onPickFoto = (file: File | null) => {
    setErro(null);
    if (!file) {
      setFoto(null);
      setFotoPreview(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setErro("Envie um arquivo de imagem (JPG, PNG ou WEBP).");
      return;
    }
    if (file.size > MAX_FOTO_BYTES) {
      setErro("A foto deve ter no máximo 5 MB.");
      return;
    }
    setFoto(file);
    setFotoPreview(URL.createObjectURL(file));
  };

  const ALLOWED_EXTS = ["jpg", "jpeg", "png", "webp"] as const;
  type AllowedExt = (typeof ALLOWED_EXTS)[number];

  const safeExt = (file: File): AllowedExt => {
    const fromName = file.name.split(".").pop()?.toLowerCase();
    if (fromName && (ALLOWED_EXTS as readonly string[]).includes(fromName)) return fromName as AllowedExt;
    if (file.type === "image/png") return "png";
    if (file.type === "image/webp") return "webp";
    return "jpg";
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envioPublicoPermitido()) {
      setErro("Modo de demonstração: os serviços estão encerrados e o envio de solicitações está desativado.");
      return;
    }
    if (enviando) return;

    if (!nomeCrianca.trim()) {
      setErro("Informe o nome (ou apelido) da criança.");
      return;
    }
    if (!responsavel.trim() || !contato.trim()) {
      setErro("Informe seu nome e um telefone de contato.");
      return;
    }

    let origemDescricao = "";
    let origemLocalId: string | null = null;
    if (localId) {
      const l = LOCAIS.find((x) => x.id === localId);
      if (l) {
        origemLocalId = l.id;
        origemDescricao = `${l.nome} — ${l.referencia}`;
      }
    }
    if (!origemDescricao) {
      if (!localTexto.trim()) {
        setErro("Indique onde a criança foi vista pela última vez.");
        return;
      }
      origemDescricao = localTexto.trim();
    }

    setErro(null);
    setEnviando(true);
    try {
      // 1) Plan the foto extension up-front so we know the deterministic path.
      const ext = foto ? safeExt(foto) : null;

      const necessidades = [
        `Criança: ${nomeCrianca.trim()}`,
        idade.trim() ? `Idade: ${idade.trim()}` : null,
        descricao.trim() ? `Descrição: ${descricao.trim()}` : null,
        roupa.trim() ? `Roupa: ${roupa.trim()}` : null,
        ext ? `Foto anexada (foto.${ext})` : null,
      ].filter(Boolean) as string[];

      // 2) Create the solicitation — the storage RLS policy requires this row
      //    to exist before the matching photo upload is accepted.
      const origemTipo: "local" | "descricao" = origemLocalId ? "local" : "descricao";
      const nova = await solicitacoesStore.create({
        tipo: "crianca_perdida",
        prioridade: "critica",
        nomeUsuario: responsavel.trim(),
        contato: contato.trim(),
        origemLocalId,
        origemDescricao,
        origemTipo,
        necessidades,
        observacoes: observacoes.trim() || undefined,
      });

      // 3) Upload the photo under the protocol prefix; storage RLS only
      //    accepts uploads tied to a recently-created crianca_perdida request.
      if (foto && ext) {
        const realPath = `${nova.protocolo}/foto.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("crianca-perdida-fotos")
          .upload(realPath, foto, { contentType: foto.type, upsert: false });
        if (upErr) {
          console.error("[crianca-perdida] upload foto:", upErr);
          setErro(
            "Solicitação registrada, mas não conseguimos enviar a foto. A equipe seguirá com os dados informados.",
          );
        }
      }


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
        title="Criança perdida"
        intro={MODO_DEMONSTRACAO ? "Conheça o formulário utilizado durante a SBPC. Nenhuma equipe será acionada nesta demonstração." : "A equipe será notificada imediatamente. Em caso de risco iminente, ligue 190."}
        tone="child"
      >
        <AvisoForaHorario servico="crianca_perdida" />
      </PageLayout>
    );
  }

  return (

    <PageLayout
      title="Criança perdida"
      intro={MODO_DEMONSTRACAO ? "Conheça o formulário utilizado durante a SBPC. Nenhuma equipe será acionada nesta demonstração." : "A equipe será notificada imediatamente. Em caso de risco iminente, ligue 190."}
      tone="child"
    >
      <form onSubmit={onSubmit} className="grid grid-cols-[minmax(0,1fr)] gap-6" aria-label="Formulário de criança perdida">
        {erro ? (
          <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-foreground">
            {erro}
          </div>
        ) : null}

        <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <legend className="text-sm font-semibold text-foreground">1. Dados da criança</legend>
          <FieldText id="nome-crianca" label="Nome ou apelido" value={nomeCrianca} onChange={setNomeCrianca} required placeholder="Ex.: Maria" />
          <FieldText id="idade" label="Idade aproximada" value={idade} onChange={setIdade} placeholder="Ex.: 5 anos" />
          <FieldTextarea
            id="descricao"
            label="Características físicas"
            value={descricao}
            onChange={setDescricao}
            placeholder="Cor da pele, cabelo, altura, sinais distintivos…"
          />
          <FieldText
            id="roupa"
            label="Roupa que estava usando"
            value={roupa}
            onChange={setRoupa}
            placeholder="Ex.: camiseta amarela, calça jeans, tênis branco"
          />
        </fieldset>

        <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
          <legend className="text-sm font-semibold text-foreground">2. Foto da criança (opcional)</legend>
          <label className="flex items-start gap-2 rounded-xl border border-border bg-card p-3 text-sm text-foreground">
            <input
              type="checkbox"
              checked={autorizaFoto}
              onChange={(e) => {
                const checked = e.target.checked;
                setAutorizaFoto(checked);
                if (!checked) onPickFoto(null);
              }}
              className="mt-1 size-4"
            />
            <span>
              Sou o responsável e autorizo a divulgação desta foto para fins de localização de criança perdida.
            </span>
          </label>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => onPickFoto(e.target.files?.[0] ?? null)}
          />
          {fotoPreview ? (
            <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-3">
              <img src={fotoPreview} alt="Pré-visualização da foto enviada" className="size-24 rounded-lg object-cover" />
              <div className="flex-1">
                <p className="text-sm text-foreground">{foto?.name}</p>
                <button
                  type="button"
                  onClick={() => onPickFoto(null)}
                  className="mt-2 inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary/80"
                >
                  <X size={14} aria-hidden="true" /> Remover
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={!autorizaFoto}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-card px-4 py-3 text-sm font-medium text-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-card"
            >
              <Upload size={20} strokeWidth={2.25} aria-hidden="true" />
              {autorizaFoto ? "Adicionar foto (máx. 5 MB)" : "Marque a autorização acima para anexar foto"}
            </button>
          )}
          <p className="text-xs text-muted-foreground">
            A foto será usada apenas para a busca da criança e removida automaticamente da nossa base de dados após a conclusão do chamado.
          </p>
        </fieldset>

        <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          <legend className="text-sm font-semibold text-foreground">3. Onde a criança foi vista por último? <span className="text-destructive">*</span><span className="sr-only">obrigatório</span></legend>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-foreground">Local do campus</span>
            <select
              value={localId}
              onChange={(e) => setLocalId(e.target.value)}
              className="min-h-12 rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground"
            >
              <option value="">— Selecione um local (opcional) —</option>
              {LOCAIS.filter((l) => l.latitude != null && l.longitude != null).map((l) => (
                <option key={l.id} value={l.id}>{l.nome}</option>
              ))}
            </select>
          </label>
          <FieldTextarea
            id="local-texto"
            label="Ou descreva o local"
            value={localTexto}
            onChange={setLocalTexto}
            placeholder="Ex.: próximo ao Bloco H, na fila do café"
            hint="Preencha caso o local não esteja na lista acima."
          />
        </fieldset>

        <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <legend className="text-sm font-semibold text-foreground">4. Seus dados (responsável)</legend>
          <FieldText id="responsavel" label="Como quer ser chamado?" value={responsavel} onChange={setResponsavel} required placeholder="Ex.: Maria" />
          <FieldText
            id="contato"
            label="Telefone para contato"
            value={contato}
            onChange={setContato}
            required
            type="tel"
            placeholder="(21) 9 9999-0000"
            hint="A central pode ligar para confirmar caso a criança seja localizada."
          />
        </fieldset>

        <FieldTextarea
          id="obs"
          label="Outras informações"
          value={observacoes}
          onChange={setObservacoes}
          placeholder="Ex.: a criança tem autismo, fala pouco, conhece o nome dos pais."
        />

        <button
          type="submit"
          disabled={enviando || MODO_DEMONSTRACAO}
          aria-busy={enviando}
          data-tone="child"
          className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-card-child px-6 py-3 text-base font-semibold text-card-on-color shadow hover:brightness-105 disabled:opacity-60"
        >
          <Baby size={22} strokeWidth={2.25} aria-hidden="true" />
          {MODO_DEMONSTRACAO ? "Envio desativado — demonstração" : enviando ? "Enviando…" : "Acionar equipe agora"}
        </button>
      </form>
    </PageLayout>
  );
}
