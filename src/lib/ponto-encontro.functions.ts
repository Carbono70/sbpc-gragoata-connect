// Imagem do ponto de encontro (bucket privado "configuracoes-publicas").
// O acesso direto ao bucket é restrito a administradores; o público recebe
// apenas um link temporário para este único arquivo fixo.
import { createServerFn } from "@tanstack/react-start";

const BUCKET = "configuracoes-publicas";
const PATH = "ponto-encontro.jpg";

export const getPontoEncontroUrl = createServerFn({ method: "GET" }).handler(
  async (): Promise<string | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrl(PATH, 60 * 60);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  },
);
