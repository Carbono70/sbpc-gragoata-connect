import { useCallback, useEffect, useMemo, useState } from "react";
import { Printer, Plus, MapPin, Trash2, Pencil, Upload, X, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import jsPDF from "jspdf";
import QRCode from "qrcode";
import JSZip from "jszip";
import { useLocais } from "@/lib/locais";
import logoAsset from "@/assets/logo-sbpc.png.asset.json";
import {
  listQrPontos,
  upsertQrPonto,
  deleteQrPonto,
  bulkInsertQrPontos,
  reservarFaixaQrPontos,
  type QrPonto,
} from "@/lib/qr-pontos.functions";
import { parseLatLng } from "@/lib/coord-parse";

const logoUrl = logoAsset.url;

type PaperSize = "A6" | "A5" | "A4" | "A3";
type Layout = "logo" | "minimal";
type OutputMode = "single" | "individual";

const PAPER_MM: Record<PaperSize, { w: number; h: number }> = {
  A6: { w: 105, h: 148 },
  A5: { w: 148, h: 210 },
  A4: { w: 210, h: 297 },
  A3: { w: 297, h: 420 },
};

const DOMINIO_DEFAULT = "ajudasbpc.uff.br";
const KEY_DOMINIO = "sbpc.admin.qrpontos.dominio";

function normalizarDominio(input: string): string {
  let v = input.trim();
  if (!v) return `https://${DOMINIO_DEFAULT}`;
  v = v.replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  return v;
}

export function QRCodesAdmin() {
  const locais = useLocais();
  const locaisOpcoes = useMemo(() => locais.filter((l) => l.ativo), [locais]);

  const listFn = useServerFn(listQrPontos);
  const upsertFn = useServerFn(upsertQrPonto);
  const deleteFn = useServerFn(deleteQrPonto);
  const bulkFn = useServerFn(bulkInsertQrPontos);
  const reservarFaixaFn = useServerFn(reservarFaixaQrPontos);

  const [pontos, setPontos] = useState<QrPonto[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    setCarregando(true);
    setErroLista(null);
    try {
      const data = await listFn();
      setPontos(data);
    } catch (e) {
      setErroLista((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, [listFn]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  // Formulário
  const [editando, setEditando] = useState<QrPonto | null>(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [mostrarCSV, setMostrarCSV] = useState(false);

  const abrirNovo = () => {
    setEditando(null);
    setMostrarForm(true);
    setMostrarCSV(false);
  };
  const abrirEdicao = (p: QrPonto) => {
    setEditando(p);
    setMostrarForm(true);
    setMostrarCSV(false);
  };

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
    try {
      const salvo = await upsertFn({ data: dados });
      setMsg(
        dados.qrcodeid
          ? `Ponto #${salvo.qrcodeid} atualizado.`
          : `Ponto #${salvo.qrcodeid} criado.`,
      );
      setMostrarForm(false);
      await recarregar();
    } catch (e) {
      throw new Error((e as Error).message);
    }
  };

  // Ordenação da listagem
  const [ordenacao, setOrdenacao] = useState<"numerica" | "alfabetica">("numerica");
  const pontosOrdenados = useMemo(() => {
    const lista = [...pontos];
    if (ordenacao === "numerica") return lista.sort((a, b) => a.qrcodeid - b.qrcodeid);
    return lista.sort((a, b) => {
      const na = (a.nome ?? "").trim();
      const nb = (b.nome ?? "").trim();
      if (!na && !nb) return a.qrcodeid - b.qrcodeid;
      if (!na) return 1;
      if (!nb) return -1;
      const c = na.localeCompare(nb, "pt-BR", { sensitivity: "base" });
      return c !== 0 ? c : a.qrcodeid - b.qrcodeid;
    });
  }, [pontos, ordenacao]);


  // Seleção para impressão
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set());
  useEffect(() => {
    // Por padrão, seleciona todos ativos quando a lista carrega.
    setSelecionados(new Set(pontos.filter((p) => p.ativo).map((p) => p.qrcodeid)));
  }, [pontos]);

  const toggle = (id: number) =>
    setSelecionados((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const todosSel = selecionados.size === pontos.length && pontos.length > 0;
  const toggleTodos = () =>
    setSelecionados(todosSel ? new Set() : new Set(pontos.map((p) => p.qrcodeid)));

  // Opções de impressão
  const [paper, setPaper] = useState<PaperSize>("A6");
  const [layout, setLayout] = useState<Layout>("logo");
  const [comTexto, setComTexto] = useState(true);
  const [modo, setModo] = useState<OutputMode>("single");
  const [dominio, setDominio] = useState<string>(DOMINIO_DEFAULT);
  const [gerando, setGerando] = useState(false);

  // Faixa de IDs para impressão antecipada (antes de cadastrar local)
  const [faixaInicio, setFaixaInicio] = useState<string>("");
  const [faixaFim, setFaixaFim] = useState<string>("");
  const [gerandoFaixa, setGerandoFaixa] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem(KEY_DOMINIO);
    if (saved) setDominio(saved);
  }, []);

  // Sugere próximo ID inicial = maior existente + 1 (ou 1001)
  useEffect(() => {
    if (faixaInicio !== "" || pontos.length === 0) return;
    const maxId = pontos.reduce((m, p) => Math.max(m, p.qrcodeid), 1000);
    setFaixaInicio(String(maxId + 1));
    setFaixaFim(String(maxId + 50));
  }, [pontos, faixaInicio]);

  const gerar = async () => {
    const itens = pontos.filter((p) => selecionados.has(p.qrcodeid));
    if (itens.length === 0) {
      setMsg("Selecione ao menos um ponto.");
      return;
    }
    setGerando(true);
    setMsg(null);
    const baseUrl = normalizarDominio(dominio);
    try {
      if (typeof window !== "undefined") localStorage.setItem(KEY_DOMINIO, dominio.trim() || DOMINIO_DEFAULT);
      if (modo === "single") {
        const pdf = await gerarPDF(itens, { paper, layout, comTexto, baseUrl });
        pdf.save(`qrcodes-sbpc-${paper.toLowerCase()}.pdf`);
      } else {
        const zip = new JSZip();
        for (const item of itens) {
          const pdf = await gerarPDF([item], { paper, layout, comTexto, baseUrl });
          const blob = pdf.output("blob");
          zip.file(`qrcode-${item.qrcodeid}.pdf`, blob);
        }
        const blob = await zip.generateAsync({ type: "blob" });
        baixarBlob(blob, `qrcodes-sbpc-${paper.toLowerCase()}.zip`);
      }
      setMsg(`PDF${modo === "individual" ? "s" : ""} gerado${modo === "individual" ? "s" : ""} (${itens.length} ${itens.length === 1 ? "ponto" : "pontos"}).`);
    } catch (e) {
      setMsg(`Falha ao gerar: ${(e as Error).message}`);
    } finally {
      setGerando(false);
    }
  };

  const gerarFaixa = async () => {
    const ini = Number(faixaInicio);
    const fim = Number(faixaFim);
    if (!Number.isInteger(ini) || !Number.isInteger(fim) || ini < 1 || fim < ini) {
      setMsg("Informe uma faixa válida (ID inicial ≤ ID final).");
      return;
    }
    if (fim - ini + 1 > 500) {
      setMsg("Faixa máxima: 500 IDs por geração.");
      return;
    }
    setGerandoFaixa(true);
    setMsg(null);
    const baseUrl = normalizarDominio(dominio);
    try {
      if (typeof window !== "undefined")
        localStorage.setItem(KEY_DOMINIO, dominio.trim() || DOMINIO_DEFAULT);

      // 1) Reserva no banco (cria os que não existem, marca impresso_em em todos)
      const res = await reservarFaixaFn({ data: { inicio: ini, fim: fim } });

      // 2) Recarrega para pegar nomes/locais de IDs que já existiam
      await recarregar();

      // 3) Monta lista local — para IDs sem registro carregado, usa stub
      const mapaCarregados = new Map(pontos.map((p) => [p.qrcodeid, p]));
      const itens: QrPonto[] = [];
      for (let id = ini; id <= fim; id++) {
        const existente = mapaCarregados.get(id);
        if (existente) {
          itens.push(existente);
        } else {
          itens.push({
            qrcodeid: id,
            nome: null,
            local_id: null,
            descricao: null,
            lat: null,
            lng: null,
            precisao_metros: null,
            ativo: true,
            impresso_em: new Date().toISOString(),
            criada_em: new Date().toISOString(),
            atualizada_em: new Date().toISOString(),
          });
        }
      }

      if (modo === "single") {
        const pdf = await gerarPDF(itens, { paper, layout, comTexto, baseUrl });
        pdf.save(`qrcodes-faixa-${ini}-${fim}-${paper.toLowerCase()}.pdf`);
      } else {
        const zip = new JSZip();
        for (const item of itens) {
          const pdf = await gerarPDF([item], { paper, layout, comTexto, baseUrl });
          const blob = pdf.output("blob");
          zip.file(`qrcode-${item.qrcodeid}.pdf`, blob);
        }
        const blob = await zip.generateAsync({ type: "blob" });
        baixarBlob(blob, `qrcodes-faixa-${ini}-${fim}-${paper.toLowerCase()}.zip`);
      }

      setMsg(
        `Faixa ${ini}–${fim} gerada: ${res.criados} novo(s) cadastrado(s), ${res.ja_existiam} já existia(m). PDF pronto.`,
      );
    } catch (e) {
      setMsg(`Falha ao gerar faixa: ${(e as Error).message}`);
    } finally {
      setGerandoFaixa(false);
    }
  };

  return (
    <section className="grid gap-5" aria-labelledby="qr-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="qr-h" className="text-lg font-semibold text-foreground">QR codes — pontos de instalação</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={abrirNovo}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95"
          >
            <Plus size={18} strokeWidth={2.25} aria-hidden="true" /> Novo ponto
          </button>
          <button
            type="button"
            onClick={() => { setMostrarCSV((v) => !v); setMostrarForm(false); }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-secondary"
          >
            <Upload size={18} strokeWidth={2.25} aria-hidden="true" /> Importar CSV
          </button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Cada ponto recebe um <strong className="text-foreground">qrcodeid</strong> numérico curto.
        O QR aponta para <code className="rounded bg-secondary px-1">{normalizarDominio(dominio)}/?qcode=&lt;n&gt;</code>{" "}
        e, ao escanear, o app resolve o ponto pelo banco de dados.
      </p>

      {mostrarForm ? (
        <FormPonto
          ponto={editando}
          locais={locaisOpcoes.map((l) => ({ id: l.id, nome: l.nome }))}
          onCancelar={() => setMostrarForm(false)}
          onSalvar={salvar}
        />
      ) : null}

      {mostrarCSV ? (
        <FormCSV
          locaisValidos={new Set(locaisOpcoes.map((l) => l.id))}
          onCancelar={() => setMostrarCSV(false)}
          onImportar={async (linhas) => {
            try {
              const r = await bulkFn({ data: { pontos: linhas } });
              setMsg(`Importação concluída: ${r.criados} ponto(s) criado(s).`);
              setMostrarCSV(false);
              await recarregar();
            } catch (e) {
              setMsg(`Falha ao importar: ${(e as Error).message}`);
            }
          }}
        />
      ) : null}

      {/* Opções de impressão */}
      <fieldset className="grid gap-3 rounded-2xl border border-border bg-secondary/40 p-4">
        <legend className="px-2 text-sm font-semibold text-foreground">Opções de impressão</legend>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-xs">
            <span className="font-medium text-foreground">Tamanho do papel</span>
            <select value={paper} onChange={(e) => setPaper(e.target.value as PaperSize)}
              className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm">
              <option value="A6">A6 (105 × 148 mm)</option>
              <option value="A5">A5 (148 × 210 mm)</option>
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="A3">A3 (297 × 420 mm)</option>
            </select>
          </label>

          <label className="grid gap-1 text-xs">
            <span className="font-medium text-foreground">Estilo</span>
            <select value={layout} onChange={(e) => setLayout(e.target.value as Layout)}
              className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm">
              <option value="logo">Com logo do evento</option>
              <option value="minimal">Apenas QR code</option>
            </select>
          </label>

          <label className="grid gap-1 text-xs">
            <span className="font-medium text-foreground">Nome do ponto acima do QR</span>
            <select value={comTexto ? "sim" : "nao"} onChange={(e) => setComTexto(e.target.value === "sim")}
              className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm">
              <option value="sim">Imprimir nome do ponto</option>
              <option value="nao">Não imprimir</option>
            </select>
          </label>

          <label className="grid gap-1 text-xs">
            <span className="font-medium text-foreground">Saída</span>
            <select value={modo} onChange={(e) => setModo(e.target.value as OutputMode)}
              className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm">
              <option value="single">Arquivo único (1 página por ponto)</option>
              <option value="individual">Um arquivo por ponto (.zip)</option>
            </select>
          </label>

          <label className="grid gap-1 text-xs sm:col-span-2 lg:col-span-4">
            <span className="font-medium text-foreground">
              Domínio base da URL <span className="font-normal text-muted-foreground">(padrão: {DOMINIO_DEFAULT})</span>
            </span>
            <input
              type="text"
              value={dominio}
              onChange={(e) => setDominio(e.target.value)}
              placeholder={DOMINIO_DEFAULT}
              className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm font-mono"
            />
            <span className="text-[11px] text-muted-foreground">
              URLs serão geradas como{" "}
              <code className="rounded bg-card px-1">{normalizarDominio(dominio)}/?qcode=1001</code>.
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {selecionados.size} de {pontos.length} pontos selecionados.
          </p>
          <button
            type="button"
            onClick={gerar}
            disabled={gerando || selecionados.size === 0}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
          >
            <Printer size={20} strokeWidth={2.25} aria-hidden="true" />
            {gerando ? "Gerando…" : `Gerar PDF (${paper})`}
          </button>
        </div>

        {/* Imprimir faixa de IDs (sem precisar cadastrar local antes) */}
        <div className="grid gap-2 rounded-xl border border-dashed border-border bg-card p-3">
          <p className="text-xs font-semibold text-foreground">
            Imprimir faixa de IDs (sem cadastro prévio)
          </p>
          <p className="text-[11px] text-muted-foreground">
            Gera QR codes para uma faixa numérica arbitrária. Os IDs ainda não cadastrados
            são criados no banco como <em>não localizados</em> e marcados como impressos —
            depois você cadastra nome/local/coordenadas quando fixar cada QR em campo.
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-xs">
              <span className="text-muted-foreground">ID inicial</span>
              <input
                type="number"
                min={1}
                value={faixaInicio}
                onChange={(e) => setFaixaInicio(e.target.value)}
                className="min-h-10 w-28 rounded-lg border border-input bg-card px-3 py-2 text-sm font-mono"
              />
            </label>
            <label className="grid gap-1 text-xs">
              <span className="text-muted-foreground">ID final</span>
              <input
                type="number"
                min={1}
                value={faixaFim}
                onChange={(e) => setFaixaFim(e.target.value)}
                className="min-h-10 w-28 rounded-lg border border-input bg-card px-3 py-2 text-sm font-mono"
              />
            </label>
            <button
              type="button"
              onClick={gerarFaixa}
              disabled={gerandoFaixa || !faixaInicio || !faixaFim}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
            >
              {gerandoFaixa ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Printer size={18} strokeWidth={2.25} aria-hidden="true" />
              )}
              {gerandoFaixa ? "Gerando…" : `Gerar PDF da faixa (${paper})`}
            </button>
          </div>
        </div>

        {msg ? (
          <p role="status" aria-live="polite" className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground">
            {msg}
          </p>
        ) : null}
      </fieldset>

      {/* Lista */}
      <div className="rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <p className="text-sm font-semibold text-foreground">Pontos cadastrados</p>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="ordenacao-qr" className="text-xs text-muted-foreground">Ordenar por</label>
            <select
              id="ordenacao-qr"
              value={ordenacao}
              onChange={(e) => setOrdenacao(e.target.value as "numerica" | "alfabetica")}
              className="min-h-9 rounded-lg border border-border bg-card px-2 py-1.5 text-xs"
            >
              <option value="numerica">Número</option>
              <option value="alfabetica">Nome (A–Z)</option>
            </select>
            {pontos.length > 0 ? (
              <button
                type="button"
                onClick={toggleTodos}
                className="inline-flex min-h-9 items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
              >
                {todosSel ? "Desmarcar todos" : "Selecionar todos"}
              </button>
            ) : null}
          </div>
        </div>


        {carregando ? (
          <p className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-muted-foreground">
            <Loader2 className="animate-spin" size={16} /> Carregando pontos…
          </p>
        ) : erroLista ? (
          <p role="alert" className="px-4 py-6 text-sm text-destructive">{erroLista}</p>
        ) : pontos.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Nenhum ponto cadastrado ainda. Use <strong>Novo ponto</strong> para começar.
          </p>
        ) : (
          <ul className="divide-y divide-border" role="list">
            {pontosOrdenados.map((p) => {
              const local = locaisOpcoes.find((l) => l.id === p.local_id);
              return (
                <li key={p.qrcodeid} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <input
                    type="checkbox"
                    id={`sel-${p.qrcodeid}`}
                    checked={selecionados.has(p.qrcodeid)}
                    onChange={() => toggle(p.qrcodeid)}
                    className="size-4 accent-[color:var(--primary)]"
                  />
                  <label htmlFor={`sel-${p.qrcodeid}`} className="min-w-0 flex-1 cursor-pointer text-sm">
                    <span className="font-mono text-xs text-muted-foreground">#{p.qrcodeid}</span>{" "}
                    {p.nome ? (
                      <span className="font-semibold text-foreground">{p.nome}</span>
                    ) : (
                      <span className="italic text-muted-foreground">(sem nome)</span>
                    )}
                    {local ? (
                      <span className="text-xs text-muted-foreground"> · {local.nome}</span>
                    ) : null}
                    {!p.ativo ? (
                      <span className="ml-2 rounded bg-warning/20 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-warning-foreground">
                        inativo
                      </span>
                    ) : null}
                    {!p.local_id && p.lat == null && p.lng == null ? (
                      <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                        não localizado
                      </span>
                    ) : null}
                    {p.impresso_em ? (
                      <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-primary">
                        impresso
                      </span>
                    ) : null}
                    {p.lat !== null && p.lng !== null ? (
                      <span className="block text-[11px] text-muted-foreground">
                        <MapPin size={11} className="inline" aria-hidden="true" /> {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                        {p.precisao_metros ? ` (±${Math.round(p.precisao_metros)} m)` : ""}
                      </span>
                    ) : (
                      <span className="block text-[11px] text-muted-foreground">Sem coordenadas</span>
                    )}
                  </label>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => abrirEdicao(p)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-xs hover:bg-secondary"
                      aria-label={`Editar ponto ${p.qrcodeid}`}
                    >
                      <Pencil size={14} /> Editar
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
    </section>
  );
}

// =============================== Formulário ===============================
function FormPonto({
  ponto,
  locais,
  onCancelar,
  onSalvar,
}: {
  ponto: QrPonto | null;
  locais: Array<{ id: string; nome: string }>;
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
    const latN = lat.trim() === "" ? null : Number(lat);
    const lngN = lng.trim() === "" ? null : Number(lng);
    if (latN !== null && !Number.isFinite(latN)) { setErro("Latitude inválida."); return; }
    if (lngN !== null && !Number.isFinite(lngN)) { setErro("Longitude inválida."); return; }
    setSalvando(true);
    try {
      await onSalvar({
        qrcodeid: ponto?.qrcodeid,
        nome: nome.trim() || null,
        local_id: localId || null,
        descricao: descricao.trim() || null,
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

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-border bg-secondary/40 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">
          {ponto ? `Editar ponto #${ponto.qrcodeid}` : "Novo ponto de QR code"}
        </p>
        <button type="button" onClick={onCancelar} aria-label="Fechar formulário"
          className="inline-flex items-center justify-center rounded-lg p-1.5 text-muted-foreground hover:bg-secondary">
          <X size={18} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs sm:col-span-2">
          <span className="font-medium text-foreground">
            Nome do ponto{" "}
            <span className="font-normal text-muted-foreground">
              (opcional — preencha quando localizar)
            </span>
          </span>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Entrada lateral do Bloco H"
            className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
          />
        </label>

        <label className="grid gap-1 text-xs">
          <span className="font-medium text-foreground">Local relacionado (opcional)</span>
          <select
            value={localId}
            onChange={(e) => setLocalId(e.target.value)}
            className="min-h-10 rounded-lg border border-input bg-card px-3 py-2 text-sm"
          >
            <option value="">— Nenhum —</option>
            {locais.map((l) => (
              <option key={l.id} value={l.id}>{l.nome}</option>
            ))}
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

        <label className="grid gap-1 text-xs sm:col-span-2">
          <span className="font-medium text-foreground">Descrição (opcional)</span>
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            rows={2}
            placeholder="Ex.: Próximo ao café, sob a marquise."
            className="rounded-lg border border-input bg-card px-3 py-2 text-sm"
          />
        </label>

        <fieldset className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:col-span-2">
          <legend className="px-1 text-xs font-medium text-foreground">Coordenadas geográficas</legend>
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
              <span className="text-xs text-muted-foreground">Precisão: ±{Math.round(precisao)} m</span>
            ) : null}
            {gpsErro ? (
              <span role="alert" className="text-xs text-destructive">{gpsErro}</span>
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
          {ponto ? "Salvar alterações" : "Cadastrar ponto"}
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

// =============================== Importação CSV ===============================
function FormCSV({
  locaisValidos,
  onCancelar,
  onImportar,
}: {
  locaisValidos: Set<string>;
  onCancelar: () => void;
  onImportar: (linhas: Array<{
    nome: string;
    local_id?: string | null;
    descricao?: string | null;
    lat?: number | null;
    lng?: number | null;
  }>) => Promise<void>;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const importar = async (file: File) => {
    setErro(null);
    setCarregando(true);
    try {
      const texto = await file.text();
      const linhas = texto.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (linhas.length === 0) throw new Error("CSV vazio.");
      const header = parseLinhaCSV(linhas[0]).map((c) => c.trim().toLowerCase());
      const idx = (k: string) => header.indexOf(k);
      if (idx("nome") < 0) throw new Error('O CSV precisa de uma coluna "nome".');

      const out: Array<{
        nome: string;
        local_id?: string | null;
        descricao?: string | null;
        lat?: number | null;
        lng?: number | null;
      }> = [];
      for (let i = 1; i < linhas.length; i++) {
        const cols = parseLinhaCSV(linhas[i]);
        const nome = cols[idx("nome")]?.trim();
        if (!nome) continue;
        const localRaw = cols[idx("local_id")]?.trim() ?? "";
        const local_id = localRaw && locaisValidos.has(localRaw) ? localRaw : null;
        const latRaw = cols[idx("lat")]?.trim();
        const lngRaw = cols[idx("lng")]?.trim();
        const lat = latRaw ? Number(latRaw.replace(",", ".")) : null;
        const lng = lngRaw ? Number(lngRaw.replace(",", ".")) : null;
        out.push({
          nome,
          local_id,
          descricao: cols[idx("descricao")]?.trim() || null,
          lat: Number.isFinite(lat as number) ? (lat as number) : null,
          lng: Number.isFinite(lng as number) ? (lng as number) : null,
        });
      }
      if (out.length === 0) throw new Error("Nenhuma linha válida encontrada.");
      await onImportar(out);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="grid gap-3 rounded-2xl border border-border bg-secondary/40 p-4">
      <p className="text-sm font-semibold text-foreground">Importar pontos via CSV</p>
      <p className="text-xs text-muted-foreground">
        Colunas esperadas (1ª linha):{" "}
        <code className="rounded bg-card px-1">nome,local_id,descricao,lat,lng</code>.
        Apenas <code className="rounded bg-card px-1">nome</code> é obrigatório.
        Os <strong>qrcodeid</strong> serão atribuídos automaticamente.
      </p>
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importar(f);
        }}
        disabled={carregando}
        className="text-sm"
        aria-label="Arquivo CSV de pontos"
      />
      {erro ? <p role="alert" className="text-xs text-destructive">{erro}</p> : null}
      <div>
        <button type="button" onClick={onCancelar}
          className="inline-flex min-h-10 items-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-secondary">
          Fechar
        </button>
      </div>
    </div>
  );
}

function parseLinhaCSV(linha: string): string[] {
  const out: string[] = [];
  let atual = "";
  let dentroAspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (dentroAspas) {
      if (c === '"' && linha[i + 1] === '"') { atual += '"'; i++; }
      else if (c === '"') { dentroAspas = false; }
      else { atual += c; }
    } else {
      if (c === '"') dentroAspas = true;
      else if (c === ",") { out.push(atual); atual = ""; }
      else atual += c;
    }
  }
  out.push(atual);
  return out;
}

// =============================== Geração de PDF ===============================
async function gerarPDF(
  itens: QrPonto[],
  opts: { paper: PaperSize; layout: Layout; comTexto: boolean; baseUrl: string },
): Promise<jsPDF> {
  const { w, h } = PAPER_MM[opts.paper];
  const pdf = new jsPDF({ unit: "mm", format: [w, h], orientation: "portrait" });

  let logoData: string | null = null;
  if (opts.layout === "logo") {
    try { logoData = await urlParaDataURL(logoUrl); } catch { logoData = null; }
  }

  for (let i = 0; i < itens.length; i++) {
    if (i > 0) pdf.addPage([w, h], "portrait");
    const p = itens[i];
    const url = `${opts.baseUrl}/?qcode=${p.qrcodeid}`;

    const margem = Math.max(8, w * 0.06);
    const larguraUtil = w - margem * 2;

    if (opts.layout === "logo") {
      pdf.setFillColor(241, 138, 31);
      pdf.rect(0, 0, w, h, "F");

      let topo = margem;
      if (logoData) {
        const logoH = Math.min(h * 0.18, 38);
        const ratio = 423 / 281;
        const logoW = Math.min(larguraUtil, logoH * ratio);
        pdf.addImage(logoData, "PNG", (w - logoW) / 2, topo, logoW, logoH, undefined, "FAST");
        topo += logoH + margem * 0.4;
      }

      if (opts.comTexto && p.nome) {
        const fonte = Math.max(11, Math.min(20, w * 0.055));
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(fonte);
        pdf.setTextColor(255, 255, 255);
        const linhas = pdf.splitTextToSize(p.nome, larguraUtil);
        pdf.text(linhas, w / 2, topo + fonte * 0.35, { align: "center" });
        topo += linhas.length * fonte * 0.5 + margem * 0.25;
      }

      const rodapeAlt = Math.max(12, h * 0.08);
      const espacoCard = h - topo - rodapeAlt - margem * 0.5;
      const cardSize = Math.min(larguraUtil, espacoCard);
      const cardX = (w - cardSize) / 2;
      const cardY = topo + (espacoCard - cardSize) / 2;
      const raio = Math.max(3, cardSize * 0.04);

      pdf.setFillColor(0, 0, 0);
      pdf.setGState(new (pdf as any).GState({ opacity: 0.15 }));
      pdf.roundedRect(cardX + 1, cardY + 1.5, cardSize, cardSize, raio, raio, "F");
      pdf.setGState(new (pdf as any).GState({ opacity: 1 }));

      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(cardX, cardY, cardSize, cardSize, raio, raio, "F");

      const pad = cardSize * 0.06;
      const tamQR = cardSize - pad * 2;
      const qrData = await QRCode.toDataURL(url, {
        errorCorrectionLevel: "M",
        margin: 0,
        width: 1000,
        color: { dark: "#1E3A8A", light: "#FFFFFF" },
      });
      pdf.addImage(qrData, "PNG", cardX + pad, cardY + pad, tamQR, tamQR, undefined, "FAST");

      // ID grande e legível abaixo do QR (negrito) + call-to-action
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(Math.max(14, w * 0.06));
      pdf.setTextColor(255, 255, 255);
      pdf.text(`#${p.qrcodeid}`, w / 2, cardY + cardSize + Math.max(6, w * 0.035), {
        align: "center",
      });

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(Math.max(8, w * 0.032));
      pdf.setTextColor(255, 255, 255);
      pdf.text("Escaneie para acessar", w / 2, h - margem * 0.6, { align: "center" });
    } else {
      // Minimal
      let topo = margem;
      if (opts.comTexto && p.nome) {
        const fonte = Math.max(10, Math.min(22, w * 0.06));
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(fonte);
        pdf.setTextColor(20, 20, 20);
        const linhas = pdf.splitTextToSize(p.nome, larguraUtil);
        pdf.text(linhas, w / 2, topo + fonte * 0.35, { align: "center" });
        topo += linhas.length * fonte * 0.5 + margem * 0.4;
      }

      const rodapeAlt = Math.max(18, h * 0.1);
      const espacoQR = h - topo - rodapeAlt - margem;
      const tamQR = Math.min(larguraUtil, espacoQR);
      const qrData = await QRCode.toDataURL(url, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 800,
        color: { dark: "#000000", light: "#FFFFFF" },
      });
      const qrX = (w - tamQR) / 2;
      const qrY = topo + (espacoQR - tamQR) / 2;
      pdf.addImage(qrData, "PNG", qrX, qrY, tamQR, tamQR, undefined, "FAST");

      // ID grande logo abaixo do QR (negrito) — legível para humanos
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(Math.max(14, w * 0.065));
      pdf.setTextColor(20, 20, 20);
      pdf.text(`#${p.qrcodeid}`, w / 2, qrY + tamQR + Math.max(6, w * 0.035), {
        align: "center",
      });

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(Math.max(7, w * 0.025));
      pdf.setTextColor(110, 110, 110);
      pdf.text(url, w / 2, h - margem * 0.6, { align: "center", maxWidth: larguraUtil });
    }
  }

  return pdf;
}

async function urlParaDataURL(url: string): Promise<string> {
  const res = await fetch(url);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function baixarBlob(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
