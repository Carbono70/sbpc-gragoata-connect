import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { BookOpen, Download, ExternalLink, Loader2, Printer } from "lucide-react";
import { MANUAIS } from "@/lib/manuais";
import { exportarManualPdf } from "@/lib/export-pdf";

type ManualEntry = { slug: string; titulo: string; resumo: string; rota: string };

const MANUAL_HOMOLOGADOR: ManualEntry = {
  slug: "homologador",
  titulo: "Manual do Homologador",
  resumo:
    "Como ativar o modo homologação, simular papéis e conduzir testes sem contaminar dados operacionais.",
  rota: "/homologacao/manual",
};

const TODOS: ManualEntry[] = [
  ...MANUAIS.map((m) => ({ slug: m.slug, titulo: m.titulo, resumo: m.resumo, rota: m.rota })),
  MANUAL_HOMOLOGADOR,
];

export function ManuaisAdmin() {
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, setGerando] = useState<string | null>(null);

  const urlImpressao = (rota: string, autoPrint = false) =>
    `${rota}${rota.includes("?") ? "&" : "?"}print=1${autoPrint ? "&autoPrint=1" : ""}`;

  const baixar = async (m: ManualEntry) => {
    setErro(null);
    setGerando(m.slug);
    try {
      await exportarManualPdf(m.rota, m.titulo);
    } catch (e) {
      console.error("[ManuaisAdmin] falha ao gerar PDF", e);
      setErro(
        `Não foi possível gerar o PDF do "${m.titulo}". Tente novamente ou abra o manual e use Ctrl+P → "Salvar como PDF".`,
      );
    } finally {
      setGerando(null);
    }
  };

  const imprimir = (m: ManualEntry) => {
    setErro(null);
    const janela = window.open(urlImpressao(m.rota, true), "_blank");
    if (!janela) {
      setErro(
        `Não foi possível abrir a impressão do "${m.titulo}". Permita pop-ups para este site ou abra o manual e use Ctrl+P.`,
      );
    } else {
      janela.focus();
    }
  };



  return (
    <section className="grid gap-4" aria-labelledby="manuais-admin-h">
      <header className="space-y-1">
        <h2 id="manuais-admin-h" className="text-lg font-semibold">
          Manuais do sistema
        </h2>
        <p className="text-sm text-muted-foreground">
          Todos os manuais dos papéis do aplicativo. Cada manual pode ser aberto para leitura ou
          baixado em PDF para distribuição off-line. Fora daqui, o link do manual aparece apenas
          dentro da página do próprio papel (monitor, motorista, centrais, etc.), para usuários
          logados.
        </p>
      </header>

      {erro ? (
        <div
          role="alert"
          className="rounded-md border-2 border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {erro}
        </div>
      ) : null}

      <ul className="grid gap-3 sm:grid-cols-2">
        {TODOS.map((m) => {
          return (
            <li
              key={m.slug}
              className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="flex items-start gap-2">
                <BookOpen className="mt-0.5 h-5 w-5 flex-none text-primary" aria-hidden />
                <div>
                  <p className="font-semibold text-foreground">{m.titulo}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{m.resumo}</p>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Link
                  to={m.rota}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-secondary"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden /> Abrir
                </Link>
                <button
                  type="button"
                  onClick={() => baixar(m)}
                  disabled={gerando !== null}
                  aria-busy={gerando === m.slug}
                  className="inline-flex items-center gap-1.5 rounded-md border border-primary bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {gerando === m.slug ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      Gerando…
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden />
                      Baixar PDF
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => imprimir(m)}
                  disabled={gerando !== null}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Printer className="h-4 w-4" aria-hidden />
                  Imprimir
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
