import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const ALVO_PAPEIS = [
  "monitor_acessibilidade",
  "motorista",
  "equipe_medica",
  "monitor",
] as const;

const CentralEnum = z.enum(["acessibilidade", "emergencia"]);

const EnviarSchema = z
  .object({
    texto: z.string().trim().min(1).max(2000),
    prioridade: z.enum(["normal", "urgente"]).default("normal"),
    alvo_tipo: z.enum(["todos", "papel", "individual"]),
    alvo_papel: z.enum(ALVO_PAPEIS).nullable().optional(),
    alvo_user_id: z.string().uuid().nullable().optional(),
    central: CentralEnum,
  })
  .refine(
    (d) => d.alvo_tipo !== "papel" || !!d.alvo_papel,
    { message: "alvo_papel é obrigatório quando alvo_tipo=papel" },
  )
  .refine(
    (d) => d.alvo_tipo !== "individual" || !!d.alvo_user_id,
    { message: "alvo_user_id é obrigatório quando alvo_tipo=individual" },
  );

// Papéis de atendente por central
const PAPEIS_ATENDENTE_POR_CENTRAL: Record<
  "acessibilidade" | "emergencia",
  string[]
> = {
  acessibilidade: ["monitor_acessibilidade", "motorista", "monitor"],
  emergencia: ["equipe_medica"],
};

async function assertCentralPermissao(
  supabase: any,
  userId: string,
  central: "acessibilidade" | "emergencia",
) {
  const rpc =
    central === "acessibilidade"
      ? "is_central_acessibilidade"
      : "is_central_emergencia";
  const { data, error } = await supabase.rpc(rpc, { _user_id: userId });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden");
}

async function assertCentralStaff(supabase: any, userId: string) {
  const { data, error } = await supabase.rpc("is_central_staff", {
    _user_id: userId,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden");
}

export const enviarAviso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => EnviarSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCentralPermissao(supabase, userId, data.central);

    // alvo_papel deve pertencer à central selecionada
    const papeisDaCentral = PAPEIS_ATENDENTE_POR_CENTRAL[data.central];
    if (
      data.alvo_tipo === "papel" &&
      data.alvo_papel &&
      !papeisDaCentral.includes(data.alvo_papel)
    ) {
      throw new Error(
        "O papel selecionado não pertence a esta central.",
      );
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Resolve autor_nome
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("nome, username")
      .eq("id", userId)
      .maybeSingle();
    const autorNome =
      profile?.nome ?? profile?.username ?? "Central";

    // Insere o aviso
    const { data: aviso, error: insErr } = await supabaseAdmin
      .from("avisos")
      .insert({
        autor_user_id: userId,
        autor_nome: autorNome,
        texto: data.texto,
        prioridade: data.prioridade,
        alvo_tipo: data.alvo_tipo,
        alvo_papel: data.alvo_tipo === "papel" ? data.alvo_papel : null,
        alvo_user_id:
          data.alvo_tipo === "individual" ? data.alvo_user_id : null,
        central: data.central,
      })
      .select("id, criado_em")
      .single();
    if (insErr || !aviso) throw new Error(insErr?.message ?? "falha ao inserir aviso");

    // Calcula destinatários (user_ids) com base nos papéis de atendente da central
    let destinatarios: string[] = [];
    if (data.alvo_tipo === "individual" && data.alvo_user_id) {
      destinatarios = [data.alvo_user_id];
    } else {
      const filtro =
        data.alvo_tipo === "papel" && data.alvo_papel
          ? [data.alvo_papel]
          : papeisDaCentral;
      const { data: rows, error: rolesErr } = await supabaseAdmin
        .from("user_roles")
        .select("user_id, role")
        .in("role", filtro as any);
      if (rolesErr) throw new Error(rolesErr.message);
      destinatarios = Array.from(new Set((rows ?? []).map((r: any) => r.user_id)));
    }

    // Busca subscriptions de push desses usuários
    let enviados = 0;
    let removidos = 0;
    if (destinatarios.length > 0) {
      const { data: subs } = await supabaseAdmin
        .from("push_subscriptions")
        .select("endpoint, p256dh, auth, user_id")
        .in("user_id", destinatarios);

      if (subs && subs.length > 0) {
        const webpushMod = await import("web-push");
        const webpush = (webpushMod as any).default ?? webpushMod;
        const subject = process.env.VAPID_SUBJECT!;
        const publicKey =
          process.env.VITE_VAPID_PUBLIC_KEY ??
          "BPE55jTSKhUmXRHyxGrLnwlekT96GnVk7jIlNZk_yn3lRYfVbzNYLZF-d72e_LgLEDVMffkBmB79DaVOENK4mDo";
        const privateKey = process.env.VAPID_PRIVATE_KEY!;
        webpush.setVapidDetails(subject, publicKey, privateKey);

        const titulo =
          data.prioridade === "urgente"
            ? `🚨 Aviso urgente — ${autorNome}`
            : `Aviso — ${autorNome}`;
        const body = data.texto.length > 160 ? data.texto.slice(0, 157) + "…" : data.texto;
        const payload = JSON.stringify({
          title: titulo,
          body,
          url: "/atendente#avisos",
          tag: `aviso-${aviso.id}`,
        });

        for (const s of subs) {
          try {
            await webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              payload,
            );
            enviados++;
          } catch (err: any) {
            const status = err?.statusCode;
            if (status === 404 || status === 410) {
              await supabaseAdmin
                .from("push_subscriptions")
                .delete()
                .eq("endpoint", s.endpoint);
              removidos++;
            }
          }
        }
      }
    }

    return {
      ok: true,
      aviso_id: aviso.id,
      destinatarios: destinatarios.length,
      push_enviados: enviados,
      push_removidos: removidos,
    };
  });

export type AvisoListado = {
  id: string;
  autor_user_id: string;
  autor_nome: string;
  texto: string;
  prioridade: "normal" | "urgente";
  alvo_tipo: "todos" | "papel" | "individual";
  alvo_papel: string | null;
  alvo_user_id: string | null;
  central: "acessibilidade" | "emergencia";
  criado_em: string;
  lido: boolean;
  lido_em: string | null;
};

export const listarAvisos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        limite: z.number().int().min(1).max(200).default(50),
        central: CentralEnum.optional(),
      })
      .parse(data ?? {}),
  )
  .handler(async ({ data, context }): Promise<AvisoListado[]> => {
    const { supabase, userId } = context;
    let q = supabase
      .from("avisos")
      .select(
        "id, autor_user_id, autor_nome, texto, prioridade, alvo_tipo, alvo_papel, alvo_user_id, central, criado_em",
      )
      .order("criado_em", { ascending: false })
      .limit(data.limite);
    if (data.central) q = q.eq("central", data.central);
    const { data: avisos, error } = await q;
    if (error) throw new Error(error.message);

    const ids = (avisos ?? []).map((a: any) => a.id);
    let leiturasMap = new Map<string, string>();
    if (ids.length > 0) {
      const { data: leituras } = await supabase
        .from("avisos_leituras")
        .select("aviso_id, lido_em")
        .eq("user_id", userId)
        .in("aviso_id", ids);
      leiturasMap = new Map(
        (leituras ?? []).map((l: any) => [l.aviso_id, l.lido_em]),
      );
    }

    return (avisos ?? []).map((a: any) => ({
      ...a,
      lido: leiturasMap.has(a.id),
      lido_em: leiturasMap.get(a.id) ?? null,
    }));
  });

export const marcarAvisoLido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ aviso_id: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("avisos_leituras")
      .upsert(
        { aviso_id: data.aviso_id, user_id: userId },
        { onConflict: "aviso_id,user_id" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listarLeitoresAviso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ aviso_id: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCentralStaff(supabase, userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Carrega o aviso para resolver destinatários (papéis da central daquele aviso)
    const { data: aviso, error: avErr } = await supabaseAdmin
      .from("avisos")
      .select("alvo_tipo, alvo_papel, alvo_user_id, central")
      .eq("id", data.aviso_id)
      .single();
    if (avErr || !aviso) throw new Error(avErr?.message ?? "Aviso não encontrado");

    let destinatarios: string[] = [];
    if (aviso.alvo_tipo === "individual" && aviso.alvo_user_id) {
      destinatarios = [aviso.alvo_user_id];
    } else {
      const papeisDaCentral =
        PAPEIS_ATENDENTE_POR_CENTRAL[
          (aviso.central ?? "acessibilidade") as "acessibilidade" | "emergencia"
        ];
      const filtro =
        aviso.alvo_tipo === "papel" && aviso.alvo_papel
          ? [aviso.alvo_papel]
          : papeisDaCentral;
      const { data: rows } = await supabaseAdmin
        .from("user_roles")
        .select("user_id")
        .in("role", filtro as any);
      destinatarios = Array.from(new Set((rows ?? []).map((r: any) => r.user_id)));
    }

    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, nome, username")
      .in("id", destinatarios.length > 0 ? destinatarios : ["00000000-0000-0000-0000-000000000000"]);

    const { data: leituras } = await supabaseAdmin
      .from("avisos_leituras")
      .select("user_id, lido_em")
      .eq("aviso_id", data.aviso_id);
    const leitMap = new Map(
      (leituras ?? []).map((l: any) => [l.user_id, l.lido_em]),
    );

    return destinatarios.map((uid) => {
      const p = (profiles ?? []).find((x: any) => x.id === uid);
      return {
        user_id: uid,
        nome: p?.nome ?? p?.username ?? uid.slice(0, 8),
        lido_em: leitMap.get(uid) ?? null,
      };
    });
  });

export const listarAtendentesParaAviso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ central: CentralEnum }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCentralPermissao(supabase, userId, data.central);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const papeis = PAPEIS_ATENDENTE_POR_CENTRAL[data.central];
    const { data: rows, error } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("role", papeis as any);
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((rows ?? []).map((r: any) => r.user_id)));
    if (ids.length === 0) return [];
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, nome, username")
      .in("id", ids);
    return ids
      .map((id) => {
        const p = (profiles ?? []).find((x: any) => x.id === id);
        const userRoles = (rows ?? [])
          .filter((r: any) => r.user_id === id)
          .map((r: any) => r.role);
        return {
          user_id: id,
          nome: p?.nome ?? p?.username ?? id.slice(0, 8),
          papeis: userRoles,
        };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome));
  });
