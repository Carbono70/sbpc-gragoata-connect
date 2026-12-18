import { useEffect, useMemo, useRef, useState } from "react";
import { List, ScanLine, Satellite, PenLine, AlertTriangle, type LucideIcon } from "lucide-react";

import { QrScannerDialog } from "@/components/QrScannerDialog";
import { LOCAIS, useLocaisSubscription, type Local } from "@/lib/locais";
import {
  origemStore,
  useOrigem,
  qrAtivo,
  rotuloQr,
  classificarPrecisao,
} from "@/lib/origem";

export type ModoLocalizacao = "lista" | "qr" | "gps" | "manual";

export type LocalizacaoResolvida = {
  modo: ModoLocalizacao;
  /** A localização está completa o suficiente para enviar a solicitação? */
  ok: boolean;
  localId: string | null;
  descricao: string;
  lat: number | null;
  lng: number | null;
  precisaoMetros: number | null;
  origemTipo: "gps" | "qr" | "local" | "descricao";
  /** O usuário confirmou/alterou a localização nesta tela? */
  alterada: boolean;
};

/**
 * Seção padrão "Onde você está agora?" usada nos formulários de emergência,
 * transporte acessível e apoio à acessibilidade.
 *
 * Ordem das opções (as duas primeiras são as preferenciais):
 *   1. Selecionar de uma lista
 *   2. Fotografar QR code
 *   3. Usar minha localização (GPS, com qualidade da precisão)
 *   4. Informar manualmente
 *
 * O estado inicial é a última localização registrada pelo usuário
 * (`origemStore`), com aviso de que ela pode ter mudado.
 */
export function SeletorLocalizacao({
  onChange,
  filtrarLocais,
  permitirManual = true,
  nomeGrupo = "modo-localizacao",
}: {
  onChange: (v: LocalizacaoResolvida) => void;
  filtrarLocais?: (l: Local) => boolean;
  permitirManual?: boolean;
  nomeGrupo?: string;
}) {
  useLocaisSubscription();
  const origem = useOrigem();

  const qr = qrAtivo(origem);
  const localDoQr = qr?.localId ? LOCAIS.find((l) => l.id === qr.localId) ?? null : null;
  const nomeQr = rotuloQr(qr, localDoQr?.nome ?? null);
  const temGps = origem.lat !== null && origem.lng !== null;

  const [modoEscolhido, setModoEscolhido] = useState<ModoLocalizacao | null>(null);
  const [alterada, setAlterada] = useState(false);
  const [localListaId, setLocalListaId] = useState<string>(() =>
    origem.fonte !== "qrcode" && origem.localId ? origem.localId : "",
  );
  const [textoLocal, setTextoLocal] = useState<string>(() =>
    origem.fonte === "manual" && !origem.localId ? origem.descricaoManual : "",
  );
  const [scannerOpen, setScannerOpen] = useState(false);
  const [geoCarregando, setGeoCarregando] = useState(false);
  const [geoErro, setGeoErro] = useState<string | null>(null);

  // Enquanto o usuário não escolher explicitamente, o modo acompanha a última
  // localização conhecida (inclusive QR code resolvido de forma assíncrona).
  const modoDerivado: ModoLocalizacao =
    origem.fonte === "qrcode" && qr
      ? "qr"
      : origem.localId
        ? "lista"
        : origem.fonte === "geolocation" && temGps
          ? "gps"
          : origem.fonte === "manual" && origem.descricaoManual
            ? "manual"
            : "lista";
  const modo = modoEscolhido ?? modoDerivado;

  // Mantém o select sincronizado quando a origem vier de fora (ex.: ?local=).
  useEffect(() => {
    if (modoEscolhido === null && origem.fonte !== "qrcode" && origem.localId) {
      setLocalListaId(origem.localId);
    }
  }, [modoEscolhido, origem.fonte, origem.localId]);

  const locais = useMemo(() => {
    const base = LOCAIS.filter((l) => l.latitude != null && l.longitude != null);
    return filtrarLocais ? base.filter(filtrarLocais) : base;
  }, [filtrarLocais]);

  const escolher = (m: ModoLocalizacao) => {
    setGeoErro(null);
    setAlterada(true);
    if (m === "qr") {
      setScannerOpen(true);
      setModoEscolhido("qr");
      return;
    }
    setModoEscolhido(m);
    if (m === "gps" && !temGps) pedirGps();
    if (m === "lista" && localListaId) {
      const l = LOCAIS.find((x) => x.id === localListaId);
      if (l) origemStore.setLocalManual(l.id, l.nome);
    }
    if (m === "manual" && textoLocal.trim()) {
      origemStore.setLocalManual(null, textoLocal.trim());
    }
  };

  const pedirGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoErro("Geolocalização não disponível neste dispositivo.");
      return;
    }
    setGeoCarregando(true);
    setGeoErro(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        origemStore.setCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy ?? null,
        );
        setGeoCarregando(false);
        setAlterada(true);
        setModoEscolhido("gps");
      },
      () => {
        setGeoErro("Não foi possível obter sua localização. Escolha outra opção.");
        setGeoCarregando(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  };

  const fecharScanner = () => {
    setScannerOpen(false);
    if (origemStore.get().fonte === "qrcode") {
      setModoEscolhido("qr");
      setAlterada(true);
    }
  };

  const selecionarLocal = (id: string) => {
    setLocalListaId(id);
    setAlterada(true);
    setModoEscolhido("lista");
    const l = LOCAIS.find((x) => x.id === id);
    if (l) origemStore.setLocalManual(l.id, l.nome);
  };

  const escreverTexto = (t: string) => {
    setTextoLocal(t);
    setAlterada(true);
    setModoEscolhido("manual");
    if (t.trim()) origemStore.setLocalManual(null, t.trim());
  };

  const precisao = classificarPrecisao(origem.precisaoMetros);

  const resolvida: LocalizacaoResolvida = useMemo(() => {
    if (modo === "qr") {
      return {
        modo,
        ok: !!qr,
        localId: qr?.localId ?? null,
        descricao: localDoQr?.referencia
          ? `${nomeQr} — ${localDoQr.referencia}`
          : nomeQr || "Ponto indicado por QR code",
        lat: qr?.lat ?? null,
        lng: qr?.lng ?? null,
        precisaoMetros: null,
        origemTipo: "qr",
        alterada,
      };
    }
    if (modo === "gps") {
      return {
        modo,
        ok: temGps,
        localId: null,
        descricao: origem.precisaoMetros
          ? `Localização do dispositivo (±${Math.round(origem.precisaoMetros)} m — precisão ${precisao.rotulo})`
          : "Localização aproximada do dispositivo",
        lat: origem.lat,
        lng: origem.lng,
        precisaoMetros: origem.precisaoMetros,
        origemTipo: "gps",
        alterada,
      };
    }
    if (modo === "manual") {
      const t = textoLocal.trim();
      return {
        modo,
        ok: t.length > 0,
        localId: null,
        descricao: t,
        lat: null,
        lng: null,
        precisaoMetros: null,
        origemTipo: "descricao",
        alterada,
      };
    }
    const l = localListaId ? LOCAIS.find((x) => x.id === localListaId) ?? null : null;
    return {
      modo: "lista",
      ok: !!l,
      localId: l?.id ?? null,
      descricao: l ? `${l.nome}${l.referencia ? ` — ${l.referencia}` : ""}` : "",
      lat: l?.latitude ?? null,
      lng: l?.longitude ?? null,
      precisaoMetros: null,
      origemTipo: "local",
      alterada,
    };
  }, [
    modo,
    qr,
    localDoQr,
    nomeQr,
    temGps,
    origem.lat,
    origem.lng,
    origem.precisaoMetros,
    precisao.rotulo,
    textoLocal,
    localListaId,
    alterada,
  ]);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const assinatura = JSON.stringify(resolvida);
  useEffect(() => {
    onChangeRef.current(JSON.parse(assinatura) as LocalizacaoResolvida);
  }, [assinatura]);

  const mostrarAviso = !alterada && resolvida.ok;

  return (
    <div className="grid min-w-0 gap-2">
      {mostrarAviso ? (
        <p
          role="note"
          className="flex items-start gap-2 rounded-xl border-2 border-warning/60 bg-warning/10 px-3 py-2 text-sm text-foreground"
        >
          <AlertTriangle size={18} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            Esta é a <strong>última localização que você informou</strong>. Se você se deslocou,
            atualize antes de enviar.
          </span>
        </p>
      ) : null}

      <Opcao
        nomeGrupo={nomeGrupo}
        ativo={modo === "lista"}
        onChange={() => escolher("lista")}
        titulo={
          <>
            Selecionar de uma lista
            <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">
              Recomendada
            </span>
          </>
        }
        descricao="Escolha o local do evento mais próximo de onde você está."
        Icon={List}
      >
        {modo === "lista" ? (
          <select
            aria-label="Local do campus"
            value={localListaId}
            onChange={(e) => selecionarLocal(e.target.value)}
            className="mt-2 min-h-11 w-full rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground"
          >
            <option value="">— Selecione —</option>
            {locais.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
              </option>
            ))}
          </select>
        ) : null}
      </Opcao>

      <Opcao
        nomeGrupo={nomeGrupo}
        ativo={modo === "qr"}
        onChange={() => escolher("qr")}
        titulo={qr ? `Fotografar QR code — último lido: ${nomeQr}` : "Fotografar QR code"}
        descricao={
          qr
            ? localDoQr?.referencia || "Toque para ler um novo QR code do campus."
            : "Toque aqui e aponte a câmera para um QR code do campus."
        }
        Icon={ScanLine}
        acao={
          <button
            type="button"
            onClick={() => {
              setScannerOpen(true);
              setModoEscolhido("qr");
            }}
            className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary"
          >
            Abrir câmera
          </button>
        }
      />

      <Opcao
        nomeGrupo={nomeGrupo}
        ativo={modo === "gps"}
        onChange={() => escolher("gps")}
        titulo="Usar minha localização (GPS)"
        descricao={
          geoCarregando
            ? "Obtendo localização…"
            : temGps
              ? `Lat ${origem.lat!.toFixed(5)}, Lng ${origem.lng!.toFixed(5)} — precisão ${precisao.rotulo}${
                  origem.precisaoMetros ? ` (±${Math.round(origem.precisaoMetros)} m)` : ""
                }`
              : "Pedimos permissão do navegador para localizar você."
        }
        Icon={Satellite}
        acao={
          <button
            type="button"
            onClick={pedirGps}
            disabled={geoCarregando}
            className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary disabled:opacity-60"
          >
            {temGps ? "Atualizar" : "Ativar"}
          </button>
        }
      >
        {modo === "gps" && temGps ? (
          <p className={`mt-2 text-xs font-medium ${precisao.classe}`}>
            Precisão {precisao.rotulo}
            {precisao.qualidade === "baixa"
              ? " — prefira selecionar o local na lista ou fotografar um QR code."
              : ""}
          </p>
        ) : null}
        {geoErro ? <p className="mt-2 text-xs text-destructive">{geoErro}</p> : null}
      </Opcao>

      {permitirManual ? (
        <Opcao
          nomeGrupo={nomeGrupo}
          ativo={modo === "manual"}
          onChange={() => escolher("manual")}
          titulo="Informar manualmente"
          descricao="Descreva onde você está com suas próprias palavras."
          Icon={PenLine}
        >
          {modo === "manual" ? (
            <p
              role="note"
              className="mt-2 flex items-start gap-2 rounded-xl border-2 border-warning/60 bg-warning/10 px-3 py-2 text-xs text-foreground"
            >
              <AlertTriangle size={16} strokeWidth={2.25} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>
                Use esta opção em último caso, na situação em que você não está em nenhuma
                localidade listada em “Selecionar de uma lista”. Se você estiver em ambiente
                externo, prefira a opção “Usar minha localização (GPS)”. Assim, você ajuda nossa
                Central a te localizar com mais eficiência.
              </span>
            </p>
          ) : null}
          {modo === "manual" ? (
            <input
              type="text"
              aria-label="Onde você está"
              value={textoLocal}
              onChange={(e) => escreverTexto(e.target.value)}
              placeholder="Ex.: Em frente à sala 215 do Bloco H"
              className="mt-2 min-h-11 w-full rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground"
            />
          ) : null}
        </Opcao>
      ) : null}

      <QrScannerDialog open={scannerOpen} onClose={fecharScanner} />
    </div>
  );
}

function Opcao({
  nomeGrupo,
  ativo,
  onChange,
  titulo,
  descricao,
  Icon,
  acao,
  children,
}: {
  nomeGrupo: string;
  ativo: boolean;
  onChange: () => void;
  titulo: React.ReactNode;
  descricao: string;
  Icon: LucideIcon;
  acao?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3 transition ${
        ativo ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-secondary"
      }`}
    >
      <input
        type="radio"
        name={nomeGrupo}
        checked={ativo}
        onChange={onChange}
        className="mt-1 size-5 accent-[color:var(--primary)]"
      />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Icon size={20} strokeWidth={2.25} aria-hidden="true" />
          <span className="min-w-0 break-words">{titulo}</span>
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground break-words">{descricao}</p>
        {children}
      </div>
      {acao ? <div className="ml-2 shrink-0">{acao}</div> : null}
    </label>
  );
}
