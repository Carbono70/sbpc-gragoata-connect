import { useState } from "react";
import { MapPin, ScanLine, Satellite, List, PenLine, Camera } from "lucide-react";
import { LOCAIS, useLocaisSubscription } from "@/lib/locais";
import { origemStore, useOrigem, temUltimoQr, qrAtivo, rotuloQr } from "@/lib/origem";
import { QrScannerDialog } from "@/components/QrScannerDialog";
import { announce } from "@/lib/a11y";

type Alternativa = "qr" | "novo_qr" | "gps" | "lista" | "manual";

/**
 * Card de localização usado na home. Mostra a origem ativa — em especial o
 * último QR code lido, que é o default — e permite trocar para as outras
 * alternativas (novo QR code, GPS, lista de locais, descrição manual).
 */
export function CardLocalizacao({ qrcodeUrl }: { qrcodeUrl?: number | null }) {
  useLocaisSubscription();
  const origem = useOrigem();
  const [aberto, setAberto] = useState(false);
  const [alternativa, setAlternativa] = useState<Alternativa | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [escolhaLista, setEscolhaLista] = useState("");
  const [texto, setTexto] = useState("");
  const [geoErro, setGeoErro] = useState<string | null>(null);
  const [geoCarregando, setGeoCarregando] = useState(false);

  const temQr = temUltimoQr(origem);
  const qr = qrAtivo(origem);
  const qrPendente = origem.qrPendente ?? (origem.fonte === "qrcode" ? null : qrcodeUrl ?? null);
  const localAtual = origem.localId ? LOCAIS.find((l) => l.id === origem.localId) ?? null : null;
  const localDoQr = qr?.localId ? LOCAIS.find((l) => l.id === qr.localId) ?? null : null;

  const titulo = (() => {
    if (qrPendente != null) return "Buscando localização";
    if (origem.fonte === "qrcode" && qr) {
      return rotuloQr(qr, localDoQr?.nome ?? null) || "Ponto do QR code";
    }
    if (origem.fonte === "geolocation" && origem.lat != null && origem.lng != null) {
      return `${origem.lat.toFixed(5)}, ${origem.lng.toFixed(5)}`;
    }
    if (localAtual) return localAtual.nome;
    if (origem.descricaoManual) return origem.descricaoManual;
    return null;
  })();

  const fonteLabel = (() => {
    if (qrPendente != null) return "QR code da URL";
    switch (origem.fonte) {
      case "qrcode":
        return "Último QR code lido";
      case "geolocation":
        return "Localização automática (GPS)";
      case "manual":
        return "Informada manualmente";
      default:
        return "Localização não informada";
    }
  })();

  const pedirGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoErro("Geolocalização não disponível neste dispositivo.");
      return;
    }
    setGeoCarregando(true);
    setGeoErro(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        origemStore.setCoords(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy ?? null);
        setGeoCarregando(false);
        setAlternativa(null);
        announce("Localização obtida pelo GPS do dispositivo.");
      },
      () => {
        setGeoErro("Não foi possível obter sua localização. Escolha outra opção.");
        setGeoCarregando(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  const escolher = (id: Alternativa) => {
    setGeoErro(null);
    if (id === "qr") {
      origemStore.usarUltimoQr();
      setAlternativa(null);
      return;
    }
    if (id === "novo_qr") {
      setScannerOpen(true);
      return;
    }
    if (id === "gps") {
      setAlternativa("gps");
      pedirGps();
      return;
    }
    setAlternativa(id);
  };

  const confirmarLista = () => {
    const l = LOCAIS.find((x) => x.id === escolhaLista);
    if (!l) return;
    origemStore.setLocalManual(l.id, l.nome);
    setAlternativa(null);
  };

  const confirmarTexto = () => {
    if (!texto.trim()) return;
    origemStore.setLocalManual(null, texto.trim());
    setAlternativa(null);
  };

  const opcoes: { id: Alternativa; label: string; Icon: typeof MapPin }[] = [
    ...(temQr
      ? [
          {
            id: "qr" as Alternativa,
            label: rotuloQr(qr, localDoQr?.nome ?? null) || "Último QR code lido",
            Icon: ScanLine,
          },
        ]
      : []),
    { id: "novo_qr", label: "Fotografar novo QR code", Icon: Camera },
    { id: "gps", label: "Localização automática (GPS)", Icon: Satellite },
    { id: "lista", label: "Selecionar de uma lista", Icon: List },
    { id: "manual", label: "Informar manualmente", Icon: PenLine },
  ];

  const ativa: Alternativa | null =
    origem.fonte === "qrcode" ? "qr" : origem.fonte === "geolocation" ? "gps" : origem.fonte === "manual" ? (origem.localId ? "lista" : "manual") : null;

  return (
    <section
      aria-labelledby="card-loc-titulo"
      className={`rounded-2xl border-2 bg-card p-4 shadow-sm ${
        origem.fonte === "qrcode" ? "border-primary/50" : "border-border"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground"
        >
          {origem.fonte === "qrcode" ? <ScanLine size={20} /> : <MapPin size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="card-loc-titulo" className="font-display text-base text-card-foreground">
            Sua localização
          </h2>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {fonteLabel}
          </p>
          {qrPendente != null ? (
            <p className="mt-1 text-sm font-medium text-foreground">
              Consultando o QR code {qrPendente} no cadastro do evento…
            </p>
          ) : titulo ? (
            <p className="mt-1 font-semibold text-foreground break-words">{titulo}</p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              Escaneie um QR code do campus ou informe onde você está — isso agiliza o atendimento.
            </p>
          )}
        </div>
      </div>

      {qrPendente != null ? (
        <p
          role="status"
          className="mt-3 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-sm text-foreground"
        >
          Buscando localização do QR code {qrPendente}…
        </p>
      ) : null}

      {origem.qrErro != null ? (
        <div className="mt-3 rounded-xl border-2 border-destructive/50 bg-destructive/5 px-3 py-2 text-sm text-foreground">
          <p role="alert" className="font-medium">
            Não foi possível identificar o QR code (nº {origem.qrErro}). Verifique sua conexão.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-2 inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            Tentar novamente
          </button>
        </div>
      ) : null}





      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
      >
        {titulo ? "Alterar localização" : "Informar localização"}
      </button>

      {aberto ? (
        <div className="mt-3 grid gap-2">
          {opcoes.map(({ id, label, Icon }) => {
            const selecionada = ativa === id && alternativa === null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => escolher(id)}
                aria-pressed={selecionada}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm font-medium ${
                  selecionada || alternativa === id
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:bg-secondary"
                }`}
              >
                <Icon size={20} strokeWidth={2.25} aria-hidden="true" />
                {label}
              </button>
            );
          })}

          {alternativa === "gps" ? (
            <p role="status" className="text-xs text-muted-foreground">
              {geoCarregando ? "Obtendo localização…" : geoErro ?? ""}
            </p>
          ) : null}
          {geoErro && alternativa !== "gps" ? (
            <p className="text-xs text-destructive">{geoErro}</p>
          ) : null}

          {alternativa === "lista" ? (
            <div className="grid gap-2 rounded-xl border border-border bg-secondary/40 p-3">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-foreground">Local do campus</span>
                <select
                  value={escolhaLista}
                  onChange={(e) => setEscolhaLista(e.target.value)}
                  className="min-h-11 rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground"
                >
                  <option value="">— Selecione —</option>
                  {LOCAIS.filter((l) => l.latitude != null && l.longitude != null).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nome}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={confirmarLista}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Confirmar local
              </button>
            </div>
          ) : null}

          {alternativa === "manual" ? (
            <div className="grid gap-2 rounded-xl border border-border bg-secondary/40 p-3">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium text-foreground">Descreva onde você está</span>
                <input
                  type="text"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="Ex.: Em frente ao café do Bloco D"
                  className="min-h-11 rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground"
                />
              </label>
              <button
                type="button"
                onClick={confirmarTexto}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Confirmar descrição
              </button>
            </div>
          ) : null}

          {titulo ? (
            <button
              type="button"
              onClick={() => {
                origemStore.clear();
                setAlternativa(null);
                setEscolhaLista("");
                setTexto("");
              }}
              className="justify-self-start text-xs text-muted-foreground underline hover:text-foreground"
            >
              Limpar localização
            </button>
          ) : null}
        </div>
      ) : null}

      <QrScannerDialog
        open={scannerOpen}
        onClose={() => {
          setScannerOpen(false);
          setAlternativa(null);
        }}
      />
    </section>
  );
}
