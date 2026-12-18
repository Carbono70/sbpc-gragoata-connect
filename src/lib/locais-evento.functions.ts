// Server functions para o CRUD de locais do evento e tipos de local.
// Leitura pública (RLS já permite anon SELECT) — estas funções servem
// para operações privilegiadas do painel admin.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function ensureAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("is_admin_like", {
    _user_id: ctx.userId,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Acesso negado: somente administradores.");
}

const pontoSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

const geometriaSchema = z.array(pontoSchema).max(200);

// ------------ TIPOS DE LOCAL ------------

export const criarTipoLocal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        slug: z
          .string()
          .trim()
          .min(2)
          .max(60)
          .regex(/^[a-z0-9_]+$/, "Use apenas letras minúsculas, números e underscore."),
        label: z.string().trim().min(1).max(120),
        icone: z.string().trim().max(60).optional().nullable(),
        cor: z.string().trim().max(20).optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as any);
    const { supabase } = context as any;
    const { data: row, error } = await supabase
      .from("tipos_local")
      .insert({
        slug: data.slug,
        label: data.label,
        icone: data.icone ?? null,
        cor: data.cor ?? null,
      } as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const atualizarTipoLocal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        slug: z
          .string()
          .trim()
          .min(2)
          .max(60)
          .regex(/^[a-z0-9_]+$/)
          .optional(),
        label: z.string().trim().min(1).max(120).optional(),
        icone: z.string().trim().max(60).nullable().optional(),
        cor: z.string().trim().max(20).nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as any);
    const { supabase } = context as any;
    const patch: Record<string, unknown> = {};
    if (data.slug !== undefined) patch.slug = data.slug;
    if (data.label !== undefined) patch.label = data.label;
    if (data.icone !== undefined) patch.icone = data.icone;
    if (data.cor !== undefined) patch.cor = data.cor;
    const { error } = await supabase
      .from("tipos_local")
      .update(patch as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removerTipoLocal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().uuid() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as any);
    const { supabase } = context as any;
    // Bloqueia remoção se houver locais vinculados.
    const { count, error: countErr } = await supabase
      .from("locais_evento_tipos")
      .select("*", { count: "exact", head: true })
      .eq("tipo_id", data.id);
    if (countErr) throw new Error(countErr.message);
    if ((count ?? 0) > 0) {
      throw new Error(
        `Este tipo ainda está vinculado a ${count} local(is). Remova os vínculos antes de excluir.`,
      );
    }
    const { error } = await supabase.from("tipos_local").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ------------ LOCAIS DO EVENTO ------------

const localInputBase = {
  nome: z.string().trim().min(1).max(200),
  sigla: z.string().trim().max(40).nullable().optional(),
  numero_mapa: z.string().trim().max(20).nullable().optional(),
  localizacao_texto: z.string().trim().max(200).nullable().optional(),
  observacoes: z.string().trim().max(2000).nullable().optional(),
  referencia: z.string().trim().max(200).nullable().optional(),
  acessibilidade: z.string().trim().max(500).nullable().optional(),
  geometria: geometriaSchema.optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  ponto_embarque_id: z.string().uuid().nullable().optional(),
  ativo: z.boolean().optional(),
  listar_em_transporte: z.boolean().optional(),
  tipos: z.array(z.string().uuid()).max(20).optional(),
};


async function replaceTipos(
  supabase: any,
  localId: string,
  tiposIds: string[],
) {
  const del = await supabase
    .from("locais_evento_tipos")
    .delete()
    .eq("local_id", localId);
  if (del.error) throw new Error(del.error.message);
  if (tiposIds.length === 0) return;
  const rows = tiposIds.map((tipo_id) => ({ local_id: localId, tipo_id }));
  const ins = await supabase
    .from("locais_evento_tipos")
    .insert(rows as never);
  if (ins.error) throw new Error(ins.error.message);
}

export const criarLocalEvento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object(localInputBase).parse(data))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as any);
    const { supabase } = context as any;
    const { tipos, ...rest } = data;
    const payload: Record<string, unknown> = {
      nome: rest.nome,
      sigla: rest.sigla ?? null,
      numero_mapa: rest.numero_mapa ?? null,
      localizacao_texto: rest.localizacao_texto ?? null,
      observacoes: rest.observacoes ?? null,
      referencia: rest.referencia ?? null,
      acessibilidade: rest.acessibilidade ?? null,
      geometria: rest.geometria ?? [],
      latitude: rest.latitude ?? null,
      longitude: rest.longitude ?? null,
      ponto_embarque_id: rest.ponto_embarque_id ?? null,
      ativo: rest.ativo ?? true,
      listar_em_transporte: rest.listar_em_transporte ?? false,
    };

    const { data: row, error } = await supabase
      .from("locais_evento")
      .insert(payload as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    if (tipos && tipos.length > 0) {
      await replaceTipos(supabase, row.id, tipos);
    }
    return row;
  });

export const atualizarLocalEvento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ id: z.string().uuid(), ...localInputBase })
      .partial({ nome: true })
      .refine((v) => v.id, { message: "id obrigatório" })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as any);
    const { supabase } = context as any;
    const { id, tipos, ...rest } = data as any;
    const patch: Record<string, unknown> = {};
    for (const key of [
      "nome",
      "sigla",
      "numero_mapa",
      "localizacao_texto",
      "observacoes",
      "referencia",
      "acessibilidade",
      "geometria",
      "latitude",
      "longitude",
      "ponto_embarque_id",
      "ativo",
      "listar_em_transporte",
    ] as const) {

      if (rest[key] !== undefined) patch[key] = rest[key];
    }
    if (Object.keys(patch).length > 0) {
      const { error } = await supabase
        .from("locais_evento")
        .update(patch as never)
        .eq("id", id);
      if (error) throw new Error(error.message);
    }
    if (Array.isArray(tipos)) {
      await replaceTipos(supabase, id, tipos);
    }
    return { ok: true };
  });

export const removerLocalEvento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().uuid() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as any);
    const { supabase } = context as any;
    const { error } = await supabase
      .from("locais_evento")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ------------ CRIAÇÃO RÁPIDA (admin OU operador de QR code) ------------
// Usado pelo formulário /qrcodes quando o operador escolhe "Outro" no
// seletor de local relacionado. Aceita apenas nome + tipo opcional.
async function ensureAdminOrQrOperador(ctx: { supabase: any; userId: string }) {
  const { data: isAdmin } = await ctx.supabase.rpc("is_admin_like", {
    _user_id: ctx.userId,
  });
  if (isAdmin) return;
  const { data: rows } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId)
    .eq("role", "qrcode_operador");
  if (!rows || rows.length === 0) {
    throw new Error("Acesso negado: sem permissão para cadastrar locais.");
  }
}

export const criarLocalRapido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        nome: z.string().trim().min(1).max(200),
        tipo_id: z.string().uuid().nullable().optional(),
        localizacao_texto: z.string().trim().max(200).nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdminOrQrOperador(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("locais_evento")
      .insert({
        nome: data.nome,
        localizacao_texto: data.localizacao_texto ?? null,
        geometria: [],
        ativo: true,
      } as never)
      .select("id, nome")
      .single();
    if (error) throw new Error(error.message);
    if (data.tipo_id) {
      const ins = await supabaseAdmin
        .from("locais_evento_tipos")
        .insert({ local_id: row.id, tipo_id: data.tipo_id } as never);
      if (ins.error) throw new Error(ins.error.message);
    }
    return { id: row.id as string, nome: row.nome as string };
  });
