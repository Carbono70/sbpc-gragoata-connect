import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { Camera, X } from "lucide-react";
import { LOCAIS, useLocaisSubscription } from "@/lib/locais";
import { origemStore } from "@/lib/origem";
import { extrairQrcodeId } from "@/lib/qr-parse";
import { announce } from "@/lib/a11y";

type Props = {
  open: boolean;
  onClose: () => void;
};

/**
 * Abre a câmera e tenta ler um QR code. Quando o QR contém um parâmetro
 * `?local=<id>` (gerado pelo painel admin), registra o local como origem.
 */
export function QrScannerDialog({ open, onClose }: Props) {
  useLocaisSubscription();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [erro, setErro] = useState<string>("");
  const [info, setInfo] = useState<string>("Aponte a câmera para um QR code.");
  const ultimoQrRef = useRef<number | null>(null);

  // Foco e tecla Esc
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = (document.activeElement as HTMLElement) ?? null;
    // Move o foco para dentro do diálogo para que leitores de tela leiam o título.
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    setErro("");
    setInfo("Aponte a câmera para um QR code.");
    announce("Leitor de QR code aberto. Aponte a câmera para um QR code do campus.");

    const video = videoRef.current;
    if (!video) return;

    const scanner = new QrScanner(
      video,
      (result) => {
        const texto = typeof result === "string" ? result : result.data;
        handleResult(texto);
      },
      {
        highlightScanRegion: true,
        highlightCodeOutline: true,
        preferredCamera: "environment",
        maxScansPerSecond: 5,
      },
    );
    scannerRef.current = scanner;

    scanner.start().catch((e: unknown) => {
      const msg = (e as Error)?.message || "Não foi possível acessar a câmera.";
      setErro(msg);
      announce(`Erro no leitor de QR code: ${msg}`, "assertive");
    });

    return () => {
      scanner.stop();
      scanner.destroy();
      scannerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function handleResult(texto: string) {
    const qrcodeid = extrairQrcodeId(texto);
    let localId: string | null = null;
    const bruto = texto.trim();
    try {
      const u = new URL(bruto, "https://sbpc.lovable.app");
      localId = u.searchParams.get("local");
    } catch {
      if (qrcodeid === null) localId = bruto || null;
    }

    if (qrcodeid !== null) {
      const id = qrcodeid;
      ultimoQrRef.current = id;
      origemStore.setQrPendente(id, "scanner");
      setErro("");
      setInfo(`Identificando o ponto do QR code #${id}…`);
      // resolução pública via server fn — busca o ponto e registra
      void (async () => {
        try {
          const { resolveQrPonto } = await import("@/lib/qr-pontos.functions");
          const ponto = await resolveQrPonto({ data: { qrcodeid: id } });
          if (ultimoQrRef.current !== id || !origemStore.isQrAtual(id)) return;
          if (!ponto) {
            origemStore.setQrDesconhecido(id);
            setErro(`QR code #${id} não está cadastrado.`);
            return;
          }
          const aplicado = origemStore.setFromQrPonto(ponto);
          if (!aplicado) return;
          const mensagem = `Ponto reconhecido: ${ponto.nome} (#${ponto.qrcodeid}).`;
          setInfo(mensagem);
          announce(mensagem);
          setTimeout(() => onClose(), 600);
        } catch (e) {
          if (ultimoQrRef.current !== id || !origemStore.isQrAtual(id)) return;
          origemStore.setQrErro(id);
          setErro((e as Error).message || "Erro ao resolver QR code.");
        }
      })();
      return;
    }

    if (!localId) {
      setErro("QR code lido, mas não contém um ponto válido.");
      return;
    }
    origemStore.setLocalFromQR(localId);
    const conhecido = LOCAIS.find((l) => l.id === localId);
    const mensagem = conhecido
      ? `Local reconhecido: ${conhecido.nome}.`
      : `Local registrado (${localId}).`;
    setInfo(mensagem);
    announce(mensagem);
    setTimeout(() => onClose(), 600);
  }

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-dialog-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 id="qr-dialog-titulo" className="inline-flex items-center gap-1.5 text-base font-semibold text-card-foreground">
            <Camera size={22} strokeWidth={2.25} aria-hidden="true" />
            Escanear QR code
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
            aria-label="Fechar leitor de QR code"
          >
            <X size={22} strokeWidth={2.25} aria-hidden="true" />
          </button>
        </div>

        <div className="relative aspect-square w-full bg-black">
          <video
            ref={videoRef}
            className="size-full object-cover"
            muted
            playsInline
          />
        </div>

        <div className="grid gap-2 px-4 py-3">
          {erro ? (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-foreground">
              {erro}
            </p>
          ) : (
            <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
              {info}
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
