import { useEffect, useRef, useState, type ReactNode } from "react";
import { MapPin, Satellite, Camera, PenLine, ScanLine } from "lucide-react";
import { LOCAIS, useLocaisSubscription } from "@/lib/locais";
import { origemStore, useOrigem, qrAtivo, rotuloQr } from "@/lib/origem";
import { extrairQrcodeId, qrcodeIdFromSearchString } from "@/lib/qr-parse";
import { QrScannerDialog } from "@/components/QrScannerDialog";
import { announce } from "@/lib/a11y";


type GeoStatus = "idle" | "loading" | "ok" | "denied" | "unavailable" | "error";

/**
 * Bloco com botão "Usar minha localização", banner de origem (QR code/manual/GPS)
 * e fallback manual quando a geolocalização é negada.
 */
export function LocationPanel({ compact = false }: { compact?: boolean }) {
  useLocaisSubscription();
  const origem = useOrigem();
  const [status, setStatus] = useState<GeoStatus>("idle");
  const [erro, setErro] = useState<string>("");
  const [mostrarManual, setMostrarManual] = useState(false);
  const [escolhaManual, setEscolhaManual] = useState<string>("");
  const [textoManual, setTextoManual] = useState<string>("");
  const [scannerAberto, setScannerAberto] = useState(false);


  const qr = qrAtivo(origem);
  const localQR = origem.localId ? LOCAIS.find((l) => l.id === origem.localId) ?? null : null;

  const pedirLocalizacao = () => {
    setErro("");
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setStatus("unavailable");
      return;
    }
    setStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        origemStore.setCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy ?? null,
        );
        setStatus("ok");
        announce("Localização obtida com sucesso pelo GPS do dispositivo.");
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus("denied");
          setMostrarManual(true);
          announce(
            "Permissão de localização negada. Você pode informar manualmente onde está.",
            "assertive",
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setStatus("unavailable");
          announce("Localização indisponível neste dispositivo.", "assertive");
        } else {
          setStatus("error");
          setErro(err.message || "Erro ao obter localização.");
          announce(`Erro ao obter localização: ${err.message ?? ""}`, "assertive");
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  const confirmarManual = () => {
    if (!escolhaManual && !textoManual.trim()) return;
    origemStore.setLocalManual(escolhaManual || null, textoManual.trim());
    setMostrarManual(false);
    announce("Localização informada manualmente foi salva.");
  };

  return (
    <section
      aria-labelledby="loc-titulo"
      className="rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground"
        >
          <MapPin size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="loc-titulo" className="font-display text-base text-card-foreground">
            Sua localização no campus
          </h2>
          {!compact ? (
            <p className="mt-0.5 text-sm text-muted-foreground">
              Use seu GPS, escaneie um QR code próximo ou informe manualmente.
            </p>
          ) : null}
        </div>
      </div>

      {origem.qrPendente != null ? (
        <OrigemBanner
          fonte="qrcode"
          titulo="Buscando localização"
          subtitulo={`Consultando o QR code ${origem.qrPendente} no cadastro do evento.`}
        />
      ) : null}

      {origem.qrDesconhecido != null ? (
        <OrigemBanner
          fonte="manual"
          titulo={`QR code ${origem.qrDesconhecido} ainda não está cadastrado`}
          subtitulo="Informe sua localização usando o GPS, a lista de locais ou manualmente."
        />
      ) : null}

      {/* Banner de origem ativa */}
      {origem.qrPendente == null && qr && origem.fonte === "qrcode" ? (
        <OrigemBanner
          fonte="qrcode"
          titulo={`Você está em: ${rotuloQr(qr, localQR?.nome ?? null)}`}
          subtitulo={localQR?.referencia ?? "Ponto identificado pelo QR code."}
        />
      ) : origem.qrPendente == null && localQR ? (
        <OrigemBanner
          fonte={origem.fonte}
          titulo={`Você está próximo de: ${localQR.nome}`}
          subtitulo={localQR.referencia}
        />
      ) : origem.qrPendente == null && origem.descricaoManual ? (
        <OrigemBanner
          fonte="manual"
          titulo="Localização informada manualmente"
          subtitulo={origem.descricaoManual}
        />
      ) : null}


      {origem.qrPendente == null && origem.lat !== null && origem.lng !== null ? (
        <OrigemBanner
          fonte="geolocation"
          titulo="Localização aproximada obtida."
          subtitulo={`Lat ${origem.lat.toFixed(5)}, Lng ${origem.lng.toFixed(5)}${
            origem.precisaoMetros ? ` (±${Math.round(origem.precisaoMetros)} m)` : ""
          }`}
        />
      ) : null}

      {/* Ações */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={pedirLocalizacao}
          disabled={status === "loading"}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-60"
          aria-busy={status === "loading"}
        >
          <Satellite size={22} strokeWidth={2.25} aria-hidden="true" />
          {status === "loading" ? "Obtendo localização..." : "Usar minha localização"}
        </button>
        <button
          type="button"
          onClick={() => setScannerAberto(true)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
        >
          <Camera size={22} strokeWidth={2.25} aria-hidden="true" />
          Escanear QR code
        </button>
        <button
          type="button"
          onClick={() => setMostrarManual((v) => !v)}
          aria-expanded={mostrarManual}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
        >
          <PenLine size={22} strokeWidth={2.25} aria-hidden="true" />
          Informar manualmente
        </button>

      </div>

      {/* Mensagens de status */}
      <div role="status" aria-live="polite" className="mt-3 grid gap-2 text-sm">
        {status === "denied" ? (
          <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-foreground">
            Não foi possível acessar sua localização. Você ainda pode informar
            manualmente onde está ou escanear um QR code próximo.
          </p>
        ) : null}
        {status === "unavailable" ? (
          <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-foreground">
            Seu dispositivo não disponibilizou a localização. Informe
            manualmente ou escaneie um QR code próximo.
          </p>
        ) : null}
        {status === "error" && erro ? (
          <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-foreground">
            Erro ao obter localização: {erro}
          </p>
        ) : null}
      </div>

      {/* Formulário manual */}
      {mostrarManual ? (
        <div className="mt-4 grid gap-3 rounded-xl border border-border bg-secondary/40 p-3">
          <div className="grid gap-1.5">
            <label htmlFor="loc-manual-select" className="text-sm font-medium text-foreground">
              Local mais próximo (opcional)
            </label>
            <select
              id="loc-manual-select"
              value={escolhaManual}
              onChange={(e) => setEscolhaManual(e.target.value)}
              className="min-h-11 rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground"
            >
              <option value="">— Selecione —</option>
              {LOCAIS.filter((l) => l.latitude != null && l.longitude != null).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="loc-manual-texto" className="text-sm font-medium text-foreground">
              Ou descreva onde você está
            </label>
            <input
              id="loc-manual-texto"
              type="text"
              value={textoManual}
              onChange={(e) => setTextoManual(e.target.value)}
              placeholder="Ex.: Em frente ao café do Bloco D"
              className="min-h-11 rounded-xl border border-input bg-card px-3 py-2 text-base text-foreground"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={confirmarManual}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setMostrarManual(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : null}

      {(origem.localId || origem.descricaoManual || origem.lat !== null) ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Esses dados serão usados ao solicitar ajuda de um monitor.
          </span>
          <button
            type="button"
            onClick={() => {
              origemStore.clear();
              setStatus("idle");
            }}
            className="underline hover:text-foreground"
          >
            Limpar localização
          </button>
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">
          Você também pode acessar este app escaneando um <strong className="text-foreground">QR code</strong>{" "}
          próximo, espalhado pelo campus.
        </p>

      )}

      <QrScannerDialog open={scannerAberto} onClose={() => setScannerAberto(false)} />
    </section>
  );
}


function OrigemBanner({
  fonte,
  titulo,
  subtitulo,
}: {
  fonte: OrigemFonteLabel;
  titulo: string;
  subtitulo?: string;
}) {
  const meta = fonteMeta(fonte);
  return (
    <div
      className={`mt-3 rounded-xl border px-3 py-2 ${meta.cls}`}
      role="note"
    >
      <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {meta.icon} {meta.label}
      </p>
      <p className="mt-0.5 font-semibold text-foreground">{titulo}</p>
      {subtitulo ? <p className="text-sm text-muted-foreground">{subtitulo}</p> : null}
    </div>
  );
}

type OrigemFonteLabel = "qrcode" | "manual" | "geolocation" | null;

function fonteMeta(fonte: OrigemFonteLabel): { icon: ReactNode; label: string; cls: string } {
  switch (fonte) {
    case "qrcode":
      return { icon: <ScanLine size={16} strokeWidth={2.25} aria-hidden="true" />, label: "Via QR code", cls: "border-primary/40 bg-primary/5" };
    case "manual":
      return { icon: <PenLine size={16} strokeWidth={2.25} aria-hidden="true" />, label: "Informado manualmente", cls: "border-border bg-secondary/60" };
    case "geolocation":
      return { icon: <Satellite size={16} strokeWidth={2.25} aria-hidden="true" />, label: "Localização do dispositivo", cls: "border-success/40 bg-success/5" };
    default:
      return { icon: <MapPin size={16} strokeWidth={2.25} aria-hidden="true" />, label: "Origem", cls: "border-border bg-card" };
  }
}

/**
 * Lê `?qcode=...` (novo) ou `?qrcodeid=...` (legado) e `?local=...` da URL
 * e registra a origem no store. Usado no /index e nas rotas de formulário.
 *
 * Quando há QR code na URL, a localização antiga é descartada imediatamente,
 * a interface mostra “buscando localização” e a resolução acontece no cliente.
 */
export function useReadLocalFromSearch(
  local: string | undefined,
  qcode?: string | number | undefined,
) {
  const n = (() => {
    const peloRouter = extrairQrcodeId(qcode);
    if (peloRouter !== null) return peloRouter;
    if (typeof window === "undefined") return null;
    return qrcodeIdFromSearchString(window.location.search);
  })();

  // Aplicação SÍNCRONA no primeiro render: precisa acontecer antes de qualquer
  // hidratação do localStorage, senão o app pode abrir na localização anterior.
  const aplicadoRef = useRef<number | null>(null);
  if (typeof window !== "undefined" && n !== null && aplicadoRef.current !== n) {
    aplicadoRef.current = n;
    origemStore.setQrPendente(n, "url");
  }

  useEffect(() => {
    if (n !== null) {
      origemStore.setQrPendente(n, "url");
      let cancelado = false;
      void (async () => {
        try {
          const { resolveQrPonto } = await import("@/lib/qr-pontos.functions");
          const ponto = await resolveQrPonto({ data: { qrcodeid: n } });
          if (cancelado) return;
          const qcodeAtual = typeof window === "undefined"
            ? n
            : qrcodeIdFromSearchString(window.location.search);
          if (qcodeAtual !== n || !origemStore.isQrAtual(n)) return;
          if (ponto) {
            // Cadastro da equipe é a fonte de verdade.
            origemStore.setFromQrPonto(ponto);
            return;
          }
          // QR impresso, mas ainda não cadastrado (ou inativo).
          origemStore.setQrDesconhecido(n);
        } catch {
          if (cancelado) return;
          const qcodeAtual = typeof window === "undefined"
            ? n
            : qrcodeIdFromSearchString(window.location.search);
          if (qcodeAtual !== n || !origemStore.isQrAtual(n)) return;
          origemStore.setQrErro(n);
        }
      })();
      return () => {
        cancelado = true;
      };
    }
    applyLocalParam(local);
  }, [local, n]);
}



// Aceita um id de LOCAIS, ou um nome (case-insensitive, igualdade ou
// prefixo/inclusão). Se não casar, registra como descrição manual.
function applyLocalParam(local: string | undefined) {
  if (!local) return;
  const raw = local.trim();
  if (!raw) return;
  const norm = raw.toLowerCase();
  const match =
    LOCAIS.find((l) => l.id.toLowerCase() === norm) ??
    LOCAIS.find((l) => l.nome.toLowerCase() === norm) ??
    LOCAIS.find((l) => l.nome.toLowerCase().startsWith(norm)) ??
    LOCAIS.find((l) => l.nome.toLowerCase().includes(norm));
  if (match) {
    // `?local=` não é QR code: registra como seleção de local, não como QR.
    origemStore.setLocalManual(match.id, match.nome);
  } else {
    origemStore.setLocalManual(null, raw);
  }
}


