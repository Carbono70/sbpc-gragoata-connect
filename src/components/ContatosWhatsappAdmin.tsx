import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircle, Plus, Pencil, Trash2, Save, X } from "lucide-react";
import {
  atualizarContatoWhatsappEmergencia,
  criarContatoWhatsappEmergencia,
  listContatosWhatsappEmergencia,
  removerContatoWhatsappEmergencia,
} from "@/lib/whatsapp-emergencia.functions";
import {
  formatarNumeroWhatsapp,
  normalizarNumeroWhatsapp,
} from "@/lib/whatsapp-emergencia";

type Contato = {
  id: string;
  nome: string;
  numero: string;
  papel: string | null;
  ativo: boolean;
};

export function ContatosWhatsappAdmin() {
  const fnList = useServerFn(listContatosWhatsappEmergencia);
  const fnCriar = useServerFn(criarContatoWhatsappEmergencia);
  const fnAtualizar = useServerFn(atualizarContatoWhatsappEmergencia);
  const fnRemover = useServerFn(removerContatoWhatsappEmergencia);

  const [contatos, setContatos] = useState<Contato[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null); // id
  const [criando, setCriando] = useState(false);

  const recarregar = () => {
    setCarregando(true);
    fnList()
      .then((rows) => setContatos(rows as Contato[]))
      .catch((e) => setErro(String(e?.message ?? e)))
      .finally(() => setCarregando(false));
  };
  useEffect(() => {
    recarregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const criar = async (form: {
    nome: string;
    numero: string;
    papel: string;
    ativo: boolean;
  }) => {
    await fnCriar({
      data: {
        nome: form.nome,
        numero: form.numero,
        papel: form.papel || null,
        ativo: form.ativo,
      },
    });
    setCriando(false);
    recarregar();
  };
  const salvar = async (id: string, form: Partial<Contato>) => {
    await fnAtualizar({ data: { id, ...form } as any });
    setEditando(null);
    recarregar();
  };
  const remover = async (id: string) => {
    if (!confirm("Remover este contato?")) return;
    await fnRemover({ data: { id } });
    recarregar();
  };
  const alternarAtivo = async (c: Contato) => {
    await fnAtualizar({ data: { id: c.id, ativo: !c.ativo } });
    recarregar();
  };

  return (
    <section aria-labelledby="wpp-h" className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <MessageCircle
          size={22}
          strokeWidth={2.25}
          aria-hidden="true"
          className="text-primary"
        />
        <h2 id="wpp-h" className="text-lg font-semibold">
          Contatos WhatsApp — Central de Emergências
        </h2>
        <button
          type="button"
          onClick={() => setCriando(true)}
          className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground shadow hover:brightness-110"
        >
          <Plus size={16} aria-hidden="true" /> Novo contato
        </button>
      </div>
      <p className="text-sm text-muted-foreground">
        Contatos que aparecem no diálogo de envio de WhatsApp da Central de
        Emergências (para chamados de criança perdida). Inclua o código do país:
        ex.: 5521999990000.
      </p>

      {erro ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm">
          {erro}
        </div>
      ) : null}

      {criando ? (
        <FormularioContato
          onSalvar={criar}
          onCancelar={() => setCriando(false)}
        />
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="min-w-full text-sm">
          <thead className="bg-secondary/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Nome</th>
              <th className="px-3 py-2 text-left">Número</th>
              <th className="px-3 py-2 text-left">Papel</th>
              <th className="px-3 py-2 text-left">Ativo</th>
              <th className="px-3 py-2 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {carregando ? (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">
                  Carregando…
                </td>
              </tr>
            ) : contatos.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">
                  Nenhum contato cadastrado.
                </td>
              </tr>
            ) : (
              contatos.map((c) =>
                editando === c.id ? (
                  <tr key={c.id} className="border-t border-border align-top">
                    <td colSpan={5} className="p-0">
                      <FormularioContato
                        inicial={c}
                        onSalvar={(f) =>
                          salvar(c.id, {
                            nome: f.nome,
                            numero: f.numero,
                            papel: f.papel || null,
                            ativo: f.ativo,
                          })
                        }
                        onCancelar={() => setEditando(null)}
                      />
                    </td>
                  </tr>
                ) : (
                  <tr key={c.id} className="border-t border-border">
                    <td className="px-3 py-2 font-medium">{c.nome}</td>
                    <td className="px-3 py-2 font-mono tabular-nums">
                      {formatarNumeroWhatsapp(c.numero)}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {c.papel ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => alternarAtivo(c)}
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                          c.ativo
                            ? "bg-success/20 text-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {c.ativo ? "Ativo" : "Inativo"}
                      </button>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditando(c.id)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs hover:bg-secondary"
                        >
                          <Pencil size={14} aria-hidden="true" /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => remover(c.id)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-destructive/40 bg-destructive/5 px-2 py-1 text-xs text-foreground hover:bg-destructive/10"
                        >
                          <Trash2 size={14} aria-hidden="true" /> Remover
                        </button>
                      </div>
                    </td>
                  </tr>
                ),
              )
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function FormularioContato({
  inicial,
  onSalvar,
  onCancelar,
}: {
  inicial?: Contato;
  onSalvar: (v: {
    nome: string;
    numero: string;
    papel: string;
    ativo: boolean;
  }) => Promise<void>;
  onCancelar: () => void;
}) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [numero, setNumero] = useState(inicial?.numero ?? "");
  const [papel, setPapel] = useState(inicial?.papel ?? "");
  const [ativo, setAtivo] = useState(inicial?.ativo ?? true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = normalizarNumeroWhatsapp(numero);
    if (nome.trim().length < 1) {
      setErro("Informe o nome.");
      return;
    }
    if (num.length < 10) {
      setErro("Número inválido. Inclua o código do país (ex.: 5521999990000).");
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await onSalvar({ nome: nome.trim(), numero: num, papel: papel.trim(), ativo });
    } catch (e: any) {
      setErro(String(e?.message ?? e));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="grid gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-3 sm:grid-cols-2"
    >
      <label className="grid gap-1 text-xs">
        <span className="font-medium">Nome</span>
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          className="min-h-10 rounded-lg border border-input bg-card px-2 py-1.5 text-sm"
          required
        />
      </label>
      <label className="grid gap-1 text-xs">
        <span className="font-medium">Número (com código do país)</span>
        <input
          value={numero}
          onChange={(e) => setNumero(e.target.value)}
          placeholder="Ex.: 5521999990000"
          className="min-h-10 rounded-lg border border-input bg-card px-2 py-1.5 text-sm font-mono"
          required
        />
      </label>
      <label className="grid gap-1 text-xs">
        <span className="font-medium">Papel (opcional)</span>
        <input
          value={papel}
          onChange={(e) => setPapel(e.target.value)}
          placeholder="Ex.: Brigada 1, Coordenação"
          className="min-h-10 rounded-lg border border-input bg-card px-2 py-1.5 text-sm"
        />
      </label>
      <label className="mt-2 inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={ativo}
          onChange={(e) => setAtivo(e.target.checked)}
        />
        Ativo
      </label>
      {erro ? (
        <p className="sm:col-span-2 text-xs text-destructive">{erro}</p>
      ) : null}
      <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancelar}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
        >
          <X size={14} aria-hidden="true" /> Cancelar
        </button>
        <button
          type="submit"
          disabled={salvando}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
        >
          <Save size={14} aria-hidden="true" /> {salvando ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </form>
  );
}
