import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RefreshCw, Trash2, Eye } from "lucide-react";
import {
  listarFotosCriancaPerdida,
  removerFotoCriancaPerdida,
  getCriancaFotoUrlAdmin,
  type FotoCriancaAdminItem,
} from "@/lib/crianca-foto.functions";

function formatarBytes(n: number | null): string {
  if (n == null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function formatarData(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  } catch {
    return iso;
  }
}

export function CriancaFotosAdmin() {
  const fnListar = useServerFn(listarFotosCriancaPerdida);
  const fnRemover = useServerFn(removerFotoCriancaPerdida);
  const fnVer = useServerFn(getCriancaFotoUrlAdmin);
  const [itens, setItens] = useState<FotoCriancaAdminItem[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [removendo, setRemovendo] = useState<string | null>(null);

  const carregar = async () => {
    setCarregando(true);
    setErro(null);
    try {
      const rows = await fnListar();
      setItens(rows);
    } catch (e) {
      setErro(String((e as Error)?.message ?? e));
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remover = async (item: FotoCriancaAdminItem) => {
    const chave = `${item.protocolo}/${item.arquivo}`;
    if (
      !confirm(
        `Remover DEFINITIVAMENTE a foto do protocolo ${item.protocolo}?\n\nArquivo: ${item.arquivo}\n\nEsta ação não pode ser desfeita.`,
      )
    )
      return;
    setRemovendo(chave);
    try {
      await fnRemover({ data: { protocolo: item.protocolo, arquivo: item.arquivo } });
      setItens((prev) => prev.filter((i) => !(i.protocolo === item.protocolo && i.arquivo === item.arquivo)));
    } catch (e) {
      alert(`Erro ao remover: ${(e as Error)?.message ?? e}`);
    } finally {
      setRemovendo(null);
    }
  };

  const ver = async (item: FotoCriancaAdminItem) => {
    try {
      const r = await fnVer({ data: { protocolo: item.protocolo } });
      if (r?.url) window.open(r.url, "_blank", "noopener");
      else alert("Foto não encontrada.");
    } catch (e) {
      alert(`Erro ao gerar link: ${(e as Error)?.message ?? e}`);
    }
  };

  return (
    <section className="grid gap-4" aria-labelledby="fotos-h">
      <div className="flex items-center gap-3">
        <h2 id="fotos-h" className="text-lg font-semibold">
          Fotos de criança perdida
        </h2>
        <button
          type="button"
          onClick={() => void carregar()}
          className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium hover:bg-secondary"
          disabled={carregando}
        >
          {carregando ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          Atualizar
        </button>
      </div>

      <p className="text-sm text-muted-foreground">
        Fotos enviadas nas solicitações de criança perdida. O link público
        expira automaticamente ao encerrar o chamado ou à meia-noite (horário
        de Brasília). A foto continua armazenada até ser removida
        definitivamente aqui.
      </p>

      {erro ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {erro}
        </div>
      ) : null}

      {carregando && itens.length === 0 ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : itens.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma foto armazenada.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left">
              <tr>
                <th className="p-2">Protocolo</th>
                <th className="p-2">Arquivo</th>
                <th className="p-2">Tamanho</th>
                <th className="p-2">Status</th>
                <th className="p-2">Criada em</th>
                <th className="p-2">Atualizada em</th>
                <th className="p-2 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((item) => {
                const chave = `${item.protocolo}/${item.arquivo}`;
                return (
                  <tr key={chave} className="border-t border-border">
                    <td className="p-2 font-mono text-xs">{item.protocolo}</td>
                    <td className="p-2 font-mono text-xs">{item.arquivo}</td>
                    <td className="p-2 text-xs">{formatarBytes(item.tamanho)}</td>
                    <td className="p-2 text-xs">{item.status ?? "—"}</td>
                    <td className="p-2 text-xs">{formatarData(item.criadaEm)}</td>
                    <td className="p-2 text-xs">{formatarData(item.atualizadoEm)}</td>
                    <td className="p-2 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => void ver(item)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs hover:bg-secondary"
                          title="Abrir link temporário (30 min)"
                        >
                          <Eye size={14} /> Ver
                        </button>
                        <button
                          type="button"
                          onClick={() => void remover(item)}
                          disabled={removendo === chave}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50"
                        >
                          {removendo === chave ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          Remover
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
