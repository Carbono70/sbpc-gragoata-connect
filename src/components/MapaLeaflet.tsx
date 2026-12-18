// Renderização Leaflet do mapa do evento (v2). Carregado apenas no cliente via
// React.lazy — nunca importar estaticamente de código SSR-reachable
// (Leaflet toca `window` no import).
//
// Suporta:
//  - base do mapa (camada 03) sempre visível
//  - overlays SBPC (Nome / Ícone) — ImageOverlay que escala com o zoom
//  - camadas de localizadores (05–19) — sprites em tamanho absoluto (px)
//  - painel dobrável para ligar/desligar camadas e escolher P/M/G
//  - marcadores dinâmicos de chamado (gps/local/qr/descricao)
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import { LocateFixed } from "lucide-react";
import {
  MapContainer,
  ImageOverlay,
  CircleMarker,
  Circle,
  Marker,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  BOUNDS_MAPA,
  CENTRO_MAPA,
  type MarcadorMapa,
} from "@/lib/mapa-evento";
import {
  ANCORAS,
  BASE_MAPA_URL,
  BLOCOS_SINTETICOS,
  CAMADAS,
  FATOR_TAMANHO,
  idsPadraoLigados,
  uvParaLatLng,
  type TamanhoIcone,
} from "@/lib/mapa-v2/camadas";
import { SPRITE_URLS } from "@/lib/mapa-v2/sprites";
import { PainelCamadas } from "./mapa-v2/PainelCamadas";

/** Ponto rotulado das camadas administrativas (QR codes / localidades). */
export type PontoRotulado = { nome: string; lat: number; lng: number };

export const CAMADA_QRCODES = "admin_qrcodes";
export const CAMADA_LOCALIDADES = "admin_localidades";
export const CAMADA_PONTOS_EMBARQUE = "admin_pontos_embarque";

type Props = {
  marcadores?: MarcadorMapa[];
  /** Se definido, o próximo clique no mapa dispara este callback (lat/lng). */
  onMapClick?: (lat: number, lng: number) => void;
  /** Altura em CSS (default: 100%). */
  altura?: string;
  /** Zoom inicial (default 17). */
  zoom?: number;
  /** Visibilidade inicial das camadas. Default: todas ligadas. */
  visiveisIniciais?: Record<string, boolean>;
  /** Se `false`, não lê/grava a visibilidade em localStorage. Default: `true`. */
  persistirVisiveis?: boolean;
  /**
   * Camadas exclusivas da interface de administração: QR codes geolocalizados
   * (quadrados laranjas) e localidades geolocalizadas (losangos pretos).
   */
  pontosAdmin?: {
    qrcodes: PontoRotulado[];
    localidades: PontoRotulado[];
    pontosEmbarque?: PontoRotulado[];
  };
};

const LS_VISIVEIS = "sbpc.mapa.v2.visiveis";
const LS_TAMANHO = "sbpc.mapa.v2.tamanho";

// Agrupa pontos que compartilham a mesma coordenada (5 casas) para que o
// tooltip liste todos os nomes separados por vírgula.
function agruparPorCoordenada(pontos: PontoRotulado[]) {
  const mapa = new Map<string, { lat: number; lng: number; nomes: string[] }>();
  for (const p of pontos) {
    const key = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
    const atual = mapa.get(key);
    if (atual) atual.nomes.push(p.nome);
    else mapa.set(key, { lat: p.lat, lng: p.lng, nomes: [p.nome] });
  }
  return [...mapa.entries()].map(([key, v]) => ({ key, ...v }));
}

function iconeQuadrado(cor: string) {
  return L.divIcon({
    className: "sbpc-marker-square",
    html: `<div style="width:16px;height:16px;background:${cor};border:2px solid #fff;box-shadow:0 0 0 1px ${cor};"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

function iconeLosango(cor: string) {
  return L.divIcon({
    className: "sbpc-marker-diamond",
    html: `<div style="width:14px;height:14px;background:${cor};border:2px solid #fff;transform:rotate(45deg);box-shadow:0 0 0 1px ${cor};"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function iconeTriangulo(cor: string) {
  return L.divIcon({
    className: "sbpc-marker-triangle",
    html: `<div style="width:0;height:0;border-left:10px solid transparent;border-right:10px solid transparent;border-bottom:16px solid ${cor};filter:drop-shadow(0 0 1px #fff);"></div>`,
    iconSize: [20, 16],
    iconAnchor: [10, 14],
  });
}

function FitTo({ marcadores }: { marcadores: MarcadorMapa[] }) {
  const map = useMap();
  useEffect(() => {
    if (marcadores.length === 0) return;
    if (marcadores.length > 1) {
      // Vários pontos (ex.: embarque + desembarque): enquadra todos.
      const bounds = L.latLngBounds(marcadores.map((m) => [m.lat, m.lng] as [number, number]));
      map.flyToBounds(bounds, { padding: [40, 40], maxZoom: 18, duration: 0.6 });
      return;
    }
    const primeiro = marcadores[0];
    map.flyTo([primeiro.lat, primeiro.lng], Math.max(map.getZoom(), 18), {
      duration: 0.6,
    });
  }, [marcadores, map]);
  return null;
}

function BotaoCentralizar({ marcadores }: { marcadores: MarcadorMapa[] }) {
  const map = useMap();
  if (marcadores.length === 0) return null;
  const alvo = marcadores[0];
  return (
    <button
      type="button"
      onClick={() =>
        map.flyTo([alvo.lat, alvo.lng], Math.max(map.getZoom(), 18), { duration: 0.5 })
      }
      aria-label="Centralizar mapa no solicitante"
      title="Centralizar mapa no solicitante"
      className="absolute bottom-3 right-3 z-[500] inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-md hover:bg-secondary"
    >
      <LocateFixed size={18} aria-hidden />
      Centralizar
    </button>
  );
}



function ClickCatcher({ onClick }: { onClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

// Overlay SBPC com escala amortecida: em refZoom bate com BOUNDS_MAPA;
// em zooms diferentes o tamanho varia com fator 2^((refZoom - z) * (1 - k)).
// k=0 → tamanho fixo em px; k=1 → escala normal. 0.5 fica no meio.
const SBPC_REF_ZOOM = 17;
const SBPC_SHRINK_K = 0.15;

function SbpcOverlayAmortecido({ url }: { url: string }) {
  const map = useMap();
  const [z, setZ] = useState(() => map.getZoom());
  useMapEvents({
    zoom: () => setZ(map.getZoom()),
    zoomend: () => setZ(map.getZoom()),
  });
  const [sw, ne] = BOUNDS_MAPA;
  // Em zoom <= ref: fixo em BOUNDS_MAPA (acompanha o mapa). Em zoom > ref:
  // encolhe suavemente em torno do centro para não ficar grande demais.
  const fator = z <= SBPC_REF_ZOOM ? 1 : Math.pow(2, (SBPC_REF_ZOOM - z) * SBPC_SHRINK_K);
  const centerLat = (sw[0] + ne[0]) / 2;
  const centerLng = (sw[1] + ne[1]) / 2;
  const halfLat = (ne[0] - sw[0]) / 2;
  const halfLng = (ne[1] - sw[1]) / 2;
  const bounds: [[number, number], [number, number]] = [
    [centerLat - halfLat * fator, centerLng - halfLng * fator],
    [centerLat + halfLat * fator, centerLng + halfLng * fator],
  ];
  return <ImageOverlay url={url} bounds={bounds} opacity={1} />;
}


function iconeSprite(url: string, sizePx: number) {
  return L.icon({
    iconUrl: url,
    iconSize: [sizePx, sizePx],
    iconAnchor: [sizePx / 2, sizePx / 2],
    className: "sbpc-mapa-sprite",
  });
}

function iconeBadgeBloco(label: string, sizePx: number) {
  return L.divIcon({
    className: "sbpc-bloco-sintetico",
    html: `<div style="width:${sizePx}px;height:${sizePx}px;border-radius:9999px;background:#000000;border:2px solid #000000;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${Math.round(sizePx * 0.5)}px;line-height:1;color:#ffffff;box-shadow:0 1px 2px rgba(0,0,0,0.25);">${label}</div>`,
    iconSize: [sizePx, sizePx],
    iconAnchor: [sizePx / 2, sizePx / 2],
  });
}


function iconeCirculoLetra(cor: string, borda: string, letra: string, sizePx = 24) {
  return L.divIcon({
    className: "sbpc-marcador-chamado",
    html: `<div style="width:${sizePx}px;height:${sizePx}px;border-radius:9999px;background:${cor};border:2px solid ${borda};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${Math.round(sizePx * 0.55)}px;line-height:1;color:#ffffff;box-shadow:0 1px 3px rgba(0,0,0,0.35);">${letra}</div>`,
    iconSize: [sizePx, sizePx],
    iconAnchor: [sizePx / 2, sizePx / 2],
  });
}

export default function MapaLeaflet({
  marcadores = [],
  onMapClick,
  altura = "100%",
  zoom = 17,
  visiveisIniciais,
  persistirVisiveis = true,
  pontosAdmin,
}: Props) {
  const iconQr = useMemo(() => iconeQuadrado("#f97316"), []);
  const iconLocalidade = useMemo(() => iconeLosango("#000000"), []);
  const iconEmbarque = useMemo(() => iconeLosango("#2563eb"), []);
  const iconDescricao = useMemo(() => iconeTriangulo("#ef4444"), []);
  const iconChamadoEmbarque = useMemo(() => iconeCirculoLetra("#ec4899", "#9d174d", "E"), []);
  const iconChamadoDesembarque = useMemo(() => iconeCirculoLetra("#16a34a", "#14532d", "D"), []);

  const gruposQr = useMemo(
    () => agruparPorCoordenada(pontosAdmin?.qrcodes ?? []),
    [pontosAdmin],
  );
  const gruposLocalidades = useMemo(
    () => agruparPorCoordenada(pontosAdmin?.localidades ?? []),
    [pontosAdmin],
  );
  const gruposEmbarque = useMemo(
    () => agruparPorCoordenada(pontosAdmin?.pontosEmbarque ?? []),
    [pontosAdmin],
  );

  const [visiveis, setVisiveis] = useState<Record<string, boolean>>(
    () => visiveisIniciais ?? idsPadraoLigados(),
  );
  const [tamanho, setTamanho] = useState<TamanhoIcone>("M");

  // Restaura preferências após montar (browser only).
  useEffect(() => {
    try {
      if (persistirVisiveis) {
        const rawV = localStorage.getItem(LS_VISIVEIS);
        if (rawV) setVisiveis((prev) => ({ ...prev, ...JSON.parse(rawV) }));
      }
      const rawT = localStorage.getItem(LS_TAMANHO) as TamanhoIcone | null;
      if (rawT && rawT in FATOR_TAMANHO) setTamanho(rawT);
    } catch {
      /* ignora */
    }
  }, [persistirVisiveis]);

  useEffect(() => {
    if (!persistirVisiveis) return;
    try {
      localStorage.setItem(LS_VISIVEIS, JSON.stringify(visiveis));
    } catch {
      /* ignora */
    }
  }, [visiveis, persistirVisiveis]);
  useEffect(() => {
    try {
      localStorage.setItem(LS_TAMANHO, tamanho);
    } catch {
      /* ignora */
    }
  }, [tamanho]);

  const toggle = (id: string, v: boolean) => setVisiveis((prev) => ({ ...prev, [id]: v }));

  const fator = FATOR_TAMANHO[tamanho];

  // Índice: categoria -> subcamadaId (para saber se a subcamada dessa
  // categoria está ligada, considerando também o pai).
  const categoriaAtiva = useMemo(() => {
    const map: Record<string, { grupoId: string; subId: string }> = {};
    for (const g of CAMADAS) {
      if (g.sprite) {
        for (const cat of g.sprite.categorias) map[cat] = { grupoId: g.id, subId: g.id };
      }
      for (const s of g.subcamadas ?? []) {
        for (const cat of s.categorias) map[cat] = { grupoId: g.id, subId: s.id };
      }
    }
    return map;
  }, []);

  const spritesAtivos = useMemo(() => {
    return ANCORAS.filter((a) => {
      const info = categoriaAtiva[a.categoria];
      if (!info) return false;
      const grupoOn = visiveis[info.grupoId] ?? true;
      const subOn = visiveis[info.subId] ?? true;
      return grupoOn && subOn;
    });
  }, [visiveis, categoriaAtiva]);

  // Overlays SBPC (imagens que escalam com o zoom).
  const sbpc = CAMADAS.find((g) => g.id === "sbpc");
  const sbpcOn = visiveis["sbpc"] ?? true;

  return (
    <MapContainer
      center={CENTRO_MAPA}
      zoom={zoom}
      minZoom={15}
      maxZoom={20}
      scrollWheelZoom
      style={{ height: altura, width: "100%", background: "#f1f5f9" }}
    >
      {/* Base: sempre visível */}
      <ImageOverlay url={BASE_MAPA_URL} bounds={BOUNDS_MAPA} opacity={1} />

      {/* SBPC — overlays de imagem (Nome + Ícone) */}
      {sbpcOn
        ? (sbpc?.subcamadasImagem ?? []).map((s) =>
            (visiveis[s.id] ?? true) ? (
              <SbpcOverlayAmortecido key={s.id} url={s.url} />
            ) : null,
          )
        : null}


      {onMapClick ? <ClickCatcher onClick={onMapClick} /> : null}

      {/* Sprites de localizadores — tamanho absoluto em px */}
      {spritesAtivos.map((a) => {
        const url = SPRITE_URLS[a.categoria];
        if (!url) return null;
        const [lat, lng] = uvParaLatLng(a.u, a.v);
        const size = Math.round(a.sizePx * fator);
        return (
          <Marker
            key={`sp-${a.categoria}-${a.id}`}
            position={[lat, lng]}
            icon={iconeSprite(url, size)}
            interactive={false}
            keyboard={false}
          />
        );
      })}

      {/* Blocos sintéticos (sem sprite no atlas) — renderizados como badge */}
      {BLOCOS_SINTETICOS.map((b) => {
        const info = categoriaAtiva[b.categoria];
        const grupoOn = info ? (visiveis[info.grupoId] ?? true) : true;
        const subOn = info ? (visiveis[info.subId] ?? true) : true;
        if (!(grupoOn && subOn)) return null;
        const size = Math.round(b.sizePx * fator);
        return (
          <Marker
            key={`bloco-sint-${b.categoria}`}
            position={[b.lat, b.lng]}
            icon={iconeBadgeBloco(b.label, size)}
            interactive={false}
            keyboard={false}
          />
        );
      })}


      {/* Camadas administrativas: QR codes e localidades geolocalizadas */}
      {pontosAdmin && (visiveis[CAMADA_QRCODES] ?? false)
        ? gruposQr.map((g) => (
            <Marker key={`adm-qr-${g.key}`} position={[g.lat, g.lng]} icon={iconQr}>
              <Tooltip direction="top" offset={[0, -8]} sticky>
                {g.nomes.join(", ")}
              </Tooltip>
            </Marker>
          ))
        : null}
      {pontosAdmin && (visiveis[CAMADA_LOCALIDADES] ?? false)
        ? gruposLocalidades.map((g) => (
            <Marker
              key={`adm-loc-${g.key}`}
              position={[g.lat, g.lng]}
              icon={iconLocalidade}
            >
              <Tooltip direction="top" offset={[0, -8]} sticky>
                {g.nomes.join(", ")}
              </Tooltip>
            </Marker>
          ))
        : null}
      {pontosAdmin &&
      (visiveis[CAMADA_LOCALIDADES] ?? false) &&
      (visiveis[CAMADA_PONTOS_EMBARQUE] ?? true)
        ? gruposEmbarque.map((g) => (
            <Marker
              key={`adm-emb-${g.key}`}
              position={[g.lat, g.lng]}
              icon={iconEmbarque}
            >
              <Tooltip direction="top" offset={[0, -8]} sticky>
                {g.nomes.join(", ")}
              </Tooltip>
            </Marker>
          ))
        : null}

      {/* Marcadores dinâmicos de chamado */}
      {marcadores.map((m, i) => {
        const key = `${m.tipo}-${i}-${m.lat.toFixed(6)}-${m.lng.toFixed(6)}`;
        const rotulo = m.label ? (
          <Tooltip direction="top" offset={[0, -8]} sticky>
            {m.label}
          </Tooltip>
        ) : null;

        if (m.tipo === "gps") {
          return (
            <div key={key}>
              {m.accuracy ? (
                <Circle
                  center={[m.lat, m.lng]}
                  radius={m.accuracy}
                  pathOptions={{
                    color: "#3b82f6",
                    fillColor: "#3b82f6",
                    fillOpacity: 0.12,
                    weight: 1,
                  }}
                />
              ) : null}
              <CircleMarker
                center={[m.lat, m.lng]}
                radius={9}
                pathOptions={{
                  color: "#1d4ed8",
                  weight: 2,
                  fillColor: "#3b82f6",
                  fillOpacity: 0.95,
                }}
              >
                {rotulo}
              </CircleMarker>
            </div>
          );
        }
        if (m.tipo === "local") {
          return (
            <CircleMarker
              key={key}
              center={[m.lat, m.lng]}
              radius={9}
              pathOptions={{
                color: "#9d174d",
                weight: 2,
                fillColor: "#ec4899",
                fillOpacity: 0.95,
              }}
            >
              {rotulo}
            </CircleMarker>
          );
        }
        if (m.tipo === "embarque" || m.tipo === "desembarque") {
          const embarque = m.tipo === "embarque";
          return (
            <Marker
              key={key}
              position={[m.lat, m.lng]}
              icon={embarque ? iconChamadoEmbarque : iconChamadoDesembarque}
            >
              {rotulo}
            </Marker>
          );
        }
        if (m.tipo === "qr") {
          return (
            <Marker key={key} position={[m.lat, m.lng]} icon={iconQr}>
              {rotulo}
            </Marker>
          );
        }
        return (
          <Marker key={key} position={[m.lat, m.lng]} icon={iconDescricao}>
            {rotulo}
          </Marker>
        );
      })}

      <FitTo marcadores={marcadores} />
      <BotaoCentralizar marcadores={marcadores} />

      <PainelCamadas
        visiveis={visiveis}
        onToggle={toggle}
        tamanho={tamanho}
        onTamanho={setTamanho}
        extras={
          pontosAdmin
            ? [
                { id: CAMADA_QRCODES, nome: "QR codes" },
                {
                  id: CAMADA_LOCALIDADES,
                  nome: "Localidades",
                  filhos: [
                    { id: CAMADA_PONTOS_EMBARQUE, nome: "Pontos de embarque" },
                  ],
                },
              ]
            : []
        }
      />

    </MapContainer>
  );
}
