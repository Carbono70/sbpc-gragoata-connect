// Helper server-only para envio de Web Push a inscritos de um protocolo público.
// NÃO importar em código de cliente. Carregar apenas dentro de .handler().

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  requireInteraction?: boolean;
};

export async function sendPushProtocolo(
  protocolo: string,
  payload: PushPayload,
): Promise<{ enviados: number; removidos: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: subs, error } = await supabaseAdmin
    .from("push_subscriptions_publicas")
    .select("endpoint, p256dh, auth")
    .eq("protocolo", protocolo);

  if (error) {
    console.error("[push-publico] listar inscritos:", error.message);
    return { enviados: 0, removidos: 0 };
  }
  if (!subs || subs.length === 0) return { enviados: 0, removidos: 0 };

  const subject = process.env.VAPID_SUBJECT;
  const publicKey =
    process.env.VITE_VAPID_PUBLIC_KEY ??
    "BPE55jTSKhUmXRHyxGrLnwlekT96GnVk7jIlNZk_yn3lRYfVbzNYLZF-d72e_LgLEDVMffkBmB79DaVOENK4mDo";
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!subject || !privateKey) {
    console.warn("[push-publico] VAPID não configurado, pulando envio");
    return { enviados: 0, removidos: 0 };
  }

  const webpushMod = await import("web-push");
  const webpush = (webpushMod as any).default ?? webpushMod;
  webpush.setVapidDetails(subject, publicKey, privateKey);

  const json = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? `/solicitacao/${protocolo}`,
    tag: payload.tag ?? `sbpc-sol-${protocolo}`,
    requireInteraction: !!payload.requireInteraction,
  });

  let enviados = 0;
  let removidos = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        json,
      );
      enviados++;
    } catch (err: any) {
      const status = err?.statusCode;
      if (status === 404 || status === 410) {
        await supabaseAdmin
          .from("push_subscriptions_publicas")
          .delete()
          .eq("endpoint", s.endpoint);
        removidos++;
      } else {
        console.warn("[push-publico] erro envio:", status, err?.body ?? err?.message);
      }
    }
  }
  return { enviados, removidos };
}
