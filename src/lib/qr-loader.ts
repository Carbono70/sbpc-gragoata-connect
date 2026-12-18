// Resolve o ponto de um `?qcode=` já no loader da rota (servidor), para que a
// página abra com a localização correta — sem passar pela localização do QR
// code lido anteriormente (persistida em localStorage).
import type { QrPontoPublico } from "./qr-pontos.functions";

export type QrLoaderData = { qrPonto?: QrPontoPublico | null };

export async function carregarQrPonto(
  qcode: number | undefined,
): Promise<QrLoaderData> {
  if (!qcode || !Number.isFinite(qcode) || qcode <= 0) return {};
  try {
    const { resolveQrPonto } = await import("./qr-pontos.functions");
    const ponto = await resolveQrPonto({ data: { qrcodeid: qcode } });
    if (ponto && ponto.qrcodeid !== qcode) return {};
    return { qrPonto: ponto ?? null };
  } catch {
    // Falhou no servidor: o cliente tenta de novo (e mostra erro se falhar).
    return {};
  }
}
