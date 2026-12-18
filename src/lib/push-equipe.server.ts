// Helper server-only para envio de Web Push a usuários da equipe (atendentes / staff da central).
// Não importar em código de cliente. Carregar apenas dentro de .handler() ou em outro *.server.ts.

export type PushEquipePayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  requireInteraction?: boolean;
};

async function getWebpush() {
  const subject = process.env.VAPID_SUBJECT;
  const publicKey =
    process.env.VITE_VAPID_PUBLIC_KEY ??
    "BPE55jTSKhUmXRHyxGrLnwlekT96GnVk7jIlNZk_yn3lRYfVbzNYLZF-d72e_LgLEDVMffkBmB79DaVOENK4mDo";
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!subject || !privateKey) return null;
  const mod = await import("web-push");
  const webpush = (mod as any).default ?? mod;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return webpush;
}

async function dispatch(
  userIds: string[],
  payload: PushEquipePayload,
): Promise<{ enviados: number; removidos: number }> {
  if (userIds.length === 0) return { enviados: 0, removidos: 0 };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: subs, error } = await supabaseAdmin
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .in("user_id", userIds);
  if (error) {
    console.warn("[push-equipe] listar subs:", error.message);
    return { enviados: 0, removidos: 0 };
  }
  if (!subs || subs.length === 0) return { enviados: 0, removidos: 0 };

  const webpush = await getWebpush();
  if (!webpush) {
    console.warn("[push-equipe] VAPID não configurado, pulando envio");
    return { enviados: 0, removidos: 0 };
  }

  const json = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? "/",
    tag: payload.tag ?? "sbpc-equipe",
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
        await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        removidos++;
      } else {
        console.warn("[push-equipe] erro envio:", status, err?.body ?? err?.message);
      }
    }
  }
  return { enviados, removidos };
}

export async function pushParaUsuarios(userIds: string[], payload: PushEquipePayload) {
  return dispatch(Array.from(new Set(userIds)), payload);
}

export async function pushParaRoles(roles: string[], payload: PushEquipePayload) {
  if (roles.length === 0) return { enviados: 0, removidos: 0 };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .in("role", roles as any);
  if (error) {
    console.warn("[push-equipe] listar roles:", error.message);
    return { enviados: 0, removidos: 0 };
  }
  const ids = Array.from(new Set((data ?? []).map((r: any) => r.user_id as string)));
  return dispatch(ids, payload);
}

// Roles por central para roteamento de novos chamados.
export const ROLES_CENTRAL_ACESSIBILIDADE = [
  "super",
  "admin",
  "super_central",
  "coordenador_acessibilidade",
  "operador_acessibilidade",
  "coordenador_central",
  "operador_central",
  "coordenador",
];

export const ROLES_CENTRAL_EMERGENCIA = [
  "super",
  "admin",
  "super_central",
  "coordenador_emergencia",
  "operador_emergencia",
  "coordenador_central",
  "operador_central",
  "coordenador",
];

export function rolesDaCentralPorTipo(tipo: string): string[] {
  if (tipo === "emergencia" || tipo === "crianca_perdida") return ROLES_CENTRAL_EMERGENCIA;
  return ROLES_CENTRAL_ACESSIBILIDADE;
}
