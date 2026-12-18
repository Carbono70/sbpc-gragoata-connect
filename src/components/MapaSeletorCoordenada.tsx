// Seletor de coordenada de uma localidade sobre o mapa georreferenciado do
// evento (o mesmo usado em "Mapa do evento"). Um clique define a posição e
// devolve lat/lng com 5 casas decimais.
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useMemo } from "react";
import type { MarcadorMapa } from "@/lib/mapa-evento";

const MapaLeaflet = lazy(() => import("./MapaLeaflet"));

function MapSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-secondary/40 text-sm text-muted-foreground">
      Carregando mapa…
    </div>
  );
}

type Props = {
  lat: number | null;
  lng: number | null;
  nome?: string;
  onChange: (lat: number, lng: number) => void;
};

export function MapaSeletorCoordenada({ lat, lng, nome, onChange }: Props) {
  const marcadores = useMemo<MarcadorMapa[]>(
    () =>
      lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
        ? [{ tipo: "local", lat, lng, label: nome?.trim() || "Localidade" }]
        : [],
    [lat, lng, nome],
  );

  return (
    <div className="grid gap-2">
      <p className="text-xs text-muted-foreground">
        Clique no mapa para definir a posição da localidade. A latitude e a longitude acima são
        preenchidas automaticamente.
      </p>
      <div className="h-[60vh] min-h-[360px] overflow-hidden rounded-xl border border-border bg-secondary/40">
        <ClientOnly fallback={<MapSkeleton />}>
          <Suspense fallback={<MapSkeleton />}>
            <MapaLeaflet
              marcadores={marcadores}
              altura="100%"
              onMapClick={(la, ln) => onChange(Number(la.toFixed(5)), Number(ln.toFixed(5)))}
            />
          </Suspense>
        </ClientOnly>
      </div>
      <p className="text-xs text-muted-foreground">
        {marcadores.length > 0
          ? `Posição atual: ${lat!.toFixed(5)}, ${lng!.toFixed(5)}`
          : "Sem coordenadas cadastradas."}
      </p>
    </div>
  );
}
