import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PapelSchema = z.enum([
  "monitor_acessibilidade",
  "monitor_libras",
  "monitor_cuidador",
  "motorista",
  "equipe_medica",
  "operador_acessibilidade",
  "coordenador_acessibilidade",
  "operador_emergencia",
  "coordenador_emergencia",
  "qrcode_operador",
  "equipe_app",
  "solicitante",
]);

async function ensureHomologador(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId)
    .eq("role", "homologador")
    .maybeSingle();
  if (!data) throw new Error("Acesso restrito a homologadores.");
}

export const getHomologSession = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureHomologador(context as any);
    const { data } = await context.supabase
      .from("homolog_sessions")
      .select("ativo, papel_ativo, atualizada_em")
      .eq("user_id", context.userId)
      .maybeSingle();
    return { ativo: !!data?.ativo, papel_ativo: (data?.papel_ativo ?? null) as string | null };
  });

export const setHomologSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ ativo: z.boolean(), papel_ativo: PapelSchema.nullable().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureHomologador(context as any);
    const row = {
      user_id: context.userId,
      ativo: data.ativo,
      papel_ativo: data.papel_ativo ?? null,
      atualizada_em: new Date().toISOString(),
    };
    const { error } = await context.supabase
      .from("homolog_sessions")
      .upsert(row, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
