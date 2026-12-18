// Server functions do app do atendente: listar minha fila, atualizar status
// de atendimento e atualizar meu status pessoal (disponivel / em_atendimento / fora_de_servico).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ATENDENTE_ROLES = [
  "monitor",
  "monitor_acessibilidade",
  "motorista",
  "equipe_medica",
] as const;

async function ensureAtendente(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("is_atendente", {
    _user_id: ctx.userId,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Acesso negado: somente atendentes");
}

// Estados unificados: "em serviço" (disponivel/em_atendimento) ou "fora de serviço".
// "em_atendimento" é definido automaticamente quando o atendente move uma solicitação
// para a_caminho/iniciado/embarcado.
const STATUS_ATENDENTE = ["disponivel", "em_atendimento", "fora_de_servico"] as const;
const STATUS_TRANSICAO = [
  "a_caminho",
  "iniciado",
  "embarcado",
  "concluido",
  "ciencia_confirmada",
  "equipe_acionada",
] as const;

export const meuPerfilAtendente = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAtendente(context as any);
    const { supabase, userId } = context as any;
    const [{ data: roles }, { data: at }, { data: prof }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase
        .from("atendentes")
        .select("papel, status, atualizada_em")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("username, nome")
        .eq("id", userId)
        .maybeSingle(),
    ]);
    return {
      user_id: userId,
      username: prof?.username ?? null,
      nome: prof?.nome ?? null,
      roles: (roles ?? []).map((r: any) => r.role as string),
      papel: at?.papel ?? null,
      status: (at?.status as string) ?? "fora_de_servico",
    };
  });

export const setMeuStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ status: z.enum(STATUS_ATENDENTE) }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAtendente(context as any);
    const { supabase, userId } = context as any;
    // Descobre o papel principal do atendente (necessário no primeiro INSERT — coluna NOT NULL).
    const { data: existing } = await supabase
      .from("atendentes")
      .select("papel")
      .eq("user_id", userId)
      .maybeSingle();
    let papel: string | null = existing?.papel ?? null;
    if (!papel) {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      const have = new Set((roles ?? []).map((r: any) => r.role as string));
      papel =
        (["monitor_acessibilidade", "monitor_libras", "monitor_cuidador", "motorista"] as const).find((r) =>
          have.has(r),
        ) ?? "monitor_acessibilidade";

    }
    const { error } = await supabase
      .from("atendentes")
      .upsert(
        {
          user_id: userId,
          papel,
          status: data.status,
          atualizada_em: new Date().toISOString(),
        } as never,
        { onConflict: "user_id" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const minhaFila = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAtendente(context as any);
    const { supabase, userId } = context as any;
    const { data, error } = await supabase
      .from("solicitacoes")
      .select("*")
      .eq("atendente_user_id", userId)
      .neq("tipo", "crianca_perdida")
      .not("status", "in", "(concluido,cancelada,encaminhada)")
      .order("criada_em", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as any[];
  });

export const atualizarAtendimento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        protocolo: z.string().min(1).max(64),
        novoStatus: z.enum(STATUS_TRANSICAO),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAtendente(context as any);
    const { supabase, userId } = context as any;
    const { data: atual, error: getErr } = await supabase
      .from("solicitacoes")
      .select("historico, atendente_user_id")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!atual) throw new Error("Solicitação não encontrada");
    if (atual.atendente_user_id !== userId)
      throw new Error("Esta solicitação não está designada a você");
    const hist = Array.isArray(atual.historico) ? atual.historico : [];
    const novoHist = [
      ...hist,
      { em: Date.now(), status: data.novoStatus, por: userId },
    ];
    const { error } = await supabase
      .from("solicitacoes")
      .update({
        status: data.novoStatus,
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (error) throw new Error(error.message);

    // Quando concluído/encerrado, expira broadcasts vinculados (ex.: criança perdida).
    if (data.novoStatus === "concluido") {
      try {
        await supabase.rpc("expirar_broadcasts_protocolo", { p_protocolo: data.protocolo });
      } catch (e) {
        console.warn("[atendente] expirar broadcasts:", e);
      }
    }



    // Push para inscritos públicos no protocolo (best-effort).
    try {
      const { sendPushProtocolo } = await import("@/lib/push-publico.server");
      const labels: Record<string, string> = {
        ciencia_confirmada: "Atendente confirmou ciência",
        a_caminho: "Atendente a caminho",
        iniciado: "Atendimento iniciado",
        embarcado: "Embarcado",
        concluido: "Atendimento concluído",
        encaminhada: "Solicitação encaminhada",
        cancelada: "Solicitação cancelada",
      };
      await sendPushProtocolo(data.protocolo, {
        title: `Solicitação ${data.protocolo}`,
        body: labels[data.novoStatus] ?? `Status atualizado: ${data.novoStatus}`,
        url: `/solicitacao/${data.protocolo}`,
        tag: `sbpc-sol-${data.protocolo}`,
      });
    } catch (e) {
      console.warn("[atendente] push solicitante falhou:", e);
    }

    // Auto-ajuste do status pessoal do atendente:
    // - ao iniciar/seguir um atendimento -> em_atendimento
    // - ao concluir -> volta para disponivel (mas só se ele estiver "em serviço";
    //   se já tinha saído de serviço, preserva fora_de_servico)
    const ativos = new Set(["a_caminho", "iniciado", "embarcado"]);
    const finaliza = new Set(["concluido"]);
    if (ativos.has(data.novoStatus)) {
      await supabase
        .from("atendentes")
        .update({ status: "em_atendimento", atualizada_em: new Date().toISOString() } as never)
        .eq("user_id", userId);
    } else if (finaliza.has(data.novoStatus)) {
      // Verifica se ainda tem outra solicitação ativa designada a ele.
      const { data: outras } = await supabase
        .from("solicitacoes")
        .select("protocolo")
        .eq("atendente_user_id", userId)
        .in("status", ["a_caminho", "iniciado", "embarcado", "designado", "ciencia_confirmada", "equipe_acionada"])
        .neq("protocolo", data.protocolo)
        .limit(1);
      if (!outras || outras.length === 0) {
        // Só promove para disponivel se não estiver fora de serviço.
        const { data: me } = await supabase
          .from("atendentes")
          .select("status")
          .eq("user_id", userId)
          .maybeSingle();
        if (me?.status !== "fora_de_servico") {
          await supabase
            .from("atendentes")
            .update({ status: "disponivel", atualizada_em: new Date().toISOString() } as never)
            .eq("user_id", userId);
        }
      }
    }

    return { ok: true };
  });

export const listarBroadcasts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAtendente(context as any);
    const { supabase } = context as any;
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from("broadcasts")
      .select("id, tipo, payload, criado_em, expira_em")
      .or(`expira_em.is.null,expira_em.gt.${nowIso}`)
      .not("tipo", "in", "(crianca_perdida,crianca_perdida_validada)")
      .order("criado_em", { ascending: false })
      .limit(20);
    if (error) throw new Error(error.message);
    return (data ?? []) as Array<{
      id: string;
      tipo: string;
      payload: any;
      criado_em: string;
      expira_em: string | null;
    }>;
  });

export const rejeitarAtendimento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        protocolo: z.string().min(1).max(64),
        motivo: z.string().trim().min(1).max(500),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAtendente(context as any);
    const { supabase, userId } = context as any;
    const { data: atual, error: getErr } = await supabase
      .from("solicitacoes")
      .select("historico, status, atendente_user_id, tipo")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!atual) throw new Error("Solicitação não encontrada");
    if (atual.atendente_user_id !== userId)
      throw new Error("Esta solicitação não está designada a você");
    const agora = Date.now();
    const hist = Array.isArray(atual.historico) ? atual.historico : [];
    const novoHist = [
      ...hist,
      { em: agora, status: "rejeitado_monitor", por: userId, motivo: data.motivo },
      { em: agora, status: "aguardando", por: userId },
    ];
    const { error } = await supabase
      .from("solicitacoes")
      .update({
        status: "aguardando",
        atendente_user_id: null,
        monitor_nome: null,
        monitor_perfil: null,
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (error) throw new Error(error.message);

    // Se o monitor não tiver outros ativos, volta a ficar disponível.
    const { data: outras } = await supabase
      .from("solicitacoes")
      .select("protocolo")
      .eq("atendente_user_id", userId)
      .in("status", ["a_caminho", "iniciado", "embarcado", "designado", "ciencia_confirmada", "equipe_acionada"])
      .limit(1);
    if (!outras || outras.length === 0) {
      const { data: me } = await supabase
        .from("atendentes")
        .select("status")
        .eq("user_id", userId)
        .maybeSingle();
      if (me?.status && me.status !== "fora_de_servico") {
        await supabase
          .from("atendentes")
          .update({ status: "disponivel", atualizada_em: new Date().toISOString() } as never)
          .eq("user_id", userId);
      }
    }

    try {
      const { sendPushProtocolo } = await import("@/lib/push-publico.server");
      await sendPushProtocolo(data.protocolo, {
        title: `Solicitação ${data.protocolo}`,
        body: "Buscando novo monitor",
        url: `/solicitacao/${data.protocolo}`,
        tag: `sbpc-sol-${data.protocolo}`,
      });
    } catch (e) {
      console.warn("[atendente] push rejeição falhou:", e);
    }

    try {
      const { pushParaRoles, rolesDaCentralPorTipo } = await import(
        "@/lib/push-equipe.server"
      );
      await pushParaRoles(rolesDaCentralPorTipo(atual.tipo), {
        title: "Chamado rejeitado pelo monitor",
        body: `Protocolo ${data.protocolo} · precisa de nova designação`,
        url:
          atual.tipo === "emergencia" || atual.tipo === "crianca_perdida"
            ? "/central-emergencia"
            : "/central-acessibilidade",
        tag: `sbpc-rej-${data.protocolo}`,
        requireInteraction: true,
      });
    } catch (e) {
      console.warn("[atendente] push central (rejeição) falhou:", e);
    }


    return { ok: true };
  });
