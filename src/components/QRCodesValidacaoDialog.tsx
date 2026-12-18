import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { Camera, CheckCircle2, Pencil, X, AlertTriangle, Loader2, MapPin } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { listQrPontos, type QrPonto } from "@/lib/qr-pontos.functions";
import { useLocais } from "@/lib/locais";
import { extrairQrcodeId } from "@/lib/qr-parse";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Chamado quando o operador escolhe editar um ponto. */
  onEditar: (ponto: QrPonto) => void;
  /** Chamado quando o QR lido não está cadastrado, para iniciar cadastro. */
  onCadastrar: (qrcodeid: number) => void;
};

/**
 * Passo 6/7 do fluxo do operador: aponta a câmera para um QR já instalado,
 * exibe o relatório do ponto cadastrado e permite validar ou editar.
 */
export function QRCodesValidacaoDialog({ open, onClose, onEditar, onCadastrar }: Props) {
  const locais = useLocais();
  const listFn = useServerFn(listQrPontos);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const [erro, setErro] = useState("");
  const [ponto, setPonto] = useState<QrPonto | null>(null);
  const [qrcodeIdLido, setQrcodeIdLido] = useState<number | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [validado, setValidado] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErro("");
    setPonto(null);
    setQrcodeIdLido(null);
    setValidado(false);

    const video = videoRef.current;
    if (!video) return;

    const scanner = new QrScanner(
      video,
      (result) => {
        const texto = typeof result === "string" ? result : result.data;
        handleResult(texto);
      },
      { highlightScanRegion: true, highlightCodeOutline: true, maxScansPerSecond: 5 },
    );
    scannerRef.current = scanner;
    scanner.start().catch((e) => {
      setErro(e?.message ?? "Não foi possível acessar a câmera.");
    });

    return () => {
      scanner.stop();
      scanner.destroy();
      scannerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function handleResult(texto: string) {
    if (buscando || ponto) return;
    const id = extrairQrcodeId(texto);
    if (id === null) {
      setErro("Não foi possível identificar um número no QR. Tente outro ângulo.");
      return;
    }
    setQrcodeIdLido(id);
    setBuscando(true);
    setErro("");
    try {
      // Busca via a lista completa (o operador tem acesso via role).
      const todos = await listFn();
      const encontrado = todos.find((p) => p.qrcodeid === id) ?? null;
      setPonto(encontrado);
      if (!encontrado) {
        setErro(`QR code #${id} ainda não está cadastrado.`);
      }
      // pausa o scanner enquanto o relatório está aberto
      scannerRef.current?.stop();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setBuscando(false);
    }
  }

  function reescanear() {
    setPonto(null);
    setQrcodeIdLido(null);
    setErro("");
    scannerRef.current?.start().catch(() => {});
  }

  if (!open) return null;

  const nomeLocal = ponto?.local_id
    ? (locais.find((l) => l.id === ponto.local_id)?.nome ?? "—")
    : "—";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="valida-qr-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Camera size={18} className="text-primary" />
            <h2 id="valida-qr-titulo" className="text-base font-semibold text-foreground">
              Validar QR code
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4">
          {!ponto && !validado ? (
            <>
              <div className="relative overflow-hidden rounded-xl bg-black">
                <video
                  ref={videoRef}
                  className="aspect-video w-full object-cover"
                  playsInline
                  muted
                />
                {buscando ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm text-white">
                    <Loader2 className="mr-2 animate-spin" size={16} /> Consultando cadastro…
                  </div>
                ) : null}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Aponte a câmera para o QR code fixado no ponto. O sistema exibirá o
                relatório do cadastro para conferência.
              </p>
              {erro ? (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning-foreground" />
                  <div className="flex-1">
                    <p>{erro}</p>
                    {qrcodeIdLido !== null && !ponto ? (
                      <button
                        type="button"
                        onClick={() => onCadastrar(qrcodeIdLido)}
                        className="mt-2 inline-flex min-h-9 items-center rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-95"
                      >
                        Cadastrar QR #{qrcodeIdLido}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={reescanear}
                      className="ml-2 mt-2 inline-flex min-h-9 items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-secondary"
                    >
                      Ler novamente
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {ponto && !validado ? (
            <>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Relatório do ponto
              </p>
              <dl className="mt-2 grid gap-2 rounded-xl border border-border bg-secondary/40 p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="font-medium text-muted-foreground">ID</dt>
                  <dd className="font-mono">#{ponto.qrcodeid}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="font-medium text-muted-foreground">Nome</dt>
                  <dd className="text-right">{ponto.nome ?? <em>(sem nome)</em>}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="font-medium text-muted-foreground">Local relacionado</dt>
                  <dd className="text-right">{nomeLocal}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Descrição</dt>
                  <dd className="mt-0.5">{ponto.descricao ?? <em>(sem descrição)</em>}</dd>
                </div>
                {ponto.lat !== null && ponto.lng !== null ? (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin size={12} /> {ponto.lat.toFixed(5)}, {ponto.lng.toFixed(5)}
                    {ponto.precisao_metros ? ` (±${Math.round(ponto.precisao_metros)} m)` : ""}
                  </div>
                ) : null}
                {!ponto.ativo ? (
                  <p className="text-xs text-warning-foreground">Ponto marcado como inativo.</p>
                ) : null}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setValidado(true)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95"
                >
                  <CheckCircle2 size={16} /> Validar
                </button>
                <button
                  type="button"
                  onClick={() => onEditar(ponto)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-secondary"
                >
                  <Pencil size={16} /> Editar informações do ponto
                </button>
                <button
                  type="button"
                  onClick={reescanear}
                  className="inline-flex min-h-10 items-center rounded-xl border border-border bg-card px-4 py-2 text-sm hover:bg-secondary"
                >
                  Ler outro
                </button>
              </div>
            </>
          ) : null}

          {validado && ponto ? (
            <div className="grid gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4 text-center">
              <CheckCircle2 size={32} className="mx-auto text-primary" />
              <p className="text-sm font-semibold">
                Ponto #{ponto.qrcodeid} validado com sucesso.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={reescanear}
                  className="inline-flex min-h-10 items-center rounded-xl border border-border bg-card px-4 py-2 text-sm hover:bg-secondary"
                >
                  Validar outro QR
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-10 items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95"
                >
                  Concluir
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
