import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const SubscribeSchema = z.object({
  protocolo: z.string().min(1).max(64),
  endpoint: z.string().url().max(2000),
  p256dh: z.string().min(1).max(500),
  auth: z.string().min(1).max(200),
  userAgent: z.string().max(500).optional().nullable(),
});

export const subscribePushProtocolo = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => SubscribeSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Confirma que o protocolo existe antes de gravar a inscrição
    const { data: sol, error: solErr } = await supabaseAdmin
      .from("solicitacoes")
      .select("protocolo")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (solErr) throw new Error(solErr.message);
    if (!sol) throw new Error("Protocolo não encontrado");

    // Remove inscrição anterior com o mesmo endpoint (pode ter sido para outro protocolo)
    await supabaseAdmin
      .from("push_subscriptions_publicas")
      .delete()
      .eq("endpoint", data.endpoint);

    const { error } = await supabaseAdmin
      .from("push_subscriptions_publicas")
      .insert({
        protocolo: data.protocolo,
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
        user_agent: data.userAgent ?? null,
      } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const unsubscribePushProtocolo = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ endpoint: z.string().url().max(2000) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("push_subscriptions_publicas")
      .delete()
      .eq("endpoint", data.endpoint);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
