// Interface simplificada de cadastro de QR codes para operadores dedicados.
// Fluxo em 3 passos: (1) escolher ação, (2) selecionar o número do QR
// (manualmente ou fotografando), (3) preencher/editar dados do ponto.
// Inclui também o modo "Validar QR code" (câmera + relatório).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  Trash2,
  X,
} from "lucide-react";
import QrScanner from "qr-scanner";
import { useServerFn } from "@tanstack/react-start";
import { useLocais, recarregarLocais } from "@/lib/locais";
import { criarLocalRapido } from "@/lib/locais-evento.functions";
import {
  listQrPontos,
  upsertQrPonto,
  deleteQrPonto,
  type QrPonto,
} from "@/lib/qr-pontos.functions";
import { QRCodesValidacaoDialog } from "@/components/QRCodesValidacaoDialog";
import { extrairQrcodeId } from "@/lib/qr-parse";
import { parseLatLng } from "@/lib/coord-parse";

type Modo =
  | { tipo: "lista" }
  | { tipo: "escolher_numero" }
  | { tipo: "form"; ponto: QrPonto | null; qrcodeidNovo?: number };

export function QRCodesCadastroSimples() {
  const locais = useLocais();
  const locaisOpcoes = useMemo(
    () => locais.filter((l) => l.ativo).map((l) => ({ id: l.id, nome: l.nome })),
    [locais],
  );
  const [tiposUuid, setTiposUuid] = useState<Array<{ id: string; label: string }>>([]);
  useEffect(() => {
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.from("tipos_local").select("id, label").order("label");
      setTiposUuid((data ?? []) as Array<{ id: string; label: string }>);
    })();
  }, []);

  const listFn = useServerFn(listQrPontos);
  const upsertFn = useServerFn(upsertQrPonto);
  const deleteFn = useServerFn(deleteQrPonto);
  const criarLocalFn = useServerFn(criarLocalRapido);

  const [pontos, setPontos] = useState<QrPonto[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [modo, setModo] = useState<Modo>({ tipo: "lista" });
  const [validando, setValidando] = useState(false);
  const [filtro, setFiltro] = useState("");
  const [instrucoesAbertas, setInstrucoesAbertas] = useState(false);

  const recarregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const data = await listFn();
      setPontos(data);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, [listFn]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const remover = async (p: QrPonto) => {
    if (!confirm(`Remover o ponto #${p.qrcodeid}${p.nome ? ` — ${p.nome}` : ""}?`)) return;
    try {
      await deleteFn({ data: { qrcodeid: p.qrcodeid } });
      setMsg(`Ponto #${p.qrcodeid} removido.`);
      await recarregar();
    } catch (e) {
      setMsg(`Falha ao remover: ${(e as Error).message}`);
    }
  };

  const salvar = async (dados: Parameters<typeof upsertFn>[0]["data"]) => {
    const salvo = await upsertFn({ data: dados });
    setMsg(
      dados.qrcodeid && pontos.some((p) => p.qrcodeid === dados.qrcodeid && p.nome)
        ? `Ponto #${salvo.qrcodeid} atualizado.`
        : `Ponto #${salvo.qrcodeid} cadastrado.`,
    );
    setModo({ tipo: "lista" });
    await recarregar();
  };

  const filtrados = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    if (!q) return pontos;
    return pontos.filter((p) => {
      const local = locaisOpcoes.find((l) => l.id === p.local_id)?.nome ?? "";
      return (
        String(p.qrcodeid).includes(q) ||
        (p.nome ?? "").toLowerCase().includes(q) ||
        (p.descricao ?? "").toLowerCase().includes(q) ||
        local.toLowerCase().includes(q)
      );
    });
  }, [pontos, filtro, locaisOpcoes]);

  // Abre o formulário para um qrcodeid específico (novo ou existente)
  const irParaForm = (qrcodeid: number) => {
    const existente = pontos.find((p) => p.qrcodeid === qrcodeid) ?? null;
    setModo({ tipo: "form", ponto: existente, qrcodeidNovo: existente ? undefined : qrcodeid });
  };

  return (
    <section className="grid gap-4">
      {/* Cabeçalho + ações principais */}
      <header className="grid gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            Cadastro de pontos de QR code
          </h2>
          <p className="text-sm text-muted-foreground">
            Cadastre um QR code novo ou valide um QR já instalado no campus.
          </p>
        </div>
        {modo.tipo === "lista" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setModo({ tipo: "escolher_numero" })}
              className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:opacity-95"
            >
              <QrCode size={18} /> Cadastrar um QR code
            </button>
            <button
              type="button"
              onClick={() => setValidando(true)}
              className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm font-semibold text-primary hover:bg-primary/15"
            >
              <Camera size={18} /> Validar QR code
            </button>
          </div>
        ) : null}
      </header>

      {/* Instruções recolhíveis */}
      {modo.tipo === "lista" ? (
        <details
          open={instrucoesAbertas}
          onToggle={(e) => setInstrucoesAbertas((e.target as HTMLDetailsElement).open)}
          className="rounded-2xl border border-border bg-secondary/40"
        >
          <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-foreground">
            <span className="flex items-center gap-2">
              <Info size={16} /> Como cadastrar
            </span>
            <ChevronDown
              size={16}
              className={`transition-transform ${instrucoesAbertas ? "rotate-180" : ""}`}
            />
          </summary>
          <ol className="grid list-decimal gap-1.5 px-8 pb-4 text-sm text-foreground marker:text-muted-foreground">
            <li>Clique em <strong>Cadastrar um QR code</strong>.</li>
            <li>
              Selecione o número do QR na lista <em>ou</em> fotografe o QR usando a câmera do seu
              dispositivo.
            </li>
            <li>
              Preencha o <strong>Nome do ponto</strong> e o <strong>Local relacionado</strong>. A{" "}
              <strong>Descrição</strong> é opcional, mas ajuda os monitores a localizarem o
              solicitante.
            </li>
            <li>
              Para QR codes instalados em áreas <strong>externas</strong>, use também as
              coordenadas do GPS do seu dispositivo.
            </li>
            <li>Clique em <strong>Salvar alterações</strong>.</li>
            <li>
              Para testar, use <strong>Validar QR code</strong>, aponte a câmera para o QR físico e
              confira o relatório exibido.
            </li>
          </ol>
        </details>
      ) : null}

      {msg ? (
        <p role="status" className="rounded-lg border border-border bg-secondary/60 px-3 py-2 text-sm">
          {msg}
        </p>
      ) : null}

      {/* Passo 2 — seleção do número */}
      {modo.tipo === "escolher_numero" ? (
        <SelecionarNumero
          pontos={pontos}
          onCancelar={() => setModo({ tipo: "lista" })}
          onEscolher={irParaForm}
        />
      ) : null}

      {/* Passo 3 — formulário */}
      {modo.tipo === "form" ? (
        <FormPontoSimples
          ponto={modo.ponto}
          qrcodeidNovo={modo.qrcodeidNovo}
          locais={locaisOpcoes}
          tipos={tiposUuid}
          onCriarLocal={async (dados) => {
            const novo = await criarLocalFn({ data: dados });
            await recarregarLocais();
            return novo;
          }}
          onCancelar={() => setModo({ tipo: "lista" })}
          onSalvar={salvar}
        />
      ) : null}

      {/* Lista */}
      <div className="rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <p className="text-sm font-semibold text-foreground">
            Pontos cadastrados ({filtrados.length}
            {filtro ? ` de ${pontos.length}` : ""})
          </p>
          <input
            type="search"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            placeholder="Buscar por ID, nome ou local…"
            className="min-h-9 rounded-lg border border-input bg-background px-3 py-1.5 text-sm"
            aria-label="Filtrar pontos"
          />
        </div>

        {carregando ? (
          <p className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-muted-foreground">
            <Loader2 className="animate-spin" size={16} /> Carregando pontos…
          </p>
        ) : erro ? (
          <p role="alert" className="px-4 py-6 text-sm text-destructive">
            {erro}
          </p>
        ) : filtrados.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            {pontos.length === 0
              ? "Nenhum ponto cadastrado ainda. Use \"Cadastrar um QR code\" para começar."
              : "Nenhum ponto corresponde ao filtro."}
          </p>
        ) : (
          <ul className="divide-y divide-border" role="list">
            {filtrados.map((p) => {
              const local = locaisOpcoes.find((l) => l.id === p.local_id);
              const semNome = !p.nome;
              return (
                <li key={p.qrcodeid} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1 text-sm">
                    <span className="font-mono text-xs text-muted-foreground">#{p.qrcodeid}</span>{" "}
                    {p.nome ? (
                      <span className="font-semibold text-foreground">{p.nome}</span>
                    ) : (
                      <span className="italic text-muted-foreground">(sem nome — livre)</span>
                    )}
                    {local ? (
                      <span className="text-xs text-muted-foreground"> · {local.nome}</span>
                    ) : null}
                    {!p.ativo ? (
                      <span className="ml-2 rounded bg-warning/20 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-warning-foreground">
                        inativo
                      </span>
                    ) : null}
                    {p.lat !== null && p.lng !== null ? (
                      <span className="block text-[11px] text-muted-foreground">
                        <MapPin size={11} className="inline" aria-hidden="true" /> {p.lat.toFixed(5)},{" "}
                        {p.lng.toFixed(5)}
                        {p.precisao_metros ? ` (±${Math.round(p.precisao_metros)} m)` : ""}
                      </span>
                    ) : (
                      <span className="block text-[11px] text-muted-foreground">Sem coordenadas</span>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setModo({ tipo: "form", ponto: p })}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-xs hover:bg-secondary"
                      aria-label={`${semNome ? "Cadastrar" : "Editar"} ponto ${p.qrcodeid}`}
                    >
                      <Pencil size={14} /> {semNome ? "Cadastrar" : "Editar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => remover(p)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-destructive/30 bg-destructive/5 px-2 py-1 text-xs text-destructive hover:bg-destructive/10"
                      aria-label={`Remover ponto ${p.qrcodeid}`}
                    >
                      <Trash2 size={14} /> Remover
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Diálogo de validação */}
      <QRCodesValidacaoDialog
        open={validando}
        onClose={() => setValidando(false)}
        onEditar={(p) => {
          setValidando(false);
          setModo({ tipo: "form", ponto: p });
        }}
        onCadastrar={(id) => {
          setValidando(false);
          irParaForm(id);
        }}
      />
    </section>
  );
}

// =============================================================
// Passo 2 — seleção do número do QR
// =============================================================
function SelecionarNumero({
  pontos,
  onCancelar,
  onEscolher,
}: {
  pontos: QrPonto[];
  onCancelar: () => void;
  onEscolher: (qrcodeid: number) => void;
}) {
  const [numero, setNumero] = useState<string>("");
  const [erro, setErro] = useState<string>("");
  const [scanAberto, setScanAberto] = useState(false);

  const idsCadastrados = useMemo(() => {
    const m = new Map<number, QrPonto>();
    for (const p of pontos) m.set(p.qrcodeid, p);
    return m;
  }, [pontos]);

  const confirmar = () => {
    setErro("");
    const n = Number(numero);
    if (!Number.isInteger(n) || n <= 0) {
      setErro("Informe um número inteiro positivo.");
      return;
    }
    onEscolher(n);
  };

  return (
    <div className="grid gap-4 rounded-2xl border border-border bg-secondary/40 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">
          Passo 1 — escolha o número do QR code
        </p>
        <button
          type="button"
          onClick={onCancelar}
          aria-label="Voltar"
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
        >
          <X size={18} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {/* Opção A — selecionar */}
        <div className="grid gap-2 rounded-xl border border-border bg-card p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Selecionar número
          </p>
          <label className="grid gap-1 text-xs">
            <span className="font-medium text-foreground">Número do QR code</span>
            {pontos.length > 0 ? (
              <select
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
              >
                <option value="">— Selecione —</option>
                {pontos.map((p) => (
                  <option key={p.qrcodeid} value={p.qrcodeid}>
                    #{p.qrcodeid} {p.nome ? `— ${p.nome}` : "(livre)"}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="number"
                min={1}
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                placeholder="Ex.: 42"
                className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
              />
            )}
          </label>
          {numero && idsCadastrados.get(Number(numero))?.nome ? (
            <p className="text-xs text-muted-foreground">
              Já cadastrado — você entrará em modo de edição.
            </p>
          ) : numero ? (
            <p className="text-xs text-muted-foreground">Número livre — pronto para cadastro.</p>
          ) : null}
          <button
            type="button"
            onClick={confirmar}
            disabled={!numero}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
          >
            Continuar
          </button>
        </div>

        {/* Opção B — fotografar */}
        <div className="grid gap-2 rounded-xl border border-border bg-card p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Fotografar QR code
          </p>
          <p className="text-xs text-muted-foreground">
            Use a câmera do seu dispositivo para identificar o número automaticamente.
          </p>
          <button
            type="button"
            onClick={() => setScanAberto(true)}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/15"
          >
            <Camera size={16} /> Abrir câmera
          </button>
        </div>
      </div>

      {erro ? <p role="alert" className="text-xs text-destructive">{erro}</p> : null}

      <ScanNumeroDialog
        open={scanAberto}
        onClose={() => setScanAberto(false)}
        onIdentificado={(id) => {
          setScanAberto(false);
          onEscolher(id);
        }}
      />
    </div>
  );
}

// Câmera simples que resolve o qrcodeid e devolve para o chamador.
function ScanNumeroDialog({
  open,
  onClose,
  onIdentificado,
}: {
  open: boolean;
  onClose: () => void;
  onIdentificado: (qrcodeid: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!open) return;
    setErro("");
    const video = videoRef.current;
    if (!video) return;
    const scanner = new QrScanner(
      video,
      (result) => {
        const texto = typeof result === "string" ? result : result.data;
        const id = extrairQrcodeId(texto);
        if (id === null) {
          // Mantém o scanner ativo para nova tentativa.
          setErro(
            "Não foi possível identificar um número no QR. Tente outro ângulo ou digite manualmente.",
          );
          return;
        }
        setErro("");
        scanner.stop();
        onIdentificado(id);
      },
      { highlightScanRegion: true, highlightCodeOutline: true, maxScansPerSecond: 5 },
    );
    scannerRef.current = scanner;
    scanner.start().catch((e) => setErro(e?.message ?? "Não foi possível acessar a câmera."));
    return () => {
      scanner.stop();
      scanner.destroy();
      scannerRef.current = null;
    };
  }, [open, onIdentificado]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Camera size={18} className="text-primary" />
            <h2 className="text-base font-semibold text-foreground">Fotografar QR code</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-4">
          <div className="overflow-hidden rounded-xl bg-black">
            <video ref={videoRef} className="aspect-video w-full object-cover" playsInline muted />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Aponte a câmera para o QR code para identificar seu número.
          </p>
          {erro ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {erro}
            </p>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="mt-3 w-full rounded-xl border border-border bg-secondary/50 px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            Digitar número manualmente
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================
// Passo 3 — formulário do ponto
// =============================================================
function FormPontoSimples({
  ponto,
  qrcodeidNovo,
  locais,
  tipos,
  onCriarLocal,
  onCancelar,
  onSalvar,
}: {
  ponto: QrPonto | null;
  qrcodeidNovo?: number;
  locais: Array<{ id: string; nome: string }>;
  tipos: Array<{ id: string; label: string }>;
  onCriarLocal: (dados: {
    nome: string;
    tipo_id?: string | null;
    localizacao_texto?: string | null;
  }) => Promise<{ id: string; nome: string }>;
  onCancelar: () => void;
  onSalvar: (dados: {
    qrcodeid?: number;
    nome: string | null;
    local_id?: string | null;
    descricao?: string | null;
    lat?: number | null;
    lng?: number | null;
    precisao_metros?: number | null;
    ativo?: boolean;
  }) => Promise<void>;
}) {
  const qrcodeidAlvo = ponto?.qrcodeid ?? qrcodeidNovo ?? null;
  const [nome, setNome] = useState(ponto?.nome ?? "");
  const [localId, setLocalId] = useState(ponto?.local_id ?? "");
  const [descricao, setDescricao] = useState(ponto?.descricao ?? "");
  const [lat, setLat] = useState<string>(ponto?.lat != null ? String(ponto.lat) : "");
  const [lng, setLng] = useState<string>(ponto?.lng != null ? String(ponto.lng) : "");
  const [precisao, setPrecisao] = useState<number | null>(ponto?.precisao_metros ?? null);
  const [ativo, setAtivo] = useState<boolean>(ponto?.ativo ?? true);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "loading" | "ok" | "erro">("idle");
  const [gpsErro, setGpsErro] = useState<string>("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [modoOutro, setModoOutro] = useState(false);
  const [novoLocalNome, setNovoLocalNome] = useState("");
  const [novoLocalTipoId, setNovoLocalTipoId] = useState("");
  const [novoLocalRef, setNovoLocalRef] = useState("");
  const [criandoLocal, setCriandoLocal] = useState(false);

  const pegarGPS = () => {
    setGpsErro("");
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsStatus("erro");
      setGpsErro("Geolocalização não disponível neste dispositivo.");
      return;
    }
    setGpsStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(5));
        setLng(pos.coords.longitude.toFixed(5));
        setPrecisao(pos.coords.accuracy ?? null);
        setGpsStatus("ok");
      },
      (err) => {
        setGpsStatus("erro");
        setGpsErro(
          err.code === err.PERMISSION_DENIED
            ? "Permissão de localização negada."
            : err.message || "Erro ao obter localização.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (!nome.trim()) {
      setErro("Informe o nome do ponto.");
      return;
    }
    if (!localId) {
      setErro("Selecione o local relacionado.");
      return;
    }
    const latN = lat.trim() === "" ? null : Number(lat);
    const lngN = lng.trim() === "" ? null : Number(lng);
    if (latN !== null && !Number.isFinite(latN)) {
      setErro("Latitude inválida.");
      return;
    }
    if (lngN !== null && !Number.isFinite(lngN)) {
      setErro("Longitude inválida.");
      return;
    }
    setSalvando(true);
    try {
      await onSalvar({
        qrcodeid: qrcodeidAlvo ?? undefined,
        nome: nome.trim(),
        local_id: localId,
        descricao: descricao.trim(),
        lat: latN,
        lng: lngN,
        precisao_metros: precisao,
        ativo,
      });
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const tituloAcao = ponto?.nome
    ? `Editar ponto #${ponto.qrcodeid}`
    : `Cadastrar ponto #${qrcodeidAlvo ?? "?"}`;

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-border bg-secondary/40 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">{tituloAcao}</p>
        <button
          type="button"
          onClick={onCancelar}
          aria-label="Fechar formulário"
          className="inline-flex items-center justify-center rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
        >
          <X size={18} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs sm:col-span-2">
          <span className="font-medium text-foreground">
            Nome do ponto <span className="text-destructive">*</span>
          </span>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Entrada do auditório do Bloco O"
            required
            aria-required="true"
            className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
          />
          <span className="text-[11px] text-muted-foreground">
            Um nome curto que descreve a localização.
          </span>
        </label>

        <label className="grid gap-1 text-xs">
          <span className="font-medium text-foreground">
            Local relacionado <span className="text-destructive">*</span>
          </span>
          <select
            value={modoOutro ? "__outro__" : localId}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "__outro__") {
                setModoOutro(true);
                setLocalId("");
              } else {
                setModoOutro(false);
                setLocalId(v);
              }
            }}
            required
            aria-required="true"
            className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
          >
            <option value="">— Selecione —</option>
            {locais.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
              </option>
            ))}
            <option value="__outro__">Outro (cadastrar novo local)…</option>
          </select>
        </label>

        <label className="grid gap-1 text-xs">
          <span className="font-medium text-foreground">Status</span>
          <select
            value={ativo ? "ativo" : "inativo"}
            onChange={(e) => setAtivo(e.target.value === "ativo")}
            className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
          >
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
          </select>
        </label>

        {modoOutro ? (
          <fieldset className="grid gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 sm:col-span-2">
            <legend className="px-1 text-xs font-semibold text-foreground">
              Cadastrar novo local do evento
            </legend>
            <p className="flex items-start gap-2 text-xs text-foreground">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warning-foreground" aria-hidden="true" />
              <span>
                Por favor, se certifique de que este ponto já não está cadastrado,
                verificando a lista completa de localidades e evitando duplicação de dados.
              </span>
            </p>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-foreground">
                Nome do local <span className="text-destructive">*</span>
              </span>
              <input
                value={novoLocalNome}
                onChange={(e) => setNovoLocalNome(e.target.value)}
                placeholder="Ex.: Tenda de credenciamento"
                className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
              />
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="grid gap-1 text-xs">
                <span className="font-medium text-foreground">Tipo</span>
                <select
                  value={novoLocalTipoId}
                  onChange={(e) => setNovoLocalTipoId(e.target.value)}
                  className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
                >
                  <option value="">— Sem tipo —</option>
                  {tipos.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs">
                <span className="font-medium text-foreground">Referência (opcional)</span>
                <input
                  value={novoLocalRef}
                  onChange={(e) => setNovoLocalRef(e.target.value)}
                  placeholder="Ex.: Próximo ao Bloco H"
                  className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div>
              <button
                type="button"
                disabled={criandoLocal || !novoLocalNome.trim()}
                onClick={async () => {
                  setErro(null);
                  setCriandoLocal(true);
                  try {
                    const novo = await onCriarLocal({
                      nome: novoLocalNome.trim(),
                      tipo_id: novoLocalTipoId || null,
                      localizacao_texto: novoLocalRef.trim() || null,
                    });
                    setLocalId(novo.id);
                    setModoOutro(false);
                    setNovoLocalNome("");
                    setNovoLocalTipoId("");
                    setNovoLocalRef("");
                  } catch (e) {
                    setErro(`Falha ao cadastrar local: ${(e as Error).message}`);
                  } finally {
                    setCriandoLocal(false);
                  }
                }}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
              >
                {criandoLocal ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                Cadastrar local
              </button>
            </div>
          </fieldset>
        ) : null}

        <label className="grid gap-1 text-xs sm:col-span-2">
          <span className="font-medium text-foreground">
            Descrição <span className="text-muted-foreground text-xs">(opcional)</span>
          </span>
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            rows={2}
            required
            aria-required="true"
            placeholder="Ex.: Hall dos elevadores, próximo ao bebedouro."
            className="rounded-lg border border-input bg-card px-3 py-2 text-sm"
          />
          <span className="text-[11px] text-muted-foreground">
            Detalhes que ajudem monitores a chegar rapidamente ao solicitante.
          </span>
        </label>

        <fieldset className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:col-span-2">
          <legend className="px-1 text-xs font-medium text-foreground">
            Coordenadas GPS <span className="text-muted-foreground">(opcional — use para pontos externos)</span>
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1 text-xs">
              <span className="text-muted-foreground">Latitude</span>
              <input
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                inputMode="decimal"
                placeholder="-22.9043"
                className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm font-mono"
              />
            </label>
            <label className="grid gap-1 text-xs">
              <span className="text-muted-foreground">Longitude</span>
              <input
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                inputMode="decimal"
                placeholder="-43.1287"
                className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm font-mono"
              />
            </label>
          </div>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Ou colar "lat, lng"</span>
            <input
              type="text"
              placeholder="-22.898412, -43.131863"
              onChange={(e) => {
                const par = parseLatLng(e.target.value);
                if (par) {
                  setLat(String(par.lat));
                  setLng(String(par.lng));
                  e.target.value = "";
                }
              }}
              className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm font-mono"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={pegarGPS}
              disabled={gpsStatus === "loading"}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
            >
              {gpsStatus === "loading" ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <MapPin size={16} />
              )}
              {gpsStatus === "loading" ? "Obtendo GPS…" : "Usar minha localização"}
            </button>
            {precisao !== null && gpsStatus === "ok" ? (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <CheckCircle2 size={12} className="text-primary" />
                Precisão: ±{Math.round(precisao)} m
              </span>
            ) : null}
            {gpsErro ? (
              <span role="alert" className="text-xs text-destructive">
                {gpsErro}
              </span>
            ) : null}
          </div>
        </fieldset>
      </div>

      {erro ? <p role="alert" className="text-xs text-destructive">{erro}</p> : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={salvando}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
        >
          {salvando ? <Loader2 size={16} className="animate-spin" /> : null}
          Salvar alterações
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="inline-flex min-h-10 items-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-secondary"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
