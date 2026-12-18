// Editor visual de geometria sobre a imagem oficial do mapa SBPC.
// Suporta dois modos: "ponto" (uma coordenada única) e "poligono"
// (lista de vértices que forma a projeção no solo). Coordenadas são
// armazenadas em porcentagens (0–100) da imagem, independente do tamanho
// renderizado.
import { useCallback, useRef, useState, type PointerEvent } from "react";
import { Circle, Hexagon, Trash2, Undo2 } from "lucide-react";
import mapaAsset from "@/assets/sbpc-mapa-oficial.jpg.asset.json";
import type { PontoGeometria } from "@/lib/locais";

const mapaUrl = mapaAsset.url;

type Modo = "ponto" | "poligono";

type Props = {
  geometria: PontoGeometria[];
  onChange: (geometria: PontoGeometria[]) => void;
};

function normalizarModo(geometria: PontoGeometria[]): Modo {
  return geometria.length >= 2 ? "poligono" : "ponto";
}

export function MapaEditorGeometria({ geometria, onChange }: Props) {
  const [modo, setModo] = useState<Modo>(() => normalizarModo(geometria));
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [arrastando, setArrastando] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const posDoEvento = useCallback((e: { clientX: number; clientY: number }) => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    return {
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
    };
  }, []);

  const handleClick = (e: PointerEvent<HTMLDivElement>) => {
    if (arrastando !== null) return;
    const p = posDoEvento(e);
    if (!p) return;
    if (modo === "ponto") {
      onChange([p]);
      setSelecionado(0);
    } else {
      onChange([...geometria, p]);
      setSelecionado(geometria.length);
    }
  };

  const iniciarArrasto = (e: PointerEvent<SVGCircleElement>, i: number) => {
    e.stopPropagation();
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setArrastando(i);
    setSelecionado(i);
  };

  const moverArrasto = (e: PointerEvent<SVGSVGElement>) => {
    if (arrastando === null) return;
    const p = posDoEvento(e);
    if (!p) return;
    const nova = geometria.slice();
    nova[arrastando] = p;
    onChange(nova);
  };

  const encerrarArrasto = (e: PointerEvent<SVGCircleElement>) => {
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    // pequeno delay para o click não recair no container e adicionar um vértice.
    window.setTimeout(() => setArrastando(null), 30);
  };

  const removerVertice = (i: number) => {
    const nova = geometria.filter((_, idx) => idx !== i);
    onChange(nova);
    setSelecionado(null);
  };

  const limpar = () => {
    onChange([]);
    setSelecionado(null);
  };

  const desfazer = () => {
    if (geometria.length === 0) return;
    onChange(geometria.slice(0, -1));
    setSelecionado(null);
  };

  const trocarModo = (novoModo: Modo) => {
    setModo(novoModo);
    if (novoModo === "ponto" && geometria.length > 1) {
      onChange([geometria[0]]);
    }
    setSelecionado(null);
  };

  const pontosStr = geometria.map((p) => `${p.x},${p.y}`).join(" ");
  const ehPoligonoFechavel = modo === "poligono" && geometria.length >= 3;

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-lg border border-border bg-card text-xs">
          <button
            type="button"
            onClick={() => trocarModo("ponto")}
            className={`inline-flex min-h-9 items-center gap-1 px-3 py-1.5 font-medium ${modo === "ponto" ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}
            aria-pressed={modo === "ponto"}
          >
            <Circle size={14} strokeWidth={2.25} aria-hidden="true" /> Ponto
          </button>
          <button
            type="button"
            onClick={() => trocarModo("poligono")}
            className={`inline-flex min-h-9 items-center gap-1 border-l border-border px-3 py-1.5 font-medium ${modo === "poligono" ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}
            aria-pressed={modo === "poligono"}
          >
            <Hexagon size={14} strokeWidth={2.25} aria-hidden="true" /> Polígono
          </button>
        </div>
        <button
          type="button"
          onClick={desfazer}
          disabled={geometria.length === 0}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary disabled:opacity-40"
        >
          <Undo2 size={14} strokeWidth={2.25} aria-hidden="true" /> Desfazer
        </button>
        <button
          type="button"
          onClick={limpar}
          disabled={geometria.length === 0}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-1.5 text-xs font-medium hover:bg-destructive/10 disabled:opacity-40"
        >
          <Trash2 size={14} strokeWidth={2.25} aria-hidden="true" /> Limpar
        </button>
        {selecionado !== null && geometria[selecionado] ? (
          <button
            type="button"
            onClick={() => removerVertice(selecionado)}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
          >
            Remover vértice {selecionado + 1}
          </button>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">
        {modo === "ponto"
          ? "Clique no mapa para definir um único ponto. Arraste o marcador para reposicionar."
          : "Clique para adicionar vértices. Arraste os pontos para ajustar. Para um polígono válido, use ao menos 3 vértices."}
        {ehPoligonoFechavel ? " O polígono é fechado automaticamente entre o último e o primeiro vértice." : null}
      </p>

      <div
        ref={containerRef}
        onPointerDown={handleClick}
        className="relative w-full overflow-hidden rounded-xl border border-border bg-secondary/40 select-none"
        style={{ aspectRatio: "4 / 3", touchAction: "none" }}
        role="application"
        aria-label="Editor de geometria do local no mapa oficial"
      >
        <img
          src={mapaUrl}
          alt="Mapa oficial do Campus Gragoatá — SBPC 2026"
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          draggable={false}
        />
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          onPointerMove={moverArrasto}
        >
          {modo === "poligono" && geometria.length >= 3 ? (
            <polygon
              points={pontosStr}
              fill="rgba(30, 122, 60, 0.25)"
              stroke="#1e7a3c"
              strokeWidth={0.4}
            />
          ) : null}
          {modo === "poligono" && geometria.length === 2 ? (
            <line
              x1={geometria[0].x}
              y1={geometria[0].y}
              x2={geometria[1].x}
              y2={geometria[1].y}
              stroke="#1e7a3c"
              strokeWidth={0.4}
              strokeDasharray="1 1"
            />
          ) : null}
          {geometria.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={selecionado === i ? 1.6 : 1.2}
              fill={selecionado === i ? "#dc2626" : "#1e7a3c"}
              stroke="white"
              strokeWidth={0.3}
              onPointerDown={(e) => iniciarArrasto(e, i)}
              onPointerUp={encerrarArrasto}
              style={{ cursor: "grab" }}
            />
          ))}
        </svg>
      </div>

      {geometria.length > 0 ? (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">
            {geometria.length === 1
              ? `1 ponto: x=${geometria[0].x.toFixed(1)}% y=${geometria[0].y.toFixed(1)}%`
              : `${geometria.length} vértices`}
          </summary>
          <pre className="mt-1 overflow-x-auto rounded-md border border-border bg-secondary/40 p-2">
            {JSON.stringify(geometria, null, 2)}
          </pre>
        </details>
      ) : (
        <p className="text-xs text-muted-foreground">Sem coordenadas cadastradas.</p>
      )}
    </div>
  );
}
