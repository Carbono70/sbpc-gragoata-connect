// CRUD dos locais do evento + tipos.
// Consome as server functions em @/lib/locais-evento.functions.ts e a
// store dinâmica em @/lib/locais.ts.
import { useMemo, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Accessibility,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  useLocais,
  useCategorias,
  iconeParaCategoria,
  recarregarLocais,
  getPontosDeEmbarque,
  type Local,
  type PontoGeometria,
} from "@/lib/locais";
import {
  criarLocalEvento,
  atualizarLocalEvento,
  removerLocalEvento,
  criarTipoLocal,
  atualizarTipoLocal,
  removerTipoLocal,
} from "@/lib/locais-evento.functions";
import { MapaSeletorCoordenada } from "./MapaSeletorCoordenada";
import { parseLatLng } from "@/lib/coord-parse";

type TipoRow = {
  id: string;
  slug: string;
  label: string;
  icone: string | null;
  cor: string | null;
};

async function listarTipos(): Promise<TipoRow[]> {
  const { data, error } = await supabase
    .from("tipos_local")
    .select("id, slug, label, icone, cor")
    .order("label");
  if (error) throw error;
  return (data ?? []) as TipoRow[];
}

// ============= LOCAIS =============

export function LocaisEventoAdmin() {
  const locais = useLocais();
  const [busca, setBusca] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<string>("");
  const [filtroEmbarque, setFiltroEmbarque] = useState<string>("");
  const [editando, setEditando] = useState<Local | null>(null);
  const [novo, setNovo] = useState(false);
  const [tiposDisponiveis, setTiposDisponiveis] = useState<TipoRow[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const removerFn = useServerFn(removerLocalEvento);
  const atualizarFn = useServerFn(atualizarLocalEvento);

  // Carrega tipos na primeira renderização.
  useMemo(() => {
    listarTipos()
      .then(setTiposDisponiveis)
      .catch((e) => setErro((e as Error).message));
  }, []);

  const pontosEmbarque = useMemo(() => getPontosDeEmbarque(), [locais]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return locais.filter((l) => {
      if (filtroTipo && !l.tipos.includes(filtroTipo)) return false;
      if (filtroEmbarque && l.pontoEmbarqueId !== filtroEmbarque) return false;
      if (q) {
        const hay =
          `${l.nome} ${l.sigla ?? ""} ${l.localizacaoTexto ?? ""} ${l.descricao ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [locais, busca, filtroTipo, filtroEmbarque]);

  const recarregarTipos = async () => {
    const t = await listarTipos();
    setTiposDisponiveis(t);
    return t;
  };

  return (
    <section aria-labelledby="loc-evt-h" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="loc-evt-h" className="text-lg font-semibold text-foreground">
          Locais do evento ({locais.length})
        </h2>
        <button
          type="button"
          onClick={() => {
            setNovo(true);
            setEditando(null);
          }}
          className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus size={16} strokeWidth={2.25} aria-hidden="true" /> Novo local
        </button>
      </div>

      {erro ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      ) : null}

      <div className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-[1fr_200px_200px]">
        <label className="grid gap-1 text-xs">
          <span className="font-medium text-foreground">Buscar</span>
          <div className="flex items-center gap-2 rounded-lg border border-input bg-card px-3">
            <Search size={16} strokeWidth={2.25} aria-hidden="true" className="text-muted-foreground" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Nome, sigla, localização…"
              className="min-h-10 flex-1 bg-transparent py-2 text-sm outline-none"
            />
          </div>
        </label>
        <label className="grid gap-1 text-xs">
          <span className="font-medium text-foreground">Filtrar por tipo</span>
          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
          >
            <option value="">Todos</option>
            {tiposDisponiveis.map((t) => (
              <option key={t.id} value={t.slug}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs">
          <span className="font-medium text-foreground">Ponto de embarque</span>
          <select
            value={filtroEmbarque}
            onChange={(e) => setFiltroEmbarque(e.target.value)}
            className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
          >
            <option value="">Todos</option>
            {pontosEmbarque.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
      </div>

      {novo && (
        <FormLocalEvento
          local={null}
          tiposDisponiveis={tiposDisponiveis}
          pontosEmbarque={pontosEmbarque}
          onTiposMudaram={recarregarTipos}
          onFechar={() => setNovo(false)}
          onSalvo={() => {
            setNovo(false);
            void recarregarLocais();
          }}
        />
      )}


      <ul className="grid gap-2" role="list">
        {filtrados.map((l) => {
          const embarque = l.pontoEmbarqueId
            ? locais.find((p) => p.id === l.pontoEmbarqueId)
            : null;
          const temLatLng = l.latitude != null && l.longitude != null;
          const geomLabel =
            l.geometria.length > 1
              ? `polígono, ${l.geometria.length} vértices`
              : l.geometria.length === 1
              ? `ponto (${l.geometria[0].x.toFixed(1)}%, ${l.geometria[0].y.toFixed(1)}%)`
              : temLatLng
              ? `lat/lng ${l.latitude!.toFixed(5)}, ${l.longitude!.toFixed(5)}`
              : "sem coordenadas";

          return (
            <li
              key={l.id}
              className={`rounded-xl border bg-card p-3 ${l.ativo ? "border-border" : "border-dashed border-muted-foreground/40 opacity-70"}`}
            >
              <div className="flex flex-wrap items-start gap-2">
                <div className="min-w-[240px] flex-1">
                  <p className="font-semibold text-foreground">
                    {l.numeroMapa ? (
                      <span className="mr-1 inline-flex min-w-7 items-center justify-center rounded-md bg-primary/15 px-1.5 py-0.5 text-[11px] font-bold text-primary">
                        {l.numeroMapa}
                      </span>
                    ) : null}
                    <MapPin size={16} strokeWidth={2.25} aria-hidden="true" className="mr-1 inline" />
                    {l.nome}
                    {l.sigla ? <span className="ml-2 text-xs text-muted-foreground">({l.sigla})</span> : null}
                    {!l.ativo ? (
                      <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        Inativo
                      </span>
                    ) : null}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {l.tipos.map((slug) => {
                      const t = tiposDisponiveis.find((x) => x.slug === slug);
                      const Icon = iconeParaCategoria(t?.icone);
                      return (
                        <span
                          key={slug}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/40 px-2 py-0.5 text-[11px] font-medium text-foreground"
                          style={t?.cor ? { borderColor: t.cor + "80" } : undefined}
                        >
                          <Icon size={12} strokeWidth={2.25} aria-hidden="true" />
                          {t?.label ?? slug}
                        </span>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {l.localizacaoTexto ? <>{l.localizacaoTexto} · </> : null}
                    <span
                      className={
                        geomLabel === "sem coordenadas"
                          ? "rounded-md bg-destructive/15 px-1.5 py-0.5 font-mono font-bold uppercase tracking-wide text-destructive"
                          : "font-mono"
                      }
                    >
                      {geomLabel}
                    </span>
                    {embarque ? (
                      <>
                        {" · "}
                        Embarque: <span className="font-medium text-foreground">{embarque.nome}</span>
                      </>
                    ) : null}
                  </p>
                  {l.descricao ? <p className="mt-1 text-sm text-foreground">{l.descricao}</p> : null}
                  {l.acessibilidade ? (
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Accessibility size={16} strokeWidth={2.25} aria-hidden="true" /> {l.acessibilidade}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditando(l);
                      setNovo(false);
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
                  >
                    <Pencil size={14} strokeWidth={2.25} aria-hidden="true" /> Editar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setErro(null);
                      try {
                        await atualizarFn({ data: { id: l.id, ativo: !l.ativo } });
                        await recarregarLocais();
                      } catch (e) {
                        setErro((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex min-h-9 items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary disabled:opacity-40"
                  >
                    {l.ativo ? "Desativar" : "Ativar"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (!confirm(`Remover o local "${l.nome}"?`)) return;
                      setBusy(true);
                      setErro(null);
                      try {
                        await removerFn({ data: { id: l.id } });
                        await recarregarLocais();
                      } catch (e) {
                        setErro((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-destructive/10 disabled:opacity-40"
                  >
                    <Trash2 size={14} strokeWidth={2.25} aria-hidden="true" /> Remover
                  </button>
                </div>
              </div>
              {editando?.id === l.id ? (
                <div className="mt-3">
                  <FormLocalEvento
                    local={l}
                    tiposDisponiveis={tiposDisponiveis}
                    pontosEmbarque={pontosEmbarque}
                    onTiposMudaram={recarregarTipos}
                    onFechar={() => setEditando(null)}
                    onSalvo={() => {
                      setEditando(null);
                      void recarregarLocais();
                    }}
                  />
                </div>
              ) : null}
            </li>
          );
        })}

        {filtrados.length === 0 ? (
          <li className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Nenhum local encontrado com os filtros atuais.
          </li>
        ) : null}
      </ul>
    </section>
  );
}

// ============= FORM =============

function FormLocalEvento({
  local,
  tiposDisponiveis,
  pontosEmbarque,
  onFechar,
  onSalvo,
  onTiposMudaram,
}: {
  local: Local | null;
  tiposDisponiveis: TipoRow[];
  pontosEmbarque: Local[];
  onFechar: () => void;
  onSalvo: () => void;
  onTiposMudaram: () => Promise<TipoRow[]>;
}) {
  const [nome, setNome] = useState(local?.nome ?? "");
  const [sigla, setSigla] = useState(local?.sigla ?? "");
  const [numeroMapa, setNumeroMapa] = useState(local?.numeroMapa ?? "");
  const [localizacaoTexto, setLocalizacaoTexto] = useState(local?.localizacaoTexto ?? "");
  const [referencia, setReferencia] = useState(local?.referencia ?? "");
  const [observacoes, setObservacoes] = useState(local?.descricao ?? "");
  const [acessibilidade, setAcessibilidade] = useState(local?.acessibilidade ?? "");
  const [pontoEmbarqueId, setPontoEmbarqueId] = useState<string>(local?.pontoEmbarqueId ?? "");
  const [ativo, setAtivo] = useState<boolean>(local?.ativo ?? true);
  const [listarEmTransporte, setListarEmTransporte] = useState<boolean>(local?.listarEmTransporte ?? false);

  const [geometria, setGeometria] = useState<PontoGeometria[]>(local?.geometria ?? []);
  const [latitude, setLatitude] = useState<string>(
    local?.latitude != null ? String(local.latitude) : "",
  );
  const [longitude, setLongitude] = useState<string>(
    local?.longitude != null ? String(local.longitude) : "",
  );
  const [tiposSelecionados, setTiposSelecionados] = useState<Set<string>>(() => {
    const iniciais = new Set<string>();
    if (local) {
      for (const slug of local.tipos) {
        const t = tiposDisponiveis.find((x) => x.slug === slug);
        if (t) iniciais.add(t.id);
      }
    }
    return iniciais;
  });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [novoTipoAberto, setNovoTipoAberto] = useState(false);

  const criarFn = useServerFn(criarLocalEvento);
  const atualizarFn = useServerFn(atualizarLocalEvento);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      setErro("Nome é obrigatório");
      return;
    }
    setBusy(true);
    setErro(null);
    try {
      const payload = {
        nome: nome.trim(),
        sigla: sigla.trim() || null,
        numero_mapa: numeroMapa.trim() || null,
        localizacao_texto: localizacaoTexto.trim() || null,
        observacoes: observacoes.trim() || null,
        referencia: referencia.trim() || null,
        acessibilidade: acessibilidade.trim() || null,
        geometria,
        latitude: latitude.trim() === "" ? null : Number(latitude),
        longitude: longitude.trim() === "" ? null : Number(longitude),
        ponto_embarque_id: pontoEmbarqueId || null,
        ativo,
        listar_em_transporte: listarEmTransporte,
        tipos: Array.from(tiposSelecionados),

      };
      if (local) {
        await atualizarFn({ data: { id: local.id, ...payload } });
      } else {
        await criarFn({ data: payload });
      }
      onSalvo();
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-border bg-secondary/40 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">
          {local ? `Editar local: ${local.nome}` : "Novo local do evento"}
        </p>
        <button
          type="button"
          onClick={onFechar}
          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-xs font-medium hover:bg-secondary"
          aria-label="Fechar formulário"
        >
          <X size={14} strokeWidth={2.25} aria-hidden="true" />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_120px_120px]">
        <label className="grid gap-1 text-xs">
          <span className="font-medium text-foreground">Nome</span>
          <input value={nome} onChange={(e) => setNome(e.target.value)} required className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm" />
        </label>
        <label className="grid gap-1 text-xs">
          <span className="font-medium text-foreground">Nº mapa</span>
          <input value={numeroMapa} onChange={(e) => setNumeroMapa(e.target.value)} className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm" />
        </label>
        <label className="grid gap-1 text-xs">
          <span className="font-medium text-foreground">Sigla</span>
          <input value={sigla} onChange={(e) => setSigla(e.target.value)} className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm" />
        </label>
      </div>

      <label className="grid gap-1 text-xs">
        <span className="font-medium text-foreground">Localização (texto livre)</span>
        <input value={localizacaoTexto} onChange={(e) => setLocalizacaoTexto(e.target.value)} placeholder="Ex.: Bloco A, IACS, Área norte…" className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm" />
      </label>

      <label className="grid gap-1 text-xs">
        <span className="font-medium text-foreground">Referência (onde exatamente)</span>
        <input value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="Ex.: Térreo, pilotis, entrada leste" className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm" />
      </label>

      <label className="grid gap-1 text-xs">
        <span className="font-medium text-foreground">Observações</span>
        <textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={2} className="rounded-lg border border-input bg-card px-3 py-2 text-sm" />
      </label>

      <label className="grid gap-1 text-xs">
        <span className="font-medium text-foreground">Notas de acessibilidade</span>
        <textarea value={acessibilidade} onChange={(e) => setAcessibilidade(e.target.value)} rows={2} className="rounded-lg border border-input bg-card px-3 py-2 text-sm" />
      </label>

      <fieldset className="grid gap-2 rounded-lg border border-border bg-card/60 p-3">
        <legend className="px-1 text-xs font-medium text-foreground">Tipos</legend>
        <div className="flex flex-wrap gap-1.5">
          {tiposDisponiveis.map((t) => {
            const marcado = tiposSelecionados.has(t.id);
            const Icon = iconeParaCategoria(t.icone);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  const s = new Set(tiposSelecionados);
                  if (marcado) s.delete(t.id);
                  else s.add(t.id);
                  setTiposSelecionados(s);
                }}
                aria-pressed={marcado}
                className={`inline-flex min-h-8 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium ${marcado ? "border-primary bg-primary/15 text-foreground" : "border-border bg-card text-muted-foreground hover:bg-secondary"}`}
              >
                <Icon size={12} strokeWidth={2.25} aria-hidden="true" /> {t.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setNovoTipoAberto(true)}
            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-dashed border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-secondary"
          >
            <Plus size={12} strokeWidth={2.25} aria-hidden="true" /> Novo tipo
          </button>
        </div>
        {novoTipoAberto ? (
          <NovoTipoInline
            onCancelar={() => setNovoTipoAberto(false)}
            onCriado={async (novoId) => {
              const atualizados = await onTiposMudaram();
              const novos = new Set(tiposSelecionados);
              if (atualizados.some((t) => t.id === novoId)) novos.add(novoId);
              setTiposSelecionados(novos);
              setNovoTipoAberto(false);
            }}
          />
        ) : null}
      </fieldset>

      <label className="grid gap-1 text-xs">
        <span className="font-medium text-foreground">Ponto de embarque mais próximo</span>
        <select
          value={pontoEmbarqueId}
          onChange={(e) => setPontoEmbarqueId(e.target.value)}
          className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
        >
          <option value="">— nenhum —</option>
          {pontosEmbarque
            .filter((p) => !local || p.id !== local.id)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
        </select>
        <span className="text-[11px] text-muted-foreground">
          Usado pelo transporte acessível para sugerir onde pegar o carro adaptado.
        </span>
      </label>


      <fieldset className="grid gap-2 rounded-lg border border-border bg-card/60 p-3">
        <legend className="px-1 text-xs font-medium text-foreground">Coordenadas geográficas</legend>
        <p className="text-[11px] text-muted-foreground">
          Usadas pelo mapa do chamado da central para marcar automaticamente a posição do requerente quando ele escolhe esta localidade da lista ou lê um QR aqui.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Latitude</span>
            <input
              type="number"
              step="any"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="-22.8984"
              className="min-h-9 rounded-md border border-border bg-background px-2 text-sm"
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Longitude</span>
            <input
              type="number"
              step="any"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="-43.1319"
              className="min-h-9 rounded-md border border-border bg-background px-2 text-sm"
            />
          </label>
        </div>
        <label className="grid gap-1 text-xs">
          <span className="text-muted-foreground">Ou colar "lat, lng"</span>
          <input
            type="text"
            placeholder="-22.898412, -43.131863"
            onPaste={(e) => {
              const texto = e.clipboardData.getData("text");
              const par = parseLatLng(texto);
              if (par) {
                e.preventDefault();
                setLatitude(String(par.lat));
                setLongitude(String(par.lng));
                (e.target as HTMLInputElement).value = "";
              }
            }}
            onChange={(e) => {
              const par = parseLatLng(e.target.value);
              if (par) {
                setLatitude(String(par.lat));
                setLongitude(String(par.lng));
                e.target.value = "";
              }
            }}
            className="min-h-9 rounded-md border border-border bg-background px-2 text-sm"
          />
          <span className="text-[10px] text-muted-foreground">
            Cole aqui um par copiado do mapa do evento; os campos acima são preenchidos automaticamente.
          </span>
        </label>
      </fieldset>

      <details className="rounded-lg border border-border bg-card/60 p-3">
        <summary className="cursor-pointer text-xs font-medium text-foreground">
          Coordenadas no mapa — abrir mapa do evento
        </summary>
        <div className="mt-3">
          <MapaSeletorCoordenada
            lat={latitude.trim() === "" ? null : Number(latitude)}
            lng={longitude.trim() === "" ? null : Number(longitude)}
            nome={nome}
            onChange={(la, ln) => {
              setLatitude(String(la));
              setLongitude(String(ln));
            }}
          />
        </div>
      </details>


      <label className="inline-flex items-center gap-2 text-sm">
        <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} className="h-4 w-4" />
        <span>Ativo (aparece nos formulários e no mapa)</span>
      </label>

      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={listarEmTransporte}
          onChange={(e) => setListarEmTransporte(e.target.checked)}
          className="h-4 w-4"
        />
        <span>Listar em “Solicitar veículo” (origem e destino do transporte acessível)</span>
      </label>


      {erro ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Salvando…" : local ? "Salvar alterações" : "Criar local"}
        </button>
        <button
          type="button"
          onClick={onFechar}
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-secondary"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

function NovoTipoInline({
  onCancelar,
  onCriado,
}: {
  onCancelar: () => void;
  onCriado: (id: string) => void | Promise<void>;
}) {
  const [label, setLabel] = useState("");
  const [slug, setSlug] = useState("");
  const [icone, setIcone] = useState("");
  const [cor, setCor] = useState("");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const criarFn = useServerFn(criarTipoLocal);

  const slugAuto = slug || slugify(label);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErro(null);
    try {
      const row = await criarFn({
        data: {
          slug: slugAuto,
          label: label.trim(),
          icone: icone.trim() || null,
          cor: cor.trim() || null,
        },
      });
      await onCriado((row as { id: string }).id);
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-2 rounded-lg border border-dashed border-border bg-card p-3">
      <p className="text-xs font-semibold text-foreground">Novo tipo</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Rótulo (ex.: Ponto de água)"
          required
          className="min-h-9 rounded-lg border border-input bg-card px-3 py-1.5 text-sm"
        />
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder={`Slug (ex.: ${slugAuto || "ponto_agua"})`}
          className="min-h-9 rounded-lg border border-input bg-card px-3 py-1.5 text-sm font-mono"
        />
        <input
          value={icone}
          onChange={(e) => setIcone(e.target.value)}
          placeholder="Ícone lucide (ex.: Droplet)"
          className="min-h-9 rounded-lg border border-input bg-card px-3 py-1.5 text-sm"
        />
        <input
          value={cor}
          onChange={(e) => setCor(e.target.value)}
          placeholder="Cor (ex.: #0284c7)"
          className="min-h-9 rounded-lg border border-input bg-card px-3 py-1.5 text-sm font-mono"
        />
      </div>
      {erro ? <p className="text-xs text-destructive">{erro}</p> : null}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy || !label.trim()}
          className="inline-flex min-h-8 items-center rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-40"
        >
          {busy ? "Criando…" : "Criar tipo"}
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="inline-flex min-h-8 items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// ============= TIPOS =============

export function TiposLocalAdmin() {
  const categorias = useCategorias();
  const [erro, setErro] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editando, setEditando] = useState<TipoRow | null>(null);
  const [tiposRaw, setTiposRaw] = useState<TipoRow[]>([]);

  useMemo(() => {
    listarTipos()
      .then(setTiposRaw)
      .catch((e) => setErro((e as Error).message));
  }, [categorias.length]);

  const removerFn = useServerFn(removerTipoLocal);
  const atualizarFn = useServerFn(atualizarTipoLocal);

  const recarregar = async () => {
    const t = await listarTipos();
    setTiposRaw(t);
    await recarregarLocais();
  };

  return (
    <section aria-labelledby="tipos-h" className="grid gap-3">
      <h3 id="tipos-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Tipos de local ({tiposRaw.length})
      </h3>
      {erro ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      ) : null}
      <ul className="grid gap-2" role="list">
        {tiposRaw.map((t) => {
          const Icon = iconeParaCategoria(t.icone);
          const emEdicao = editando?.id === t.id;
          return (
            <li key={t.id} className="rounded-xl border border-border bg-card p-3">
              {emEdicao ? (
                <FormEditarTipo
                  tipo={t}
                  onCancelar={() => setEditando(null)}
                  onSalvo={async () => {
                    setEditando(null);
                    await recarregar();
                  }}
                />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full"
                      style={{ backgroundColor: (t.cor ?? "#334155") + "22", color: t.cor ?? "#334155" }}
                    >
                      <Icon size={16} strokeWidth={2.25} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{t.label}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {t.slug} · {t.icone ?? "sem ícone"} · {t.cor ?? "sem cor"}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditando(t)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 py-1 text-xs font-medium hover:bg-secondary"
                    >
                      <Pencil size={12} strokeWidth={2.25} aria-hidden="true" /> Editar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        if (!confirm(`Remover o tipo "${t.label}"?`)) return;
                        setBusy(true);
                        setErro(null);
                        try {
                          await removerFn({ data: { id: t.id } });
                          await recarregar();
                        } catch (e) {
                          setErro((e as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-1 text-xs font-medium hover:bg-destructive/10 disabled:opacity-40"
                    >
                      <Trash2 size={12} strokeWidth={2.25} aria-hidden="true" /> Remover
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <NovoTipoInline
        onCancelar={() => {}}
        onCriado={async () => {
          await recarregar();
        }}
      />
    </section>
  );
}

function FormEditarTipo({
  tipo,
  onCancelar,
  onSalvo,
}: {
  tipo: TipoRow;
  onCancelar: () => void;
  onSalvo: () => void | Promise<void>;
}) {
  const [label, setLabel] = useState(tipo.label);
  const [slug, setSlug] = useState(tipo.slug);
  const [icone, setIcone] = useState(tipo.icone ?? "");
  const [cor, setCor] = useState(tipo.cor ?? "");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const atualizarFn = useServerFn(atualizarTipoLocal);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErro(null);
    try {
      await atualizarFn({
        data: {
          id: tipo.id,
          label: label.trim(),
          slug: slug.trim(),
          icone: icone.trim() || null,
          cor: cor.trim() || null,
        },
      });
      await onSalvo();
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <input value={label} onChange={(e) => setLabel(e.target.value)} required className="min-h-9 rounded-lg border border-input bg-card px-3 py-1.5 text-sm" />
        <input value={slug} onChange={(e) => setSlug(e.target.value)} required className="min-h-9 rounded-lg border border-input bg-card px-3 py-1.5 text-sm font-mono" />
        <input value={icone} onChange={(e) => setIcone(e.target.value)} placeholder="Ícone lucide" className="min-h-9 rounded-lg border border-input bg-card px-3 py-1.5 text-sm" />
        <input value={cor} onChange={(e) => setCor(e.target.value)} placeholder="Cor" className="min-h-9 rounded-lg border border-input bg-card px-3 py-1.5 text-sm font-mono" />
      </div>
      {erro ? <p className="text-xs text-destructive">{erro}</p> : null}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="inline-flex min-h-8 items-center rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-40">
          {busy ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" onClick={onCancelar} className="inline-flex min-h-8 items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary">
          Cancelar
        </button>
      </div>
    </form>
  );
}
