// Helper puro para escolher o ponto de embarque mais próximo de uma coordenada,
// entre os locais cadastrados com o tipo `ponto_embarque`.
import { getPontosDeEmbarque, type Local } from "@/lib/locais";

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function pontoEmbarqueMaisProximo(
  lat: number | null | undefined,
  lng: number | null | undefined,
): Local | null {
  if (lat == null || lng == null) return null;
  const pontos = getPontosDeEmbarque().filter(
    (p) => typeof p.latitude === "number" && typeof p.longitude === "number",
  );
  if (pontos.length === 0) return null;
  let melhor: Local | null = null;
  let melhorDist = Infinity;
  for (const p of pontos) {
    const d = haversineKm(lat, lng, p.latitude as number, p.longitude as number);
    if (d < melhorDist) {
      melhorDist = d;
      melhor = p;
    }
  }
  return melhor;
}
