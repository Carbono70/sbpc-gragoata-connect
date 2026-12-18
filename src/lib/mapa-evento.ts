// Constantes e tipos do mapa georreferenciado do campus Gragoatá (SBPC 2026).
// Módulo puro — safe para SSR (não importa nada de browser/Leaflet).

export type OrigemPosicao = "gps" | "manual" | "qr" | "local" | "descricao";

export type PosicaoUsuario = {
  lat: number;
  lng: number;
  accuracy?: number; // metros, quando origem === 'gps'
  origem: OrigemPosicao;
};

// Marcador exibido no mapa por MapaLeaflet / MapaChamado.
export type MarcadorMapa =
  | { tipo: "gps"; lat: number; lng: number; accuracy?: number | null; label?: string }
  | { tipo: "local"; lat: number; lng: number; label?: string }
  | { tipo: "qr"; lat: number; lng: number; label?: string }
  | { tipo: "descricao"; lat: number; lng: number; label?: string }
  | { tipo: "embarque"; lat: number; lng: number; label?: string }
  | { tipo: "desembarque"; lat: number; lng: number; label?: string };

// Cantos do PNG oficial em coordenadas geográficas (lat, lng).
export const CANTOS_MAPA = {
  nw: [-22.895137895, -43.136140958887] as [number, number], // superior esquerdo
  ne: [-22.895030524662, -43.127572686071] as [number, number], // superior direito
  sw: [-22.901794723734, -43.1361541804] as [number, number], // inferior esquerdo
  se: [-22.901687353396, -43.127585907584] as [number, number], // inferior direito
};

export const CENTRO_MAPA: [number, number] = [-22.898412624198, -43.131863433236];

// Bounds axis-aligned para L.imageOverlay. O PNG está quase alinhado (diferença
// entre cantos < 0.0002°); qualquer skew fica imperceptível no zoom do evento.
export const BOUNDS_MAPA: [[number, number], [number, number]] = [
  CANTOS_MAPA.sw,
  CANTOS_MAPA.ne,
];
