import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getPontoEncontroUrl } from "@/lib/ponto-encontro.functions";

const BUCKET = "configuracoes-publicas";
const PATH = "ponto-encontro.jpg";
const MAX_BYTES = 5 * 1024 * 1024;

async function carregarUrl(): Promise<string | null> {
  const signedUrl = await getPontoEncontroUrl();
  if (!signedUrl) return null;
  return `${signedUrl}&t=${Date.now()}`;
}

export function PontoEncontroAdmin() {
  const [url, setUrl] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    carregarUrl()
      .then((u) => vivo && setUrl(u))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, []);

  const onPick = async (file: File | null) => {
    setErro(null);
    setMsg(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErro("Envie uma imagem (JPG, PNG ou WEBP).");
      return;
    }
    if (file.size > MAX_BYTES) {
      setErro("A imagem deve ter no máximo 5 MB.");
      return;
    }
    setEnviando(true);
    try {
      const { error } = await supabase.storage.from(BUCKET).upload(PATH, file, {
        contentType: file.type,
        upsert: true,
        cacheControl: "60",
      });
      if (error) throw error;
      const nova = await carregarUrl();
      setUrl(nova);
      setMsg("Imagem atualizada.");
    } catch (e: any) {
      setErro(String(e?.message ?? e));
    } finally {
      setEnviando(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <section aria-labelledby="ponto-h" className="grid gap-4">
      <header>
        <h2 id="ponto-h" className="flex items-center gap-2 text-lg font-semibold">
          <MapPin size={18} aria-hidden="true" /> Imagem do Ponto de Encontro
        </h2>
        <p className="text-sm text-muted-foreground">
          Exibida na tela de acompanhamento de solicitações de criança perdida,
          logo abaixo da instrução para o responsável se dirigir ao ponto de
          encontro (estacionamento em frente aos blocos F, G e H).
        </p>
      </header>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        {carregando ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            Carregando…
          </p>
        ) : url ? (
          <div className="grid gap-3">
            <img
              src={url}
              alt="Ponto de encontro cadastrado"
              className="max-h-96 w-full rounded-xl border border-border object-contain bg-secondary/30"
            />
            <p className="text-xs text-muted-foreground">
              Esta é a imagem atualmente exibida aos responsáveis.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nenhuma imagem cadastrada. Faça o upload abaixo.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => void onPick(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={enviando}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {enviando ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Upload size={14} aria-hidden="true" />
            )}
            {url ? "Substituir imagem" : "Enviar imagem"}
          </button>
          {msg ? <span className="text-xs text-muted-foreground">{msg}</span> : null}
          {erro ? <span className="text-xs text-destructive">{erro}</span> : null}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Formatos aceitos: JPG, PNG ou WEBP. Tamanho máximo: 5 MB.
        </p>
      </div>
    </section>
  );
}

// Utilitário exportado — usado pela página de solicitação para exibir a imagem.
export async function obterUrlPontoEncontro(): Promise<string | null> {
  return carregarUrl();
}
