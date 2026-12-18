// Links públicos temporários para chamados de emergência médica.
//
// Regras (definidas com o cliente):
// - Somente chamados do tipo `emergencia` podem ter link público.
// - O link usa um token aleatório (nunca o protocolo) e expira depois de
//   `link_publico_min` minutos (configurável pelo admin; default 60).
// - Ao expirar, a página pública não mostra nada; o operador pode reabilitar
//   (renova o prazo mantendo o mesmo endereço) ou revogar imediatamente.
// - O link também deixa de valer quando o chamado é encerrado.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const STATUS_ENCERRADOS = new Set(["concluido", "cancelada", "encaminhada"]);

export type LinkChamado = {
  protocolo: string;
  token: string;
  expiraEm: string;
  revogadoEm: string | null;
};

async function ensureCentralEmergencia(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("is_central_emergencia", {
    _user_id: ctx.userId,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Acesso negado: somente a Central de Emergências");
}

function novoToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function validadeMinutos(supabaseAdmin: any): Promise<number> {
  const { data } = await supabaseAdmin
    .from("configuracoes_central")
    .select("link_publico_min")
    .eq("central", "emergencia")
    .maybeSingle();
  const min = Number((data as any)?.link_publico_min ?? 60);
  if (!Number.isFinite(min) || min < 1) return 60;
  return Math.min(Math.round(min), 24 * 60);
}

// -------------------- LISTAR (central) --------------------
export const listLinksChamados = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LinkChamado[]> => {
    await ensureCentralEmergencia(context as any);
    const { supabase } = context as any;
    const { data, error } = await supabase
      .from("chamado_links")
      .select("protocolo, token, expira_em, revogado_em")
      .order("criada_em", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({
      protocolo: r.protocolo,
      token: r.token,
      expiraEm: r.expira_em,
      revogadoEm: r.revogado_em,
    }));
  });

// -------------------- GERAR / REABILITAR --------------------
export const gerarLinkChamado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { protocolo: string }) =>
    z.object({ protocolo: z.string().trim().min(3).max(40) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<LinkChamado> => {
    await ensureCentralEmergencia(context as any);
    const { userId } = context as any;
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const { data: sol, error: solErr } = await supabaseAdmin
      .from("solicitacoes")
      .select("protocolo, tipo, status")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (solErr) throw new Error(solErr.message);
    if (!sol) throw new Error("Chamado não encontrado");
    if (sol.tipo !== "emergencia") {
      throw new Error("Link público disponível apenas para emergência médica");
    }
    if (STATUS_ENCERRADOS.has(String(sol.status))) {
      throw new Error("Chamado encerrado: o link não pode ser gerado");
    }

    const minutos = await validadeMinutos(supabaseAdmin);
    const expiraEm = new Date(Date.now() + minutos * 60_000).toISOString();

    const { data: existente } = await supabaseAdmin
      .from("chamado_links")
      .select("id, token")
      .eq("protocolo", data.protocolo)
      .maybeSingle();

    if (existente) {
      const { error } = await supabaseAdmin
        .from("chamado_links")
        .update({ expira_em: expiraEm, revogado_em: null, criado_por: userId } as never)
        .eq("id", (existente as any).id);
      if (error) throw new Error(error.message);
      return {
        protocolo: data.protocolo,
        token: (existente as any).token,
        expiraEm,
        revogadoEm: null,
      };
    }

    const token = novoToken();
    const { error } = await supabaseAdmin.from("chamado_links").insert({
      token,
      protocolo: data.protocolo,
      expira_em: expiraEm,
      criado_por: userId,
    } as never);
    if (error) throw new Error(error.message);
    return { protocolo: data.protocolo, token, expiraEm, revogadoEm: null };
  });

// -------------------- REVOGAR --------------------
export const revogarLinkChamado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { protocolo: string }) =>
    z.object({ protocolo: z.string().trim().min(3).max(40) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await ensureCentralEmergencia(context as any);
    const { supabase } = context as any;
    const { error } = await supabase
      .from("chamado_links")
      .update({ revogado_em: new Date().toISOString() } as never)
      .eq("protocolo", data.protocolo);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// -------------------- PÚBLICA (por token) --------------------
export type ChamadoPublico = {
  protocolo: string;
  tipo: string;
  status: string;
  prioridade: string;
  nomeUsuario: string | null;
  contato: string | null;
  origemLocalId: string | null;
  origemDescricao: string | null;
  origemLat: number | null;
  origemLng: number | null;
  origemTipo: string | null;
  origemMarcadaLat: number | null;
  origemMarcadaLng: number | null;
  necessidades: string[];
  observacoes: string | null;
  criadaEm: string | null;
  historico: { em: number; status: string; por?: string; motivo?: string }[];
  expiraEm: string;
};

export const getChamadoPorToken = createServerFn({ method: "GET" })
  .inputValidator((data: { token: string }) =>
    z.object({ token: z.string().trim().min(10).max(100) }).parse(data),
  )
  .handler(async ({ data }): Promise<ChamadoPublico | null> => {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data: link } = await supabaseAdmin
      .from("chamado_links")
      .select("protocolo, expira_em, revogado_em")
      .eq("token", data.token)
      .maybeSingle();
    if (!link) return null;
    if ((link as any).revogado_em) return null;
    if (Date.parse((link as any).expira_em) <= Date.now()) return null;

    const { data: s } = await supabaseAdmin
      .from("solicitacoes")
      .select(
        "protocolo, tipo, status, prioridade, nome_usuario, contato, origem_local_id, origem_descricao, origem_lat, origem_lng, origem_tipo, origem_marcada_lat, origem_marcada_lng, necessidades, observacoes, criada_em, historico",
      )
      .eq("protocolo", (link as any).protocolo)
      .maybeSingle();
    if (!s) return null;
    if (s.tipo !== "emergencia") return null;
    if (STATUS_ENCERRADOS.has(String(s.status))) return null;

    return {
      protocolo: s.protocolo as string,
      tipo: s.tipo as string,
      status: s.status as string,
      prioridade: (s.prioridade as string) ?? "normal",
      nomeUsuario: (s.nome_usuario as string) ?? null,
      contato: (s.contato as string) ?? null,
      origemLocalId: (s.origem_local_id as string) ?? null,
      origemDescricao: (s.origem_descricao as string) ?? null,
      origemLat: (s.origem_lat as number) ?? null,
      origemLng: (s.origem_lng as number) ?? null,
      origemTipo: (s.origem_tipo as string) ?? null,
      origemMarcadaLat: (s.origem_marcada_lat as number) ?? null,
      origemMarcadaLng: (s.origem_marcada_lng as number) ?? null,
      necessidades: (s.necessidades as string[]) ?? [],
      observacoes: (s.observacoes as string) ?? null,
      criadaEm: (s.criada_em as string) ?? null,
      historico: Array.isArray(s.historico) ? (s.historico as any) : [],
      expiraEm: (link as any).expira_em,
    };
  });
