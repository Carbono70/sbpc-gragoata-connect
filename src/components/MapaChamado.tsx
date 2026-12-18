// Mapa georreferenciado exibido dentro de um chamado. Escolhe o marcador
// (círculo azul / verde / quadrado laranja / triângulo vermelho) a partir do
// tipo de origem da solicitação e opcionalmente permite ao operador da central
// marcar uma posição estimada quando a origem é textual.
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useMemo, useState } from "react";
import { MapPin, Crosshair, X } from "lucide-react";
import { getLocalById, useLocais } from "@/lib/locais";
import { idsSomenteBlocos } from "@/lib/mapa-v2/camadas";
import type { MarcadorMapa } from "@/lib/mapa-evento";
import type { Solicitacao } from "@/lib/solicitacoes";

const MapaLeaflet = lazy(() => import("./MapaLeaflet"));

type Props = {
  solicitacao: Solicitacao;
  /** Se true, mostra botão "Marcar localização estimada" (só quando origem === 'descricao'). */
  podeMarcar?: boolean;
  onMarcar?: (lat: number, lng: number) => Promise<void> | void;
  altura?: string;
  /** Marcadores adicionais (ex.: ponto de embarque/desembarque do transporte). */
  marcadoresExtras?: MarcadorMapa[];
  /** Oculta o marcador de origem (usado na visão do solicitante de transporte). */
  ocultarOrigem?: boolean;
  /** Exibe o chip técnico com o tipo de origem (só faz sentido para a equipe). */
  mostrarChipOrigem?: boolean;
  /** Legenda alternativa. */
  legenda?: React.ReactNode;
};


function inferirOrigem(s: Solicitacao): "gps" | "local" | "qr" | "descricao" | null {
  if (s.origemTipo === "gps" || s.origemTipo === "local" || s.origemTipo === "qr" || s.origemTipo === "descricao") {
    return s.origemTipo;
  }
  // Fallback para registros antigos sem origem_tipo.
  if (s.origemLat != null && s.origemLng != null && !s.origemLocalId) return "gps";
  if (s.origemLocalId) return "local";
  if ((s.origemDescricao ?? "").trim()) return "descricao";
  return null;
}

function Skeleton({ altura }: { altura: string }) {
  return (
    <div
      className="flex items-center justify-center rounded-xl border border-border bg-secondary/40 text-xs text-muted-foreground"
      style={{ height: altura }}
    >
      Carregando mapa…
    </div>
  );
}

export function MapaChamado({
  solicitacao,
  podeMarcar = false,
  onMarcar,
  altura = "260px",
  marcadoresExtras,
  ocultarOrigem = false,
  mostrarChipOrigem = true,
  legenda,
}: Props) {

  const locais = useLocais();
  const [modoMarcar, setModoMarcar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const origemTipo = inferirOrigem(solicitacao);

  const marcador = useMemo<MarcadorMapa | null>(() => {
    if (!origemTipo) return null;

    // Descrição: se central marcou coordenadas, mostra triângulo.
    if (origemTipo === "descricao") {
      if (solicitacao.origemMarcadaLat != null && solicitacao.origemMarcadaLng != null) {
        return {
          tipo: "descricao",
          lat: solicitacao.origemMarcadaLat,
          lng: solicitacao.origemMarcadaLng,
          label: solicitacao.origemDescricao ?? undefined,
        };
      }
      return null;
    }

    if (origemTipo === "gps") {
      if (solicitacao.origemLat == null || solicitacao.origemLng == null) return null;
      return {
        tipo: "gps",
        lat: solicitacao.origemLat,
        lng: solicitacao.origemLng,
      };
    }

    // local ou qr: procurar coords no próprio registro ou na tabela de locais.
    let lat = solicitacao.origemLat ?? null;
    let lng = solicitacao.origemLng ?? null;
    if ((lat == null || lng == null) && solicitacao.origemLocalId) {
      const local = getLocalById(solicitacao.origemLocalId);
      if (local?.latitude != null && local?.longitude != null) {
        lat = local.latitude;
        lng = local.longitude;
      }
    }
    if (lat == null || lng == null) return null;
    return {
      tipo: origemTipo === "qr" ? "qr" : "local",
      lat,
      lng,
      label: solicitacao.origemDescricao ?? undefined,
    };
  }, [solicitacao, origemTipo, locais]);

  const marcadores = [
    ...(marcador && !ocultarOrigem ? [marcador] : []),
    ...(marcadoresExtras ?? []),
  ];
  const podeMarcarAqui = podeMarcar && origemTipo === "descricao";
  const semMarcador = marcadores.length === 0;


  const handleClick = async (lat: number, lng: number) => {
    if (!modoMarcar || !onMarcar) return;
    setSalvando(true);
    setErro(null);
    try {
      await onMarcar(lat, lng);
      setModoMarcar(false);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <MapPin size={14} aria-hidden="true" className="text-muted-foreground" />
        <span className="font-medium text-foreground">Mapa do chamado</span>
        {mostrarChipOrigem ? (
          <span className="rounded-full border border-border bg-secondary/50 px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
            {origemTipo ?? "sem origem"}
          </span>
        ) : null}
        {podeMarcarAqui ? (
          modoMarcar ? (
            <button
              type="button"
              onClick={() => setModoMarcar(false)}
              className="ml-auto inline-flex min-h-7 items-center gap-1 rounded-md border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium hover:bg-secondary/70"
            >
              <X size={12} aria-hidden="true" /> Cancelar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setModoMarcar(true)}
              disabled={salvando}
              className="ml-auto inline-flex min-h-7 items-center gap-1 rounded-md border border-destructive/50 bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-foreground hover:bg-destructive/20 disabled:opacity-50"
            >
              <Crosshair size={12} aria-hidden="true" />
              {solicitacao.origemMarcadaLat != null ? "Ajustar marcação" : "Marcar localização estimada"}
            </button>
          )
        ) : null}
      </div>

      {origemTipo === "descricao" && semMarcador ? (
        <p className="rounded-lg border border-warning/40 bg-warning/10 p-2 text-[11px] text-foreground">
          Requerente descreveu a localização em texto. Recomenda-se ligar para o telefone informado
          {podeMarcarAqui ? " e/ou marcar a posição estimada no mapa." : "."}
        </p>
      ) : null}

      {modoMarcar ? (
        <p className="rounded-lg border border-primary/40 bg-primary/10 p-2 text-[11px] text-foreground">
          Clique no mapa para marcar a posição estimada do requerente.
        </p>
      ) : null}

      {erro ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-2 text-[11px] text-destructive">
          {erro}
        </p>
      ) : null}

      <div
        className="overflow-hidden rounded-xl border border-border"
        style={{ height: altura }}
      >
        <ClientOnly fallback={<Skeleton altura={altura} />}>
          <Suspense fallback={<Skeleton altura={altura} />}>
            <MapaLeaflet
              marcadores={marcadores}
              onMapClick={modoMarcar ? handleClick : undefined}
              altura="100%"
              visiveisIniciais={idsSomenteBlocos()}
              persistirVisiveis={false}
            />
          </Suspense>
        </ClientOnly>
      </div>

      {legenda ?? (
        <p className="text-xs text-muted-foreground">
          Legenda: <span className="text-blue-600 text-2xl leading-none align-middle">●</span> GPS ·{" "}
          <span className="text-2xl leading-none align-middle" style={{ color: "#ec4899" }}>●</span> Local (lista) ·{" "}
          <span className="text-orange-500 text-lg leading-none align-middle">■</span> QR code ·{" "}
          <span className="text-red-600 text-lg leading-none align-middle">▲</span> Marcado pela central
        </p>
      )}

    </div>
  );
}
