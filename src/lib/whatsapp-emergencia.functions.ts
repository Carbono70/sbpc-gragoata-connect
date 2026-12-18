// Server functions para o CRUD de contatos WhatsApp da Central de Emergências.
// Leitura: qualquer usuário autenticado com papel na central de emergências
// (a política RLS já garante). Escrita: admin/super.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function ensureCentralEmergenciaOuAdmin(ctx: { supabase: any; userId: string }) {
  const [{ data: isCentral, error: e1 }, { data: isAdmin, error: e2 }] = await Promise.all([
    ctx.supabase.rpc("is_central_emergencia", { _user_id: ctx.userId }),
    ctx.supabase.rpc("is_admin_like", { _user_id: ctx.userId }),
  ]);
  if (e1) throw new Error(e1.message);
  if (e2) throw new Error(e2.message);
  if (!isCentral && !isAdmin) {
    throw new Error("Acesso negado: somente Central de Emergências ou administradores.");
  }
}


const numeroSchema = z
  .string()
  .trim()
  .min(8, "Número muito curto")
  .max(20)
  .transform((v) => v.replace(/\D+/g, ""))
  .refine((v) => v.length >= 10 && v.length <= 15, "Número inválido");

export const listContatosWhatsappEmergencia = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as any;
    const { data, error } = await supabase
      .from("whatsapp_emergencia_contatos")
      .select("id, nome, numero, papel, ativo")
      .order("ativo", { ascending: false })
      .order("nome", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as Array<{
      id: string;
      nome: string;
      numero: string;
      papel: string | null;
      ativo: boolean;
    }>;
  });

export const criarContatoWhatsappEmergencia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        nome: z.string().trim().min(1).max(120),
        numero: numeroSchema,
        papel: z.string().trim().max(120).optional().nullable(),
        ativo: z.boolean().optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralEmergenciaOuAdmin(context as any);
    const { supabase } = context as any;
    const { data: row, error } = await supabase
      .from("whatsapp_emergencia_contatos")
      .insert({
        nome: data.nome,
        numero: data.numero,
        papel: data.papel ?? null,
        ativo: data.ativo ?? true,
      } as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const atualizarContatoWhatsappEmergencia = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        nome: z.string().trim().min(1).max(120).optional(),
        numero: numeroSchema.optional(),
        papel: z.string().trim().max(120).nullable().optional(),
        ativo: z.boolean().optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralEmergenciaOuAdmin(context as any);
    const { supabase } = context as any;
    const patch: Record<string, unknown> = {};
    if (data.nome !== undefined) patch.nome = data.nome;
    if (data.numero !== undefined) patch.numero = data.numero;
    if (data.papel !== undefined) patch.papel = data.papel;
    if (data.ativo !== undefined) patch.ativo = data.ativo;
    const { error } = await supabase
      .from("whatsapp_emergencia_contatos")
      .update(patch as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removerContatoWhatsappEmergencia = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().uuid() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralEmergenciaOuAdmin(context as any);
    const { supabase } = context as any;
    const { error } = await supabase
      .from("whatsapp_emergencia_contatos")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
