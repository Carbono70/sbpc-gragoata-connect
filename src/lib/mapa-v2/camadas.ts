// Catálogo hierárquico das camadas do mapa v2 e utilitários de posicionamento.
import { BOUNDS_MAPA } from "@/lib/mapa-evento";
import ancorasData from "./ancoras.json";

export type Ancora = {
  layer: number;
  categoria: string;
  id: string;
  u: number;
  v: number;
  sizePx: number;
};

export const ANCORAS: Ancora[] = ancorasData as Ancora[];

// Converte (u, v) normalizados no canvas para (lat, lng) usando BOUNDS_MAPA (SW, NE).
// u cresce para leste, v cresce para sul (top->bottom).
export function uvParaLatLng(u: number, v: number): [number, number] {
  const [sw, ne] = BOUNDS_MAPA;
  const [latSW, lngSW] = sw;
  const [latNE, lngNE] = ne;
  const lat = latNE + (latSW - latNE) * v; // topo = latNE (norte)
  const lng = lngSW + (lngNE - lngSW) * u;
  return [lat, lng];
}

// Subcamadas de sprites (agrupam categorias do CSV de âncoras).
export type SubCamadaSprite = {
  id: string;
  nome: string;
  categorias: string[]; // ids em SPRITE_URLS / ancoras.json
};

// Uma "camada" pode ter subcamadas (checkboxes filhos) ou ser folha.
export type CamadaGrupo = {
  id: string;
  nome: string;
  // Se for grupo com subcamadas de sprites:
  subcamadas?: SubCamadaSprite[];
  // Se for folha simples (sprites diretos):
  sprite?: SubCamadaSprite;
  // Se for grupo com subcamadas de imageOverlay (SBPC):
  subcamadasImagem?: { id: string; nome: string; url: string }[];
};

import sbpcNomes from "@/assets/mapa-v2/sbpc-nomes.png.asset.json";
import sbpcIcones from "@/assets/mapa-v2/sbpc-icones.png.asset.json";
import baseMapa from "@/assets/mapa-v2/base.png.asset.json";

export const BASE_MAPA_URL = baseMapa.url;

export const CAMADAS: CamadaGrupo[] = [
  {
    id: "sbpc",
    nome: "SBPC",
    subcamadasImagem: [
      { id: "sbpc_nome", nome: "Nome", url: sbpcNomes.url },
      { id: "sbpc_icone", nome: "Ícone", url: sbpcIcones.url },
    ],
  },
  {
    id: "saude",
    nome: "Saúde e cuidados",
    subcamadas: [
      { id: "posto_saude", nome: "Posto de saúde", categorias: ["posto_saude"] },
      { id: "ambulancia", nome: "Ambulância", categorias: ["ambulancia"] },
      { id: "promocao_saude", nome: "Promoção à saúde", categorias: ["promocao_saude"] },
      { id: "acessibilidade", nome: "Acessibilidade", categorias: ["acessibilidade"] },
      { id: "neurodivergentes", nome: "Autorregulação neurodivergente", categorias: ["neurodivergentes"] },
    ],
  },
  {
    id: "blocos",
    nome: "Blocos",
    sprite: {
      id: "blocos",
      nome: "Blocos",
      categorias: [
        "bloco_a","bloco_b","bloco_c","bloco_d","bloco_e",
        "bloco_f","bloco_g","bloco_h","bloco_m","bloco_n","bloco_o","bloco_p",
      ],
    },
  },
  { id: "banheiros", nome: "Banheiros", sprite: { id: "banheiros", nome: "Banheiros", categorias: ["banheiros"] } },
  { id: "hidratacao", nome: "Pontos de hidratação", sprite: { id: "hidratacao", nome: "Pontos de hidratação", categorias: ["ponto_hidratacao"] } },
  {
    id: "alimentacao",
    nome: "Alimentação",
    subcamadas: [
      { id: "area_alimentacao", nome: "Área de alimentação", categorias: ["area_alimentacao"] },
      { id: "point_cafe", nome: "Point do café", categorias: ["point_cafe"] },
    ],
  },
  { id: "descanso", nome: "Descanso (redários)", sprite: { id: "descanso", nome: "Redários", categorias: ["redarios"] } },
  { id: "sala_imprensa", nome: "Sala de imprensa", sprite: { id: "sala_imprensa", nome: "Sala de imprensa", categorias: ["sala_imprensa"] } },
  { id: "bicicletario", nome: "Bicicletário", sprite: { id: "bicicletario", nome: "Bicicletário", categorias: ["bicicletario"] } },
  { id: "info_encontro", nome: "Informação e pontos de encontro", sprite: { id: "info_encontro", nome: "Informação e pontos de encontro", categorias: ["informacao_perdidos"] } },
  { id: "reciclagem", nome: "Reciclagem", sprite: { id: "reciclagem", nome: "Reciclagem", categorias: ["reciclagem"] } },
];

// IDs default (todos ligados) para inicializar o estado do painel.
export function idsPadraoLigados(): Record<string, boolean> {
  const on: Record<string, boolean> = {};
  for (const g of CAMADAS) {
    on[g.id] = true;
    for (const s of g.subcamadas ?? []) on[s.id] = true;
    for (const s of g.subcamadasImagem ?? []) on[s.id] = true;
  }
  return on;
}

// Somente o grupo "Blocos" (e sua subcamada) ligados; usado nas telas de
// solicitação para reduzir poluição visual no mapa do chamado.
export function idsSomenteBlocos(): Record<string, boolean> {
  const on: Record<string, boolean> = {};
  for (const g of CAMADAS) {
    const ligar = g.id === "blocos";
    on[g.id] = ligar;
    for (const s of g.subcamadas ?? []) on[s.id] = ligar;
    for (const s of g.subcamadasImagem ?? []) on[s.id] = ligar;
  }
  return on;
}

export type TamanhoIcone = "P" | "M" | "G";
export const FATOR_TAMANHO: Record<TamanhoIcone, number> = { P: 0.75, M: 1, G: 1.4 };

// Blocos sem sprite bitmap no atlas — renderizados via divIcon a partir de
// coordenadas geográficas (não u/v). Mantém a subcamada "blocos" completa.
export type BlocoSintetico = {
  categoria: string; // deve constar em CAMADAS > blocos > categorias
  label: string;
  lat: number;
  lng: number;
  sizePx: number;
};

export const BLOCOS_SINTETICOS: BlocoSintetico[] = [
  { categoria: "bloco_n", label: "N", lat: -22.9001197117723, lng: -43.1348308048344, sizePx: 30 },
];
