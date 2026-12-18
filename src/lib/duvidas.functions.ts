// Server functions para a caixa de dúvidas.
// - `enviarDuvida` é pública (não requer auth).
// - `listarDuvidas` e `responderDuvida` exigem admin/super (via has_role + RLS).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const schema = z.object({
  nome: z.string().trim().min(2).max(120),
  telefone: z.string().trim().min(5).max(40),
  email: z.string().trim().email().max(200),
  secao: z.string().trim().min(1).max(160),
  tipo: z.string().trim().min(1).max(80),
  descricao: z.string().trim().min(10).max(4000),
});

export const enviarDuvida = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data: row, error } = await supabaseAdmin
      .from("duvidas")
      .insert({
        nome: data.nome,
        telefone: data.telefone,
        email: data.email,
        secao: data.secao,
        tipo: data.tipo,
        descricao: data.descricao,
      })
      .select("id")
      .single();
    if (error) {
      console.error("[duvidas] insert:", error.message);
      return { ok: false as const, error: "Não foi possível registrar a dúvida. Tente novamente." };
    }

    try {
      const { pushParaRoles } = await import("@/lib/push-equipe.server");
      await pushParaRoles(["admin", "super"], {
        title: "Nova dúvida recebida",
        body: `${data.nome} — ${data.tipo}`,
        url: "/admin",
        tag: `sbpc-duvida-${row.id}`,
      });
    } catch (e: any) {
      console.warn("[duvidas] push admin:", e?.message ?? e);
    }

    return { ok: true as const, id: row.id as string };
  });

async function assertAdmin(supabase: any, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (isAdmin) return;
  const { data: isSuper } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "super",
  });
  if (!isSuper) throw new Error("Sem permissão");
}

export const listarDuvidas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("duvidas")
      .select(
        "id, criado_em, nome, telefone, email, secao, tipo, descricao, respondida, respondida_em, respondida_por, resposta",
      )
      .order("criado_em", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return { ok: true as const, items: data ?? [] };
  });

const responderSchema = z.object({
  id: z.string().uuid(),
  resposta: z.string().trim().min(1).max(8000),
});

export const responderDuvida = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => responderSchema.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("duvidas")
      .update({
        resposta: data.resposta,
        respondida: true,
        respondida_em: new Date().toISOString(),
        respondida_por: context.userId,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

const reabrirSchema = z.object({ id: z.string().uuid() });

export const reabrirDuvida = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => reabrirSchema.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("duvidas")
      .update({ respondida: false, respondida_em: null, respondida_por: null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
