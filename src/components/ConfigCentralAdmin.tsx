import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save, Timer } from "lucide-react";
import {
  getConfiguracaoCentral,
  salvarConfiguracaoCentral,
} from "@/lib/central.functions";

type CentralId = "acessibilidade" | "emergencia";

const CENTRAIS: { id: CentralId; titulo: string; descricao: string }[] = [
  {
    id: "acessibilidade",
    titulo: "Central de Acessibilidade",
    descricao:
      "Aplica-se a pedidos de apoio à acessibilidade e transporte adaptado.",
  },
  {
    id: "emergencia",
    titulo: "Central de Emergências",
    descricao:
      "Aplica-se a emergências médicas e chamados de criança perdida.",
  },
];

export function ConfigCentralAdmin() {
  return (
    <section aria-labelledby="config-central-h" className="grid gap-4">
      <header>
        <h2 id="config-central-h" className="text-lg font-semibold">
          Tempos de alerta das centrais
        </h2>
        <p className="text-sm text-muted-foreground">
          Defina, em minutos, quando um chamado designado ainda não iniciado ou
          um chamado em atendimento sem conclusão passa a ser destacado em
          vermelho na fila da central.
        </p>
      </header>
      <div className="grid gap-4 lg:grid-cols-2">
        {CENTRAIS.map((c) => (
          <ConfigCentralCard key={c.id} central={c.id} titulo={c.titulo} descricao={c.descricao} />
        ))}
      </div>
    </section>
  );
}

function ConfigCentralCard({
  central,
  titulo,
  descricao,
}: {
  central: CentralId;
  titulo: string;
  descricao: string;
}) {
  const fnGet = useServerFn(getConfiguracaoCentral);
  const fnSave = useServerFn(salvarConfiguracaoCentral);
  const [designMin, setDesignMin] = useState<number>(5);
  const [atendMin, setAtendMin] = useState<number>(30);
  const [triagemMin, setTriagemMin] = useState<number>(3);
  const [linkMin, setLinkMin] = useState<number>(60);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    fnGet({ data: { central } })
      .then((r: any) => {
        if (!vivo) return;
        setDesignMin(r.alerta_designado_min ?? 5);
        setAtendMin(r.alerta_atendimento_min ?? 30);
        setTriagemMin(r.alerta_triagem_min ?? 3);
        setLinkMin(r.link_publico_min ?? 60);
      })
      .catch((e) => console.error("[admin] get config central:", e))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, [central, fnGet]);

  const salvar = async () => {
    setSalvando(true);
    setMsg(null);
    try {
      await fnSave({
        data: {
          central,
          alerta_designado_min: Math.max(1, Math.round(designMin)),
          alerta_atendimento_min: Math.max(1, Math.round(atendMin)),
          alerta_triagem_min: Math.max(1, Math.round(triagemMin)),
          ...(central === "emergencia"
            ? { link_publico_min: Math.min(1440, Math.max(5, Math.round(linkMin))) }
            : {}),
        },
      });
      setMsg("Salvo.");
    } catch (e: any) {
      setMsg(`Erro: ${String(e?.message ?? e)}`);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <header className="mb-3 flex items-center gap-2">
        <Timer size={16} className="text-primary" aria-hidden="true" />
        <h3 className="font-display text-base font-semibold">{titulo}</h3>
      </header>
      <p className="mb-3 text-xs text-muted-foreground">{descricao}</p>

      {carregando ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          Carregando…
        </p>
      ) : (
        <div className="grid gap-3">
          <label className="grid gap-1 text-sm">
            <span className="font-medium">
              Alerta para chamado em triagem sem designação (minutos)
            </span>
            <input
              type="number"
              min={1}
              max={1440}
              value={triagemMin}
              onChange={(e) => setTriagemMin(Number(e.target.value) || 1)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">
              Alerta para chamado designado sem início (minutos)
            </span>
            <input
              type="number"
              min={1}
              max={1440}
              value={designMin}
              onChange={(e) => setDesignMin(Number(e.target.value) || 1)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">
              Alerta para chamado em atendimento sem conclusão (minutos)
            </span>
            <input
              type="number"
              min={1}
              max={1440}
              value={atendMin}
              onChange={(e) => setAtendMin(Number(e.target.value) || 1)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
          {central === "emergencia" ? (
            <label className="grid gap-1 text-sm">
              <span className="font-medium">
                Validade do link público de emergência (minutos)
              </span>
              <input
                type="number"
                min={5}
                max={1440}
                value={linkMin}
                onChange={(e) => setLinkMin(Number(e.target.value) || 60)}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <span className="text-xs text-muted-foreground">
                Tempo de validade do link "Copiar/WhatsApp" que a Central de
                Emergências compartilha com pessoas não cadastradas. Padrão: 60.
              </span>
            </label>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={salvar}
              disabled={salvando}
              className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {salvando ? (
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <Save size={14} aria-hidden="true" />
              )}
              Salvar
            </button>
            {msg ? (
              <span className="text-xs text-muted-foreground">{msg}</span>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
