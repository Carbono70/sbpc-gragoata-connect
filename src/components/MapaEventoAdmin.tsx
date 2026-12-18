// Seção "Mapa do evento" na tela /admin. Localiza o usuário sobre o mapa
// georreferenciado do campus Gragoatá. Nesta versão suporta apenas GPS do
// dispositivo e coordenadas manuais (para teste). Métodos futuros: QR,
// seleção da lista de locais, descrição textual.
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crosshair, LocateFixed, Trash2 } from "lucide-react";
import { CENTRO_MAPA, type MarcadorMapa, type PosicaoUsuario } from "@/lib/mapa-evento";
import { parseLatLng } from "@/lib/coord-parse";
import { listQrPontos } from "@/lib/qr-pontos.functions";
import { useLocais } from "@/lib/locais";

const MapaLeaflet = lazy(() => import("./MapaLeaflet"));

function MapSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-secondary/40 text-sm text-muted-foreground">
      Carregando mapa…
    </div>
  );
}

export function MapaEventoAdmin() {
  const [posicao, setPosicao] = useState<PosicaoUsuario | null>(null);
  const [latInput, setLatInput] = useState<string>(String(CENTRO_MAPA[0]));
  const [lngInput, setLngInput] = useState<string>(String(CENTRO_MAPA[1]));
  const [colar, setColar] = useState<string>("");
  const [erro, setErro] = useState<string | null>(null);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);

  const handleMapClick = async (lat: number, lng: number) => {
    setErro(null);
    const texto = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    setLatInput(String(lat));
    setLngInput(String(lng));
    setPosicao({ lat, lng, origem: "manual" });
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(texto);
        setCopiado(texto);
        setTimeout(() => setCopiado(null), 2500);
      }
    } catch {
      // ignora falha de clipboard (permissões); coordenadas já estão nos campos.
    }
  };

  const usarGps = () => {
    setErro(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErro("Este dispositivo não expõe geolocalização.");
      return;
    }
    setBuscandoGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscandoGps(false);
        setPosicao({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          origem: "gps",
        });
      },
      (err) => {
        setBuscandoGps(false);
        setErro(
          err.code === err.PERMISSION_DENIED
            ? "Permissão de localização negada pelo navegador."
            : "Não foi possível obter a posição do GPS.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const posicionarManual = () => {
    setErro(null);
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setErro("Latitude e longitude devem ser números.");
      return;
    }
    setPosicao({ lat, lng, origem: "manual" });
  };

  const aplicarColado = () => {
    setErro(null);
    const par = parseLatLng(colar);
    if (!par) {
      setErro('Cole no formato "lat, lng" (ex.: -22.8984, -43.1319).');
      return;
    }
    setLatInput(String(par.lat));
    setLngInput(String(par.lng));
    setPosicao({ lat: par.lat, lng: par.lng, origem: "manual" });
  };

  const limpar = () => {
    setPosicao(null);
    setErro(null);
  };

  const marcadores = useMemo<MarcadorMapa[]>(() => {
    if (!posicao) return [];
    if (posicao.origem === "gps") {
      return [{ tipo: "gps", lat: posicao.lat, lng: posicao.lng, accuracy: posicao.accuracy }];
    }
    return [{ tipo: "local", lat: posicao.lat, lng: posicao.lng }];
  }, [posicao]);

  // Camadas administrativas: QR codes e localidades geolocalizadas.
  const fetchQrPontos = useServerFn(listQrPontos);
  const { data: qrPontos } = useQuery({
    queryKey: ["admin-mapa-qr-pontos"],
    queryFn: () => fetchQrPontos(),
    staleTime: 60_000,
  });
  const locais = useLocais();

  const pontosAdmin = useMemo(
    () => ({
      qrcodes: (qrPontos ?? [])
        .filter((q) => q.lat != null && q.lng != null && q.ativo)
        .map((q) => ({
          nome: (q.nome ?? "").trim() || `#${q.qrcodeid}`,
          lat: q.lat as number,
          lng: q.lng as number,
        })),
      localidades: locais
        .filter(
          (l) =>
            l.ativo &&
            l.latitude != null &&
            l.longitude != null &&
            !l.tipos.includes("ponto_embarque"),
        )
        .map((l) => ({
          nome: l.nome,
          lat: l.latitude as number,
          lng: l.longitude as number,
        })),
      pontosEmbarque: locais
        .filter(
          (l) =>
            l.ativo &&
            l.latitude != null &&
            l.longitude != null &&
            l.tipos.includes("ponto_embarque"),
        )
        .map((l) => ({
          nome: l.nome,
          lat: l.latitude as number,
          lng: l.longitude as number,
        })),
    }),
    [qrPontos, locais],
  );



  return (
    <section className="grid gap-4 lg:grid-cols-[320px,1fr]">
      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">Mapa do evento</h2>
          <p className="text-xs text-muted-foreground">
            Localize um visitante sobre o mapa georreferenciado do Campus Gragoatá.
          </p>
        </div>

        <div className="grid gap-2">
          <button
            type="button"
            onClick={usarGps}
            disabled={buscandoGps}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            <LocateFixed size={16} aria-hidden="true" />
            {buscandoGps ? "Buscando GPS…" : "Usar minha localização (GPS)"}
          </button>
        </div>

        <div className="grid gap-2 rounded-lg border border-border bg-background/40 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Coordenadas manuais (teste)
          </p>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Latitude</span>
            <input
              type="number"
              step="any"
              value={latInput}
              onChange={(e) => setLatInput(e.target.value)}
              className="min-h-9 rounded-md border border-border bg-background px-2 text-sm"
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Longitude</span>
            <input
              type="number"
              step="any"
              value={lngInput}
              onChange={(e) => setLngInput(e.target.value)}
              className="min-h-9 rounded-md border border-border bg-background px-2 text-sm"
            />
          </label>
          <button
            type="button"
            onClick={posicionarManual}
            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-border bg-secondary px-3 py-1.5 text-sm font-medium hover:bg-secondary/80"
          >
            <Crosshair size={14} aria-hidden="true" />
            Posicionar aqui
          </button>

          <label className="mt-1 grid gap-1 text-xs">
            <span className="text-muted-foreground">Ou colar "lat, lng"</span>
            <div className="flex gap-1">
              <input
                type="text"
                value={colar}
                onChange={(e) => setColar(e.target.value)}
                placeholder="-22.8984, -43.1319"
                className="min-h-9 flex-1 rounded-md border border-border bg-background px-2 text-sm"
              />
              <button
                type="button"
                onClick={aplicarColado}
                className="inline-flex min-h-9 items-center rounded-md border border-border bg-secondary px-2 text-xs font-medium hover:bg-secondary/80"
              >
                Aplicar
              </button>
            </div>
          </label>
        </div>

        {erro ? (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
            {erro}
          </p>
        ) : null}

        {posicao ? (
          <div className="grid gap-1 rounded-lg border border-border bg-background/40 p-3 text-xs">
            <p>
              <span className="font-semibold">Origem:</span>{" "}
              <span className="uppercase">{posicao.origem}</span>
            </p>
            <p>
              <span className="font-semibold">Lat:</span> {posicao.lat.toFixed(5)}
            </p>
            <p>
              <span className="font-semibold">Lng:</span> {posicao.lng.toFixed(5)}
            </p>
            {posicao.accuracy ? (
              <p>
                <span className="font-semibold">Precisão:</span>{" "}
                ±{Math.round(posicao.accuracy)} m
              </p>
            ) : null}
            <button
              type="button"
              onClick={limpar}
              className="mt-1 inline-flex min-h-8 items-center justify-center gap-1 rounded-md border border-border bg-secondary px-2 py-1 text-xs hover:bg-secondary/80"
            >
              <Trash2 size={12} aria-hidden="true" /> Limpar
            </button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Nenhuma posição ativa.</p>
        )}
      </div>

      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Dica: clique em qualquer ponto do mapa para copiar as coordenadas (lat, lng) para a área de transferência.
          </span>
          {copiado ? (
            <span className="rounded-md border border-primary/40 bg-primary/10 px-2 py-1 font-medium text-primary">
              Copiado: {copiado}
            </span>
          ) : null}
        </div>
        <div className="h-[70vh] min-h-[420px] overflow-hidden rounded-2xl border border-border bg-secondary/40">
          <ClientOnly fallback={<MapSkeleton />}>
            <Suspense fallback={<MapSkeleton />}>
              <MapaLeaflet
                marcadores={marcadores}
                altura="100%"
                onMapClick={handleMapClick}
                pontosAdmin={pontosAdmin}
              />
            </Suspense>
          </ClientOnly>
        </div>
      </div>
    </section>
  );
}
