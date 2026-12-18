import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const SubscribeSchema = z.object({
  endpoint: z.string().url().max(2000),
  p256dh: z.string().min(1).max(500),
  auth: z.string().min(1).max(200),
  userAgent: z.string().max(500).optional().nullable(),
});

export const subscribePush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => SubscribeSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("push_subscriptions")
      .upsert(
        {
          user_id: userId,
          endpoint: data.endpoint,
          p256dh: data.p256dh,
          auth: data.auth,
          user_agent: data.userAgent ?? null,
        },
        { onConflict: "endpoint" }
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const unsubscribePush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ endpoint: z.string().url().max(2000) }).parse(data)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .eq("endpoint", data.endpoint);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const SendSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  body: z.string().min(1).max(400).optional(),
  url: z.string().max(500).optional(),
});

export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => SendSchema.parse(data ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Autoriza apenas papéis administrativos
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    const { data: isSuper } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "super",
    });
    const { data: isCoord } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "coordenador",
    });
    if (!isAdmin && !isSuper && !isCoord) {
      throw new Error("Forbidden");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: subs, error: subsErr } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", userId);
    if (subsErr) throw new Error(subsErr.message);
    if (!subs || subs.length === 0) {
      return { ok: false, enviados: 0, mensagem: "Nenhuma assinatura encontrada para este usuário." };
    }

    const webpushMod = await import("web-push");
    const webpush = (webpushMod as any).default ?? webpushMod;

    const subject = process.env.VAPID_SUBJECT!;
    const publicKey = process.env.VITE_VAPID_PUBLIC_KEY ?? "BPE55jTSKhUmXRHyxGrLnwlekT96GnVk7jIlNZk_yn3lRYfVbzNYLZF-d72e_LgLEDVMffkBmB79DaVOENK4mDo";
    const privateKey = process.env.VAPID_PRIVATE_KEY!;
    webpush.setVapidDetails(subject, publicKey, privateKey);

    const payload = JSON.stringify({
      title: data.title ?? "SBPC 2026 — Push real",
      body: data.body ?? "Notificação enviada via servidor (VAPID) ✅",
      url: data.url ?? "/admin-teste-push",
      tag: "sbpc-push-real",
    });

    let enviados = 0;
    let removidos = 0;
    const erros: string[] = [];

    for (const s of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload
        );
        enviados++;
      } catch (err: any) {
        const status = err?.statusCode;
        if (status === 404 || status === 410) {
          await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
          removidos++;
        } else {
          erros.push(`${status ?? "erro"}: ${err?.body ?? err?.message ?? "desconhecido"}`);
        }
      }
    }

    return { ok: true, enviados, removidos, erros };
  });
