// Server functions relacionadas à foto de criança perdida.
//
// Regras (definidas com o cliente):
// - O link público (por protocolo) só é gerado se o chamado ainda está
//   ativo E ainda é a mesma data (fuso America/Sao_Paulo, BRT UTC-3, sem DST)
//   em que foi criado. Após meia-noite BRT ou após o encerramento (concluido,
//   cancelada, encaminhada), o link deixa de ser servido.
// - TTL curto (10 min) na URL assinada para reduzir vazamento por reuso.
// - Central/admin autenticados ainda podem ver via `getCriancaFotoUrlAdmin`.
// - A foto NÃO é removida automaticamente do bucket. Um admin remove
//   manualmente via `listarFotosCriancaPerdida` / `removerFotoCriancaPerdida`.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const STATUS_ENCERRADOS = new Set(["concluido", "cancelada", "encaminhada"]);

// YYYY-MM-DD no fuso BRT (UTC-3, sem DST).
function dataBRT(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const brt = new Date(d.getTime() - 3 * 60 * 60 * 1000);
  return brt.toISOString().slice(0, 10);
}

type SupabaseAdminClient = typeof import("@/integrations/supabase/client.server")["supabaseAdmin"];

async function primeiroArquivo(supabaseAdmin: SupabaseAdminClient, protocolo: string) {
  const { data: files, error } = await supabaseAdmin.storage
    .from("crianca-perdida-fotos")
    .list(protocolo, { limit: 5, sortBy: { column: "name", order: "asc" } });
  if (error) throw new Error(error.message);
  return files?.find((f: { name: string }) => f.name && !f.name.startsWith(".")) ?? null;
}

// -------------------- PÚBLICA (por protocolo) --------------------
export const getCriancaFotoUrl = createServerFn({ method: "GET" })
  .inputValidator((data: { protocolo: string }) =>
    z.object({ protocolo: z.string().trim().min(3).max(40) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: sol, error: solErr } = await supabaseAdmin
      .from("solicitacoes")
      .select("protocolo, tipo, status, criada_em")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (solErr) throw new Error(solErr.message);
    if (!sol || sol.tipo !== "crianca_perdida") return null;

    // Chamado encerrado → link não é mais servido publicamente.
    if (STATUS_ENCERRADOS.has(String(sol.status))) return null;

    // Passou da meia-noite BRT do dia da criação → link expira.
    const hojeBRT = dataBRT(new Date());
    const criadaBRT = dataBRT(sol.criada_em as string);
    if (hojeBRT !== criadaBRT) return null;

    const first = await primeiroArquivo(supabaseAdmin, data.protocolo);
    if (!first) return null;

    const path = `${data.protocolo}/${first.name}`;
    const { data: signed, error: sigErr } = await supabaseAdmin.storage
      .from("crianca-perdida-fotos")
      .createSignedUrl(path, 60 * 10); // 10 min
    if (sigErr) throw new Error(sigErr.message);
    return { url: signed.signedUrl, nome: first.name };
  });

// -------------------- CENTRAL/ADMIN (autenticado) --------------------
// Devolve a URL mesmo após encerramento ou virada de dia, para operadores
// da central ou admins revisitarem em auditoria. TTL de 30 min.
export const getCriancaFotoUrlAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { protocolo: string }) =>
    z.object({ protocolo: z.string().trim().min(3).max(40) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    // Só central de emergência ou admin (has_role via RLS-aware client).
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const { data: isSuper } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "super",
    });
    const { data: isOpEmerg } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "operador_emergencia",
    });
    const { data: isCoordEmerg } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "coordenador_emergencia",
    });
    const { data: isOpCentral } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "operador_central",
    });
    const { data: isCoordCentral } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "coordenador_central",
    });
    const permitido =
      isAdmin || isSuper || isOpEmerg || isCoordEmerg || isOpCentral || isCoordCentral;
    if (!permitido) throw new Error("Sem permissão");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const first = await primeiroArquivo(supabaseAdmin, data.protocolo);
    if (!first) return null;

    const path = `${data.protocolo}/${first.name}`;
    const { data: signed, error: sigErr } = await supabaseAdmin.storage
      .from("crianca-perdida-fotos")
      .createSignedUrl(path, 60 * 30);
    if (sigErr) throw new Error(sigErr.message);
    return { url: signed.signedUrl, nome: first.name };
  });

// -------------------- ADMIN — LISTAR --------------------
export type FotoCriancaAdminItem = {
  protocolo: string;
  arquivo: string;
  atualizadoEm: string | null;
  tamanho: number | null;
  tipoMime: string | null;
  status: string | null;
  criadaEm: string | null;
};

export const listarFotosCriancaPerdida = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FotoCriancaAdminItem[]> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const { data: isSuper } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "super",
    });
    if (!isAdmin && !isSuper) throw new Error("Sem permissão");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pastas, error: e1 } = await supabaseAdmin.storage
      .from("crianca-perdida-fotos")
      .list("", { limit: 1000, sortBy: { column: "name", order: "asc" } });
    if (e1) throw new Error(e1.message);

    const itens: FotoCriancaAdminItem[] = [];
    for (const pasta of pastas ?? []) {
      // No Supabase Storage, "pastas" aparecem como entradas sem metadata.
      if (!pasta.name || pasta.name.startsWith(".")) continue;
      const { data: files, error: e2 } = await supabaseAdmin.storage
        .from("crianca-perdida-fotos")
        .list(pasta.name, { limit: 10, sortBy: { column: "name", order: "asc" } });
      if (e2) continue;
      for (const f of files ?? []) {
        if (!f.name || f.name.startsWith(".")) continue;
        itens.push({
          protocolo: pasta.name,
          arquivo: f.name,
          atualizadoEm: f.updated_at ?? f.created_at ?? null,
          tamanho: (f.metadata as { size?: number } | null)?.size ?? null,
          tipoMime: (f.metadata as { mimetype?: string } | null)?.mimetype ?? null,
          status: null,
          criadaEm: null,
        });
      }
    }

    // Enriquecer com status/criada_em da solicitação (uma query só).
    const protocolos = Array.from(new Set(itens.map((i) => i.protocolo)));
    if (protocolos.length > 0) {
      const { data: sols } = await supabaseAdmin
        .from("solicitacoes")
        .select("protocolo, status, criada_em")
        .in("protocolo", protocolos);
      const map = new Map(
        (sols ?? []).map((s) => [
          s.protocolo,
          { status: s.status as string, criadaEm: s.criada_em as string },
        ]),
      );
      for (const item of itens) {
        const meta = map.get(item.protocolo);
        if (meta) {
          item.status = meta.status;
          item.criadaEm = meta.criadaEm;
        }
      }
    }

    itens.sort((a, b) => {
      const ta = a.atualizadoEm ? Date.parse(a.atualizadoEm) : 0;
      const tb = b.atualizadoEm ? Date.parse(b.atualizadoEm) : 0;
      return tb - ta;
    });
    return itens;
  });

// -------------------- ADMIN — REMOVER --------------------
export const removerFotoCriancaPerdida = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { protocolo: string; arquivo: string }) =>
    z
      .object({
        protocolo: z.string().trim().min(3).max(40),
        arquivo: z.string().trim().min(1).max(200),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const { data: isSuper } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "super",
    });
    if (!isAdmin && !isSuper) throw new Error("Sem permissão");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${data.protocolo}/${data.arquivo}`;
    const { error } = await supabaseAdmin.storage
      .from("crianca-perdida-fotos")
      .remove([path]);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
