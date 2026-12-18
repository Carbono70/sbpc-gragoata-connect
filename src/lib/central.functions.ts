// Server functions da Central de Ajuda — designação, validação e leitura
// de equipes/atendentes. Todas exigem usuário autenticado com papel de
// staff da central (validado via is_central_staff).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ATENDENTE_ROLES = [
  "monitor",
  "monitor_acessibilidade",
  "monitor_libras",
  "monitor_cuidador",
  "motorista",
] as const;

async function ensureCentralStaff(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("is_central_staff", {
    _user_id: ctx.userId,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Acesso negado: somente staff da central");
}


// POST (não GET) para nunca ser servida de cache HTTP: a central precisa
// sempre da lista de atendentes recém-atualizada.
export const listAtendentes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureCentralStaff(context as any);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    // Busca todos com papel de atendente, junta profile + linha de status.
    const { data: roles, error: rolesErr } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("role", ATENDENTE_ROLES as unknown as any);
    if (rolesErr) throw new Error(rolesErr.message);
    const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
    if (ids.length === 0) return [];
    const [{ data: profiles }, { data: atendStatus }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, username, nome").in("id", ids),
      supabaseAdmin
        .from("atendentes")
        .select("user_id, papel, status, atualizada_em, veiculo_tipo")
        .in("user_id", ids),
    ]);

    // Quem nunca acessou o sistema (senha ainda não definida) => cadastro pendente
    const nuncaAcessou = new Set<string>(ids);
    try {
      for (let page = 1; page <= 20; page++) {
        const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({
          page,
          perPage: 1000,
        });
        if (error) break;
        const users = list?.users ?? [];
        for (const u of users) {
          if (u.last_sign_in_at && nuncaAcessou.has(u.id)) {
            nuncaAcessou.delete(u.id);
          }
        }
        if (users.length < 1000) break;
      }
    } catch {
      // Em caso de falha, não marca ninguém como pendente
      nuncaAcessou.clear();
    }

    const profMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));
    const statusMap = new Map(
      (atendStatus ?? []).map((a: any) => [a.user_id, a]),
    );
    const rolesByUser = new Map<string, string[]>();
    for (const r of roles ?? []) {
      const list = rolesByUser.get(r.user_id) ?? [];
      list.push(r.role);
      rolesByUser.set(r.user_id, list);
    }
    return ids.map((id) => {
      const p: any = profMap.get(id) ?? {};
      const a: any = statusMap.get(id) ?? {};
      return {
        user_id: id,
        username: p.username ?? null,
        nome: p.nome ?? null,
        roles: rolesByUser.get(id) ?? [],
        
        status: a.status ?? "fora_de_servico",
        atualizada_em: a.atualizada_em ?? null,
        veiculo_tipo: (a.veiculo_tipo ?? null) as string | null,
        cadastro_pendente: nuncaAcessou.has(id),
      };
    });
  });

// Central altera o status de serviço de um atendente ("em serviço" / "fora de serviço").
// O atendente afetado recebe um aviso individual + push.
export const alterarStatusAtendente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        atendenteUserId: z.string().uuid(),
        status: z.enum(["disponivel", "fora_de_servico"]),
        central: z.enum(["acessibilidade", "emergencia"]),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { userId } = context as any;
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const agora = new Date().toISOString();
    const [{ data: roles, error: rolesErr }, { data: profile }] = await Promise.all([
      supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", data.atendenteUserId),
      supabaseAdmin
        .from("profiles")
        .select("username, nome")
        .eq("id", data.atendenteUserId)
        .maybeSingle(),
    ]);
    if (rolesErr) throw new Error(rolesErr.message);

    const rolesList = (roles ?? []).map((r: any) => r.role as string);
    const have = new Set(rolesList);
    const papel =
      ([
        "monitor_libras",
        "monitor_cuidador",
        "motorista",
        "monitor_acessibilidade",
        "monitor",
      ] as const).find((r) => have.has(r)) ?? null;

    if (!papel) {
      throw new Error("Este usuário não possui papel de atendente ativo.");
    }

    const { data: salvo, error: saveErr } = await supabaseAdmin
      .from("atendentes")
      .upsert(
        {
          user_id: data.atendenteUserId,
          papel,
          status: data.status,
          atualizada_em: agora,
        } as never,
        { onConflict: "user_id" },
      )
      .select("user_id, papel, status, atualizada_em, veiculo_tipo")
      .maybeSingle();
    if (saveErr) throw new Error(saveErr.message);
    if (!salvo) {
      throw new Error("Status não foi gravado. Tente novamente.");
    }


    const nomeCentral =
      data.central === "emergencia"
        ? "Central de emergências"
        : "Central de acessibilidade";
    const texto = `Seu status foi alterado. Entre em contato com a ${nomeCentral}`;


    try {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("nome, username")
        .eq("id", userId)
        .maybeSingle();
      await supabaseAdmin.from("avisos").insert({
        autor_user_id: userId,
        autor_nome: (profile as any)?.nome ?? (profile as any)?.username ?? "Central",
        texto,
        prioridade: "normal",
        alvo_tipo: "individual",
        alvo_papel: null,
        alvo_user_id: data.atendenteUserId,
        central: data.central,
      } as never);
    } catch (e) {
      console.warn("[central] aviso de status falhou:", e);
    }

    try {
      const { pushParaUsuarios } = await import("@/lib/push-equipe.server");
      await pushParaUsuarios([data.atendenteUserId], {
        title: "Status alterado pela Central",
        body: texto,
        url: "/atendente#avisos",
        tag: `sbpc-status-${data.atendenteUserId}`,
      });
    } catch (e) {
      console.warn("[central] push de status falhou:", e);
    }

    return {
      ok: true,
      atendente: {
        user_id: data.atendenteUserId,
        username: (profile as any)?.username ?? null,
        nome: (profile as any)?.nome ?? null,
        roles: rolesList,
        status: (salvo as any).status,
        atualizada_em: (salvo as any).atualizada_em ?? agora,
        veiculo_tipo: (salvo as any).veiculo_tipo ?? null,
        cadastro_pendente: false,
      },
    };
  });


export const designarSolicitacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        protocolo: z.string().min(1).max(64),
        atendenteUserId: z.string().uuid(),
        
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;

    // Bloqueia designação para atendentes fora de serviço.
    const { data: alvo, error: alvoErr } = await supabase
      .from("atendentes")
      .select("status")
      .eq("user_id", data.atendenteUserId)
      .maybeSingle();
    if (alvoErr) throw new Error(alvoErr.message);
    if (!alvo || alvo.status === "fora_de_servico") {
      throw new Error(
        "Atendente fora de serviço. Peça para entrar em serviço antes de designar.",
      );
    }

    const { data: atual, error: getErr } = await supabase
      .from("solicitacoes")
      .select("historico, status")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!atual) throw new Error("Solicitação não encontrada");
    const hist = Array.isArray(atual.historico) ? atual.historico : [];
    const novoHist = [
      ...hist,
      { em: Date.now(), status: "designado", por: userId },
    ];
    const { data: updated, error } = await supabase
      .from("solicitacoes")
      .update({
        status: "designado",
        atendente_user_id: data.atendenteUserId,
        
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo)
      .select("protocolo")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!updated) {
      throw new Error(
        "Designação não foi gravada (0 linhas afetadas). Verifique permissões ou tente novamente.",
      );
    }
    try {
      const { sendPushProtocolo } = await import("@/lib/push-publico.server");
      await sendPushProtocolo(data.protocolo, {
        title: `Solicitação ${data.protocolo}`,
        body: "Atendimento designado",
        url: `/solicitacao/${data.protocolo}`,
        tag: `sbpc-sol-${data.protocolo}`,
      });
    } catch (e) {
      console.warn("[central] push solicitante falhou:", e);
    }
    try {
      const { pushParaUsuarios } = await import("@/lib/push-equipe.server");
      await pushParaUsuarios([data.atendenteUserId], {
        title: "Novo chamado atribuído",
        body: `Protocolo ${data.protocolo} · abra o app do atendente`,
        url: "/atendente",
        tag: `sbpc-atend-${data.protocolo}`,
        requireInteraction: true,
      });
    } catch (e) {
      console.warn("[central] push atendente falhou:", e);
    }
    return { ok: true };
  });

export const validarCriancaPerdida = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ protocolo: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;
    const { data: sol, error: getErr } = await supabase
      .from("solicitacoes")
      .select("tipo, historico, nome_usuario, observacoes")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!sol) throw new Error("Solicitação não encontrada");
    if (sol.tipo !== "crianca_perdida")
      throw new Error("Apenas solicitações de criança perdida podem ser validadas");
    const hist = Array.isArray(sol.historico) ? sol.historico : [];
    const novoHist = [
      ...hist,
      { em: Date.now(), status: "equipe_acionada", por: userId },
    ];
    const { error: updErr } = await supabase
      .from("solicitacoes")
      .update({
        status: "equipe_acionada",
        validada_em: new Date().toISOString(),
        validada_por: userId,
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (updErr) throw new Error(updErr.message);
    const { error: bcErr } = await supabase.from("broadcasts").insert({
      tipo: "crianca_perdida_validada",
      criado_por: userId,
      payload: {
        protocolo: data.protocolo,
        nome: sol.nome_usuario ?? null,
        observacoes: sol.observacoes ?? null,
      } as unknown as never,
    } as never);
    if (bcErr) throw new Error(bcErr.message);
    return { ok: true };
  });

export const descartarCriancaPerdida = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        protocolo: z.string().min(1).max(64),
        motivo: z.string().min(1).max(500),
        // "concluido" quando a criança foi encontrada; "cancelada" nos demais casos.
        resultado: z.enum(["concluido", "cancelada"]).optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;
    const statusFinal = data.resultado ?? "cancelada";
    const { data: sol, error: getErr } = await supabase
      .from("solicitacoes")
      .select("historico")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!sol) throw new Error("Solicitação não encontrada");
    const hist = Array.isArray(sol.historico) ? sol.historico : [];
    const novoHist = [
      ...hist,
      { em: Date.now(), status: statusFinal, por: userId, motivo: data.motivo },
    ];
    const prefixo = statusFinal === "concluido" ? "[Encerrada pela central]" : "[Descartada pela central]";
    const { error } = await supabase
      .from("solicitacoes")
      .update({
        status: statusFinal,
        observacao_interna: `${prefixo} ${data.motivo}`,
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (error) throw new Error(error.message);
    return { ok: true };

  });

// Confirma por telefone que a criança foi realmente encontrada (limpa o flag aguardando_confirmacao).
export const confirmarCriancaEncontrada = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ protocolo: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ context, data }) => {
    const { supabase } = context as any;
    const { error } = await supabase.rpc("confirmar_crianca_encontrada", {
      p_protocolo: data.protocolo,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Reabre uma solicitação de criança perdida que o solicitante marcou como encontrada
// mas que, por telefone, ficou confirmado que a criança ainda NÃO foi achada.
export const reabrirCriancaPerdida = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ protocolo: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ context, data }) => {
    const { supabase } = context as any;
    const { error } = await supabase.rpc("reabrir_crianca_perdida", {
      p_protocolo: data.protocolo,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Marca uma criança perdida como localizada (conclui direto, sem passar por
// designado/a_caminho/iniciado). Usado pela central no kanban quando a criança
// é encontrada — não há um único atendente designado, é uma operação em grupo.
export const marcarCriancaLocalizada = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ protocolo: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;
    const { data: sol, error: getErr } = await supabase
      .from("solicitacoes")
      .select("tipo, historico, status")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!sol) throw new Error("Solicitação não encontrada");
    if (sol.tipo !== "crianca_perdida")
      throw new Error("Apenas solicitações de criança perdida podem ser marcadas assim");
    if (sol.status === "concluido" || sol.status === "cancelada")
      throw new Error("Solicitação já encerrada");
    const hist = Array.isArray(sol.historico) ? sol.historico : [];
    const novoHist = [
      ...hist,
      { em: Date.now(), status: "concluido", por: userId },
    ];
    const { error: updErr } = await supabase
      .from("solicitacoes")
      .update({
        status: "concluido",
        aguardando_confirmacao: false,
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (updErr) throw new Error(updErr.message);
    try {
      await supabase.rpc("expirar_broadcasts_protocolo", {
        p_protocolo: data.protocolo,
      });
    } catch (e) {
      console.warn("[central] expirar broadcasts:", e);
    }
    try {
      const { sendPushProtocolo } = await import("@/lib/push-publico.server");
      await sendPushProtocolo(data.protocolo, {
        title: `Solicitação ${data.protocolo}`,
        body: "Criança localizada",
        url: `/solicitacao/${data.protocolo}`,
        tag: `sbpc-sol-${data.protocolo}`,
      });
    } catch (e) {
      console.warn("[central] push solicitante falhou:", e);
    }
    return { ok: true };
  });

// Aceita uma emergência médica: o operador confirmou o chamado e vai tratar
// externamente com os brigadistas. Marca como 'encaminhada' (semântica:
// encaminhado para tratativa externa; sistema não segue mais o atendimento).
export const aceitarEmergencia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ protocolo: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;
    const { data: sol, error: getErr } = await supabase
      .from("solicitacoes")
      .select("tipo, historico, status")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!sol) throw new Error("Solicitação não encontrada");
    if (sol.tipo !== "emergencia")
      throw new Error("Apenas emergências médicas podem ser aceitas assim");
    if (["concluido", "cancelada", "encaminhada"].includes(sol.status))
      throw new Error("Solicitação já encerrada");
    const hist = Array.isArray(sol.historico) ? sol.historico : [];
    const novoHist = [
      ...hist,
      {
        em: Date.now(),
        status: "encaminhada",
        por: userId,
        motivo: "Aceita pela central — tratativa externa com brigadistas",
      },
    ];
    const { error: updErr } = await supabase
      .from("solicitacoes")
      .update({
        status: "encaminhada",
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (updErr) throw new Error(updErr.message);
    return { ok: true };
  });

// Encerra uma emergência médica com motivo obrigatório.
// "Atendida" grava concluido; demais motivos gravam cancelada.
export const encerrarEmergencia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        protocolo: z.string().min(1).max(64),
        motivo: z.string().min(1).max(500),
        resultado: z.enum(["concluido", "cancelada"]),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;
    const { data: sol, error: getErr } = await supabase
      .from("solicitacoes")
      .select("tipo, historico, status")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!sol) throw new Error("Solicitação não encontrada");
    if (sol.tipo !== "emergencia")
      throw new Error("Apenas emergências médicas podem ser encerradas assim");
    if (["concluido", "cancelada", "encaminhada"].includes(sol.status))
      throw new Error("Solicitação já encerrada");
    const hist = Array.isArray(sol.historico) ? sol.historico : [];
    const novoHist = [
      ...hist,
      {
        em: Date.now(),
        status: data.resultado,
        por: userId,
        motivo: data.motivo,
      },
    ];
    const { error: updErr } = await supabase
      .from("solicitacoes")
      .update({
        status: data.resultado,
        observacao_interna: `[Encerrada pela central] ${data.motivo}`,
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (updErr) throw new Error(updErr.message);
    return { ok: true };
  });


// Rejeita uma emergência médica com motivo obrigatório. Grava como cancelada.
export const rejeitarEmergencia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        protocolo: z.string().min(1).max(64),
        motivo: z.string().min(1).max(500),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;
    const { data: sol, error: getErr } = await supabase
      .from("solicitacoes")
      .select("tipo, historico, status")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!sol) throw new Error("Solicitação não encontrada");
    if (sol.tipo !== "emergencia")
      throw new Error("Apenas emergências médicas podem ser rejeitadas assim");
    if (["concluido", "cancelada", "encaminhada"].includes(sol.status))
      throw new Error("Solicitação já encerrada");
    const hist = Array.isArray(sol.historico) ? sol.historico : [];
    const novoHist = [
      ...hist,
      {
        em: Date.now(),
        status: "cancelada",
        por: userId,
        motivo: data.motivo,
      },
    ];
    const { error: updErr } = await supabase
      .from("solicitacoes")
      .update({
        status: "cancelada",
        observacao_interna: `[Rejeitada pela central] ${data.motivo}`,
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (updErr) throw new Error(updErr.message);
    return { ok: true };
  });

// Rejeita genericamente uma solicitação (qualquer tipo) com motivo obrigatório.
// Marca como cancelada e registra o motivo no histórico e na observação interna.
export const rejeitarSolicitacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        protocolo: z.string().min(1).max(64),
        motivo: z.string().min(1).max(500),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;
    const { data: sol, error: getErr } = await supabase
      .from("solicitacoes")
      .select("historico, status")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!sol) throw new Error("Solicitação não encontrada");
    if (["concluido", "cancelada", "encaminhada"].includes(sol.status))
      throw new Error("Solicitação já encerrada");
    const hist = Array.isArray(sol.historico) ? sol.historico : [];
    const novoHist = [
      ...hist,
      { em: Date.now(), status: "cancelada", por: userId, motivo: data.motivo },
    ];
    const { error: updErr } = await supabase
      .from("solicitacoes")
      .update({
        status: "cancelada",
        observacao_interna: `[Rejeitada pela central] ${data.motivo}`,
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (updErr) throw new Error(updErr.message);
    return { ok: true };
  });

// ============= Configurações da central (alertas de tempo) =============

const CENTRAL_ENUM = z.enum(["acessibilidade", "emergencia"]);

export const getConfiguracaoCentral = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ central: CENTRAL_ENUM }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase } = context as any;
    const { data: row, error } = await supabase
      .from("configuracoes_central")
      .select("central, alerta_designado_min, alerta_atendimento_min, alerta_triagem_min, link_publico_min, atualizada_em")
      .eq("central", data.central)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (
      row ?? {
        central: data.central,
        alerta_designado_min: 5,
        alerta_atendimento_min: 30,
        alerta_triagem_min: 3,
        link_publico_min: 60,
        atualizada_em: null,
      }
    );
  });

export const salvarConfiguracaoCentral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        central: CENTRAL_ENUM,
        alerta_designado_min: z.number().int().min(1).max(24 * 60),
        alerta_atendimento_min: z.number().int().min(1).max(24 * 60),
        alerta_triagem_min: z.number().int().min(1).max(24 * 60),
        link_publico_min: z.number().int().min(5).max(24 * 60).optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;
    const { error } = await supabase
      .from("configuracoes_central")
      .upsert(
        {
          central: data.central,
          alerta_designado_min: data.alerta_designado_min,
          alerta_atendimento_min: data.alerta_atendimento_min,
          alerta_triagem_min: data.alerta_triagem_min,
          ...(data.link_publico_min != null
            ? { link_publico_min: data.link_publico_min }
            : {}),
          atualizada_em: new Date().toISOString(),
          atualizada_por: userId,
        } as never,
        { onConflict: "central" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============= Reatribuir chamado a outro monitor =============

const STATUS_REATRIBUIVEIS = new Set([
  "designado",
  "ciencia_confirmada",
  "equipe_acionada",
  "a_caminho",
  "iniciado",
  "embarcado",
]);

export const reatribuirSolicitacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        protocolo: z.string().min(1).max(64),
        novoAtendenteUserId: z.string().uuid(),
        motivo: z.string().trim().max(500).optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureCentralStaff(context as any);
    const { supabase, userId } = context as any;

    const { data: alvo, error: alvoErr } = await supabase
      .from("atendentes")
      .select("status")
      .eq("user_id", data.novoAtendenteUserId)
      .maybeSingle();
    if (alvoErr) throw new Error(alvoErr.message);
    if (!alvo || alvo.status === "fora_de_servico") {
      throw new Error(
        "Atendente fora de serviço. Peça para entrar em serviço antes de reatribuir.",
      );
    }

    const { data: atual, error: getErr } = await supabase
      .from("solicitacoes")
      .select("historico, status, atendente_user_id")
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!atual) throw new Error("Solicitação não encontrada");
    if (!STATUS_REATRIBUIVEIS.has(atual.status)) {
      throw new Error("Este chamado não pode mais ser reatribuído.");
    }
    if (atual.atendente_user_id === data.novoAtendenteUserId) {
      // Idempotente: já está com este monitor — nada a fazer.
      return { ok: true, unchanged: true };
    }


    const hist = Array.isArray(atual.historico) ? atual.historico : [];
    const novoHist = [
      ...hist,
      {
        em: Date.now(),
        status: "reatribuido",
        por: userId,
        de: atual.atendente_user_id ?? null,
        para: data.novoAtendenteUserId,
        motivo: data.motivo ?? null,
      },
      { em: Date.now(), status: "designado", por: userId },
    ];

    const { error } = await supabase
      .from("solicitacoes")
      .update({
        status: "designado",
        atendente_user_id: data.novoAtendenteUserId,
        historico: novoHist as unknown as never,
      } as never)
      .eq("protocolo", data.protocolo);
    if (error) throw new Error(error.message);

    try {
      const { sendPushProtocolo } = await import("@/lib/push-publico.server");
      await sendPushProtocolo(data.protocolo, {
        title: `Solicitação ${data.protocolo}`,
        body: "Atendimento reatribuído a novo monitor",
        url: `/solicitacao/${data.protocolo}`,
        tag: `sbpc-sol-${data.protocolo}`,
      });
    } catch (e) {
      console.warn("[central] push reatribuição falhou:", e);
    }
    try {
      const { pushParaUsuarios } = await import("@/lib/push-equipe.server");
      await pushParaUsuarios([data.novoAtendenteUserId], {
        title: "Chamado reatribuído a você",
        body: `Protocolo ${data.protocolo} · abra o app do atendente`,
        url: "/atendente",
        tag: `sbpc-atend-${data.protocolo}`,
        requireInteraction: true,
      });
    } catch (e) {
      console.warn("[central] push atendente (reatribuição) falhou:", e);
    }
    return { ok: true };
  });
