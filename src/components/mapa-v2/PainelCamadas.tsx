// Painel dobrável (canto superior direito do mapa) com controles de
// visibilidade das camadas/subcamadas e do tamanho dos ícones.
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { ChevronDown, ChevronUp, Layers } from "lucide-react";
import { CAMADAS, FATOR_TAMANHO, type TamanhoIcone } from "@/lib/mapa-v2/camadas";

type Props = {
  visiveis: Record<string, boolean>;
  onToggle: (id: string, valor: boolean) => void;
  tamanho: TamanhoIcone;
  onTamanho: (t: TamanhoIcone) => void;
  /** Camadas adicionais (ex.: modo admin) exibidas ao final da lista. */
  extras?: { id: string; nome: string; filhos?: { id: string; nome: string }[] }[];
};

export function PainelCamadas({ visiveis, onToggle, tamanho, onTamanho, extras = [] }: Props) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    L.DomEvent.disableClickPropagation(ref.current);
    L.DomEvent.disableScrollPropagation(ref.current);
  }, []);
  return (
    <div
      className="leaflet-top leaflet-right"
      style={{ pointerEvents: "auto" }}
    >
      <div
        ref={ref}
        className="leaflet-control"
        style={{ margin: 10, maxWidth: 260 }}
      >

        <div className="rounded-lg border border-border bg-background/95 shadow-md backdrop-blur">
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-sm font-semibold"
          >
            <span className="inline-flex items-center gap-2">
              <Layers size={16} aria-hidden="true" /> Camadas
            </span>
            {aberto ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {aberto ? (
            <div className="grid gap-2 border-t border-border p-3 text-sm">
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground">Ícones:</span>
                {(Object.keys(FATOR_TAMANHO) as TamanhoIcone[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onTamanho(t)}
                    className={`min-h-7 rounded-md border px-2 text-xs font-semibold ${
                      tamanho === t
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-secondary hover:bg-secondary/80"
                    }`}
                    aria-pressed={tamanho === t}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="grid max-h-[55vh] gap-1 overflow-auto pr-1">
                <label className="flex items-center gap-2 opacity-60">
                  <input type="checkbox" checked disabled />
                  <span>Mapa (base)</span>
                </label>
                {CAMADAS.map((g) => {
                  const subs = g.subcamadas ?? [];
                  const subsImg = g.subcamadasImagem ?? [];
                  const hasChildren = subs.length + subsImg.length > 0;
                  return (
                    <div key={g.id} className="grid gap-1">
                      <label className="flex items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          checked={visiveis[g.id] ?? true}
                          onChange={(e) => onToggle(g.id, e.target.checked)}
                        />
                        <span>{g.nome}</span>
                      </label>
                      {hasChildren && (visiveis[g.id] ?? true) ? (
                        <div className="ml-5 grid gap-1 text-xs">
                          {subs.map((s) => (
                            <label key={s.id} className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={visiveis[s.id] ?? true}
                                onChange={(e) => onToggle(s.id, e.target.checked)}
                              />
                              <span>{s.nome}</span>
                            </label>
                          ))}
                          {subsImg.map((s) => (
                            <label key={s.id} className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={visiveis[s.id] ?? true}
                                onChange={(e) => onToggle(s.id, e.target.checked)}
                              />
                              <span>{s.nome}</span>
                            </label>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {extras.length > 0 ? (
                  <div className="mt-1 grid gap-1 border-t border-border pt-2">
                    {extras.map((e) => (
                      <div key={e.id} className="grid gap-1">
                        <label className="flex items-center gap-2 font-medium">
                          <input
                            type="checkbox"
                            checked={visiveis[e.id] ?? false}
                            onChange={(ev) => onToggle(e.id, ev.target.checked)}
                          />
                          <span>{e.nome}</span>
                        </label>
                        {(e.filhos ?? []).length > 0 && (visiveis[e.id] ?? false) ? (
                          <div className="ml-5 grid gap-1 text-xs">
                            {(e.filhos ?? []).map((f) => (
                              <label key={f.id} className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={visiveis[f.id] ?? true}
                                  onChange={(ev) => onToggle(f.id, ev.target.checked)}
                                />
                                <span>{f.nome}</span>
                              </label>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
