// Server functions de pontos de instalação de QR codes.
// - resolveQrPonto: pública (sem auth) — usada quando alguém abre /?qrcodeid=...
// - list/upsert/delete: apenas admin (is_admin_like).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type QrPonto = {
  qrcodeid: number;
  nome: string | null;
  local_id: string | null;
  descricao: string | null;
  lat: number | null;
  lng: number | null;
  precisao_metros: number | null;
  ativo: boolean;
  impresso_em: string | null;
  criada_em: string;
  atualizada_em: string;
};

export type QrPontoPublico = {
  qrcodeid: number;
  nome: string | null;
  local_id: string | null;
  descricao: string | null;
  lat: number | null;
  lng: number | null;
};

async function ensureAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("is_admin_like", {
    _user_id: ctx.userId,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Acesso negado: somente administradores");
}

// Permite admin_like OU papel dedicado "qrcode_operador"
async function ensureQrCodeManager(ctx: { supabase: any; userId: string }) {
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
    throw new Error("Acesso negado: sem permissão para gerenciar QR codes");
  }
}


// ============= Pública: resolver QR ao abrir a URL =============
export const resolveQrPonto = createServerFn({ method: "POST" })
  .inputValidator((data: { qrcodeid: number }) =>
    z.object({ qrcodeid: z.number().int().positive() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
    );
    const { data: row, error } = await supabase
      .from("qr_pontos")
      .select("qrcodeid, nome, local_id, descricao, lat, lng, ativo")
      .eq("qrcodeid", data.qrcodeid)
      .eq("ativo", true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    // Registros em branco existem apenas como reserva para impressão: sem
    // nome, local vinculado ou coordenadas, o ponto ainda não foi cadastrado.
    const semCadastro =
      !((row.nome as string | null) ?? "").trim() &&
      !row.local_id &&
      row.lat === null &&
      row.lng === null;
    if (semCadastro) return null;
    return {

      qrcodeid: row.qrcodeid as number,
      nome: row.nome as string | null,
      local_id: row.local_id as string | null,
      descricao: row.descricao as string | null,
      lat: row.lat as number | null,
      lng: row.lng as number | null,
    } satisfies QrPontoPublico;
  });

// ============= Admin =============
export const listQrPontos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureQrCodeManager(context as any);
    const { supabase } = context as any;
    const { data, error } = await supabase
      .from("qr_pontos")
      .select("*")
      .order("qrcodeid", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as QrPonto[];
  });


const upsertSchema = z.object({
  qrcodeid: z.number().int().positive().optional(),
  nome: z.string().trim().max(200).nullable().optional(),
  local_id: z.string().trim().max(120).nullable().optional(),
  descricao: z.string().trim().max(1000).nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  precisao_metros: z.number().min(0).nullable().optional(),
  ativo: z.boolean().optional(),
});

export const upsertQrPonto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: z.input<typeof upsertSchema>) => upsertSchema.parse(data))
  .handler(async ({ context, data }) => {
    await ensureQrCodeManager(context as any);

    const { supabase } = context as any;
    const payload: Record<string, unknown> = {
      nome: data.nome ?? null,
      local_id: data.local_id ?? null,
      descricao: data.descricao ?? null,
      lat: data.lat ?? null,
      lng: data.lng ?? null,
      precisao_metros: data.precisao_metros ?? null,
    };
    if (typeof data.ativo === "boolean") payload.ativo = data.ativo;

    if (data.qrcodeid) {
      // Upsert por qrcodeid: se já existe → atualiza; senão → insere com o ID pedido.
      const { data: existente } = await supabase
        .from("qr_pontos")
        .select("qrcodeid")
        .eq("qrcodeid", data.qrcodeid)
        .maybeSingle();
      if (existente) {
        const { data: row, error } = await supabase
          .from("qr_pontos")
          .update(payload)
          .eq("qrcodeid", data.qrcodeid)
          .select("*")
          .single();
        if (error) throw new Error(error.message);
        return row as QrPonto;
      }
      const { data: row, error } = await supabase
        .from("qr_pontos")
        .insert({ ...payload, qrcodeid: data.qrcodeid })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return row as QrPonto;
    }
    const { data: row, error } = await supabase
      .from("qr_pontos")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as QrPonto;
  });


export const deleteQrPonto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { qrcodeid: number }) =>
    z.object({ qrcodeid: z.number().int().positive() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureQrCodeManager(context as any);

    const { supabase } = context as any;
    const { error } = await supabase
      .from("qr_pontos")
      .delete()
      .eq("qrcodeid", data.qrcodeid);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Bulk insert (importação CSV)
const bulkSchema = z.object({
  pontos: z
    .array(
      z.object({
        nome: z.string().trim().min(1).max(200),
        local_id: z.string().trim().max(120).nullable().optional(),
        descricao: z.string().trim().max(1000).nullable().optional(),
        lat: z.number().min(-90).max(90).nullable().optional(),
        lng: z.number().min(-180).max(180).nullable().optional(),
      }),
    )
    .min(1)
    .max(500),
});

export const bulkInsertQrPontos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: z.input<typeof bulkSchema>) => bulkSchema.parse(data))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as any);
    const { supabase } = context as any;
    const rows = data.pontos.map((p) => ({
      nome: p.nome,
      local_id: p.local_id ?? null,
      descricao: p.descricao ?? null,
      lat: p.lat ?? null,
      lng: p.lng ?? null,
    }));
    const { data: inserted, error } = await supabase
      .from("qr_pontos")
      .insert(rows)
      .select("qrcodeid");
    if (error) throw new Error(error.message);
    return { criados: inserted?.length ?? 0 };
  });

// ============= Reservar faixa de IDs (impressão antecipada) =============
const reservarFaixaSchema = z
  .object({
    inicio: z.number().int().positive(),
    fim: z.number().int().positive(),
  })
  .refine((d) => d.fim >= d.inicio, { message: "Fim deve ser >= início" })
  .refine((d) => d.fim - d.inicio + 1 <= 500, {
    message: "Faixa máxima: 500 IDs por chamada",
  });

export const reservarFaixaQrPontos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: z.input<typeof reservarFaixaSchema>) =>
    reservarFaixaSchema.parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as any);
    const { supabase } = context as any;

    const ids: number[] = [];
    for (let i = data.inicio; i <= data.fim; i++) ids.push(i);

    // Quais já existem?
    const { data: existentes, error: errSel } = await supabase
      .from("qr_pontos")
      .select("qrcodeid")
      .in("qrcodeid", ids);
    if (errSel) throw new Error(errSel.message);
    const setExistentes = new Set<number>((existentes ?? []).map((r: any) => r.qrcodeid));
    const novos = ids.filter((id) => !setExistentes.has(id));

    const agora = new Date().toISOString();

    if (novos.length > 0) {
      const rows = novos.map((id) => ({
        qrcodeid: id,
        nome: null,
        local_id: null,
        descricao: null,
        lat: null,
        lng: null,
        ativo: true,
        impresso_em: agora,
      }));
      const { error: errIns } = await supabase.from("qr_pontos").insert(rows);
      if (errIns) throw new Error(errIns.message);
    }

    if (setExistentes.size > 0) {
      const { error: errUpd } = await supabase
        .from("qr_pontos")
        .update({ impresso_em: agora })
        .in("qrcodeid", Array.from(setExistentes));
      if (errUpd) throw new Error(errUpd.message);
    }

    return {
      criados: novos.length,
      ja_existiam: setExistentes.size,
      total: ids.length,
      ids,
    };
  });
