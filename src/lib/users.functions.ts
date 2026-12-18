import { blockPublicationAccountSeeding } from "./publication-safety";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ROLES = [
  "super",
  "admin",
  "coordenador",
  "monitor_acessibilidade",
  "monitor_libras",
  "monitor_cuidador",
  "equipe_medica",
  "motorista",
  "equipe_app",
  "operador_central",
  "coordenador_central",
  "operador_acessibilidade",
  "coordenador_acessibilidade",
  "operador_emergencia",
  "coordenador_emergencia",
  "super_central",
  "qrcode_operador",
  "homologador",
] as const;


const RoleEnum = z.enum(ROLES);
const UsernameSchema = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/, "Use apenas letras, números, ponto, hífen ou underline");
const EmailSchema = z.string().trim().toLowerCase().email("Email inválido").max(255);
const PhoneSchema = z
  .string()
  .trim()
  .min(8, "Telefone muito curto")
  .max(32, "Telefone muito longo");
const EMAIL_DOMAIN = "sbpc.local";
const toEmail = (u: string) => (u.includes("@") ? u.toLowerCase() : `${u.toLowerCase()}@${EMAIL_DOMAIN}`);

/**
 * Monta um link que aponta direto para o app usando `token_hash`, imune a
 * prefetch de scanners de email (que consomem o `/verify?token=...` padrão).
 * `redirectTo` deve ser a URL da tela `/definir-senha`.
 */
function buildAppSetupLink(
  linkData: any,
  type: "invite" | "recovery",
  redirectTo: string | undefined,
): string | null {
  const props = linkData?.properties ?? {};
  const hashed = props.hashed_token ?? props.token_hash ?? null;
  if (hashed && redirectTo) {
    const u = new URL(redirectTo);
    u.searchParams.set("token_hash", hashed);
    u.searchParams.set("type", type);
    return u.toString();
  }
  return props.action_link ?? null;
}

// Dispara email de recuperação de senha usando o cliente publishable
// (a Admin API não expõe envio direto de recovery). Serve tanto para
// usuários confirmados quanto para reenvio a quem já tem conta.
async function sendRecoveryEmail(email: string, redirectTo?: string) {
  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw new Error(error.message);
}

// Envia email de convite para novo usuário (cria a conta unconfirmed e envia).
async function sendInviteEmail(
  admin: any,
  email: string,
  metadata: Record<string, unknown>,
  redirectTo?: string,
) {
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: metadata,
    redirectTo,
  });
  if (error) throw new Error(error.message);
  return data.user;
}



async function ensureAdmin(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId)
    .in("role", ["admin", "super"]);
  if (!data || data.length === 0) throw new Error("Acesso negado: apenas admin/super");
}

// Gestão de usuários: admin/super têm poder total; equipe_app pode gerenciar
// apenas contas de monitor, monitor libras, monitor cuidador e motorista.
type NivelGestor = "admin" | "equipe_app";

const ROLES_EQUIPE_APP = [
  "monitor_acessibilidade",
  "monitor_libras",
  "monitor_cuidador",
  "motorista",
] as const;

async function ensureGestorUsuarios(ctx: { supabase: any; userId: string }): Promise<NivelGestor> {
  // Lê os papéis com o cliente administrativo: não depende de política RLS
  // na leitura dos próprios papéis (o userId já vem do token validado).
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId);
  const roles = (data ?? []).map((r: any) => r.role as string);
  if (roles.includes("admin") || roles.includes("super")) return "admin";
  if (roles.includes("equipe_app")) return "equipe_app";
  throw new Error("Acesso negado: apenas admin/super ou Equipe App");
}

const ERRO_EQUIPE_APP =
  "Acesso negado: Equipe App só pode gerenciar contas de monitor, libras, cuidador e motorista";

function assertPapeisPermitidos(nivel: NivelGestor, roles: string[]) {
  if (nivel === "admin") return;
  if (!roles.every((r) => (ROLES_EQUIPE_APP as readonly string[]).includes(r))) {
    throw new Error(ERRO_EQUIPE_APP);
  }
}

async function assertAlvoGerenciavel(nivel: NivelGestor, targetUserId: string) {
  if (nivel === "admin") return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", targetUserId);
  const roles = (data ?? []).map((r: any) => r.role as string);
  if (!roles.every((r) => (ROLES_EQUIPE_APP as readonly string[]).includes(r))) {
    throw new Error(ERRO_EQUIPE_APP);
  }
}



// NOTE: A previous public, unauthenticated seed function was removed. Initial
// admin/super accounts are now provisioned out-of-band via the Lovable Cloud
// Users panel; subsequent staff accounts are created through the admin UI
// (UsuariosAdmin) by an already-authenticated admin or super.

// Seed demo operational accounts (one per role). Admin/super only. Idempotent.
export const seedDemoAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ created: string[]; ensured: string[]; total: number }> => { blockPublicationAccountSeeding(); });

// Seed full operational test accounts covering every role. Admin/super only. Idempotent.
export const seedTestAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ created: string[]; ensured: string[]; total: number }> => { blockPublicationAccountSeeding(); });

// Seed dos homologadores iniciais (equipe_app + qrcode_operador + homologador).
// Envia convite por email para cada um definir a própria senha.
export const seedHomologadores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ redirectTo: z.string().url().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context as any);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const seeds = ([] as Array<{ "email": string; "nome": string; "tel": string }>);
    const roles: string[] = ["equipe_app", "qrcode_operador", "homologador"];
    const created: string[] = [];
    const ensured: string[] = [];
    const invites: { email: string; link: string | null; error?: string }[] = [];

    for (const s of seeds) {
      const email = s.email.trim().toLowerCase();
      let userId: string | undefined;
      const { data: list } = await supabaseAdmin.auth.admin.listUsers();
      const existing = list.users.find((u) => (u.email ?? "").toLowerCase() === email);
      const meta = {
        username: email.split("@")[0],
        nome: s.nome,
        nome_completo: s.nome,
        telefone: s.tel,
      };

      try {
        if (existing) {
          userId = existing.id;
          // Envia email de recuperação (funciona para confirmed e unconfirmed).
          await sendRecoveryEmail(email, data.redirectTo);
        } else {
          const user = await sendInviteEmail(supabaseAdmin, email, meta, data.redirectTo);
          userId = user?.id;
          if (userId) created.push(email);
        }
      } catch (err: any) {
        // Registra sem link se falhar — a UI mostra "sem email"
        invites.push({ email, link: null, error: String(err?.message ?? err) });
        continue;
      }
      if (!userId) continue;

      await supabaseAdmin
        .from("profiles")
        .update({ nome_completo: s.nome, telefone: s.tel, nome: s.nome })
        .eq("id", userId);

      for (const role of roles) {
        await supabaseAdmin
          .from("user_roles")
          .upsert({ user_id: userId, role: role as any }, { onConflict: "user_id,role" });
      }
      ensured.push(email);

      // Gera link PKCE como fallback copiável, caso o email não chegue.
      try {
        const type = existing ? "recovery" : "invite";
        const { data: linkData } = await supabaseAdmin.auth.admin.generateLink({
          type,
          email,
        } as any);
        invites.push({ email, link: buildAppSetupLink(linkData as any, type, data.redirectTo) });
      } catch {
        invites.push({ email, link: null });
      }


    }
    return { created, ensured, invites };
  });


// Reenvia link de definição de senha para usuários com papéis de monitor
// (monitor_acessibilidade, monitor_libras, monitor_cuidador) que ainda não
// tenham feito login (senha ainda não definida). Admin/super only.
export const reenviarLinksMonitoresSemSenha = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ redirectTo: z.string().url().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const alvos = ["monitor_acessibilidade", "monitor_libras", "monitor_cuidador"];
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("role", alvos as any);
    const userIds = Array.from(new Set((roles ?? []).map((r: any) => r.user_id)));
    if (userIds.length === 0) return { enviados: [], falhas: [], ignorados: [] };

    // Paginar auth.admin.listUsers para varrer toda a base.
    const authUsers: any[] = [];
    let page = 1;
    for (;;) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw new Error(error.message);
      authUsers.push(...list.users);
      if (list.users.length < 200) break;
      page += 1;
      if (page > 20) break;
    }
    const authById = new Map(authUsers.map((u) => [u.id, u]));

    const enviados: { email: string }[] = [];
    const falhas: { email: string; motivo: string }[] = [];
    const ignorados: { email: string; motivo: string }[] = [];

    for (const uid of userIds) {
      const u = authById.get(uid);
      if (!u?.email) {
        ignorados.push({ email: `(sem email) ${uid}`, motivo: "usuário sem email" });
        continue;
      }
      if (u.last_sign_in_at) {
        ignorados.push({ email: u.email, motivo: "já fez login" });
        continue;
      }
      try {
        await sendRecoveryEmail(u.email, data.redirectTo);
        enviados.push({ email: u.email });
      } catch (err: any) {
        falhas.push({ email: u.email, motivo: String(err?.message ?? err) });
      }
      await new Promise((r) => setTimeout(r, 150));
    }

    return { enviados, falhas, ignorados };
  });




export const listUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureGestorUsuarios(context as any);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, username, nome, nome_completo, telefone, created_at")
      .order("created_at", { ascending: true });
    const { data: roles } = await supabaseAdmin.from("user_roles").select("user_id, role");
    const { data: atendentes } = await supabaseAdmin
      .from("atendentes")
      .select("user_id, veiculo_tipo");
    const veiculoById = new Map(
      (atendentes ?? []).map((a: any) => [a.user_id, a.veiculo_tipo ?? null]),
    );
    const { data: authList } = await supabaseAdmin.auth.admin.listUsers();
    const authById = new Map(authList.users.map((u) => [u.id, u]));
    return (profiles ?? []).map((p) => {
      const u = authById.get(p.id);
      return {
        ...p,
        email: u?.email ?? null,
        last_sign_in_at: u?.last_sign_in_at ?? null,
        confirmed: !!u?.email_confirmed_at,
        roles: (roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role as string),
        veiculo_tipo: (veiculoById.get(p.id) ?? null) as string | null,
      };
    });
  });

const VeiculoEnum = z.enum(["cadeira_rodas", "mobilidade_reduzida"]);

export const setVeiculoMotorista = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        veiculo: VeiculoEnum.nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const nivel = await ensureGestorUsuarios(context as any);
    await assertAlvoGerenciavel(nivel, data.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("atendentes")
      .select("papel")
      .eq("user_id", data.userId)
      .maybeSingle();
    if (existing) {
      const { error } = await supabaseAdmin
        .from("atendentes")
        .update({ veiculo_tipo: data.veiculo, atualizada_em: new Date().toISOString() } as never)
        .eq("user_id", data.userId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin
        .from("atendentes")
        .insert({
          user_id: data.userId,
          papel: "motorista",
          status: "fora_de_servico",
          veiculo_tipo: data.veiculo,
        } as never);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });


export const createUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        email: EmailSchema,
        nome_completo: z.string().trim().min(1).max(120),
        telefone: PhoneSchema,
        roles: z.array(RoleEnum).min(1).max(8),
        sendInvite: z.boolean().optional().default(true),
        redirectTo: z.string().url().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const nivel = await ensureGestorUsuarios(context as any);
    assertPapeisPermitidos(nivel, data.roles);

    if (data.roles.includes("super")) {
      throw new Error("Não é permitido criar novos superusuários");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email;
    const username = email.split("@")[0];
    const meta = {
      username,
      nome: data.nome_completo,
      nome_completo: data.nome_completo,
      telefone: data.telefone,
    };
    // Cria a conta E dispara o email de convite (Supabase envia template padrão).
    // Exceção: emails sintéticos @sbpc.local nunca recebem convite real
    // (domínio interno sem caixa postal); a conta é criada já confirmada
    // para permitir login imediato com a senha definida via /admin.
    const isSintetico = email.endsWith(`@${EMAIL_DOMAIN}`);
    let userId: string;
    let emailSent = false;
    let emailError: string | null = null;
    if (data.sendInvite && !isSintetico) {
      try {
        const user = await sendInviteEmail(supabaseAdmin, email, meta, data.redirectTo);
        if (!user) throw new Error("inviteUserByEmail não retornou usuário");
        userId = user.id;
        emailSent = true;
      } catch (err: any) {
        // Fallback: se o convite falhar (ex.: email já registrado), tenta criar sem envio.
        const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
          email,
          email_confirm: false,
          user_metadata: meta,
        });
        if (error || !created.user) {
          throw new Error(`Falha ao criar usuário: ${error?.message ?? err?.message ?? "desconhecido"}`);
        }
        userId = created.user.id;
        emailError = String(err?.message ?? err);
      }
    } else {
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        email_confirm: isSintetico, // sintético já nasce confirmado
        user_metadata: meta,
      });
      if (error || !created.user) throw new Error(error?.message ?? "Falha ao criar usuário");
      userId = created.user.id;
    }


    // Garante colunas de perfil (o trigger cobre, mas reforçamos aqui)
    await supabaseAdmin
      .from("profiles")
      .update({ nome_completo: data.nome_completo, telefone: data.telefone, nome: data.nome_completo })
      .eq("id", userId);
    for (const role of data.roles) {
      await supabaseAdmin
        .from("user_roles")
        .upsert({ user_id: userId, role }, { onConflict: "user_id,role" });
    }

    // Link PKCE como fallback copiável caso o email não chegue.
    let inviteLink: string | null = null;
    if (data.sendInvite) {
      try {
        const { data: linkData } = await supabaseAdmin.auth.admin.generateLink({
          type: "invite",
          email,
          options: data.redirectTo ? { redirectTo: data.redirectTo } : undefined,
        });
        inviteLink = buildAppSetupLink(linkData as any, "invite", data.redirectTo);
      } catch {
        // ignore — link é apenas fallback
      }
    }
    return { id: userId, inviteLink, emailSent, emailError };
  });


export const sendPasswordSetupLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        redirectTo: z.string().url().optional(),
        type: z.enum(["invite", "recovery"]).optional().default("recovery"),
        sendEmail: z.boolean().optional().default(true),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const nivel = await ensureGestorUsuarios(context as any);
    await assertAlvoGerenciavel(nivel, data.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: authUser, error: getErr } = await supabaseAdmin.auth.admin.getUserById(data.userId);
    if (getErr || !authUser.user?.email) throw new Error(getErr?.message ?? "Usuário sem email");
    const email = authUser.user.email;

    // Dispara o email de verdade (opcional — o envio por WhatsApp só precisa do link).
    let emailSent = false;
    let emailError: string | null = null;
    if (data.sendEmail) {
      try {
        await sendRecoveryEmail(email, data.redirectTo);
        emailSent = true;
      } catch (err: any) {
        emailError = String(err?.message ?? err);
      }
    }


    // Gera link PKCE como fallback copiável.
    let link: string | null = null;
    try {
      const { data: linkData } = await supabaseAdmin.auth.admin.generateLink({
        type: data.type,
        email,
        options: data.redirectTo ? { redirectTo: data.redirectTo } : undefined,
      });
      link = buildAppSetupLink(linkData as any, data.type, data.redirectTo);
    } catch {
      // fallback opcional
    }
    return { link, email, emailSent, emailError };
  });


export const updateUserInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        nome_completo: z.string().trim().min(1).max(120).optional(),
        telefone: PhoneSchema.optional(),
        email: EmailSchema.optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const nivel = await ensureGestorUsuarios(context as any);
    await assertAlvoGerenciavel(nivel, data.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const profileUpd: { nome_completo?: string; nome?: string; telefone?: string } = {};
    if (data.nome_completo) {
      profileUpd.nome_completo = data.nome_completo;
      profileUpd.nome = data.nome_completo;
    }
    if (data.telefone) profileUpd.telefone = data.telefone;
    if (Object.keys(profileUpd).length) {
      await supabaseAdmin.from("profiles").update(profileUpd).eq("id", data.userId);
    }
    if (data.email) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { email: data.email });
      if (error) throw new Error(error.message);
      await supabaseAdmin.from("profiles").update({ username: data.email.split("@")[0] }).eq("id", data.userId);
    }
    return { ok: true };
  });

export const deleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const nivel = await ensureGestorUsuarios(context as any);
    await assertAlvoGerenciavel(nivel, data.userId);

    if (data.userId === (context as any).userId) throw new Error("Você não pode excluir a própria conta");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Block deleting protected accounts unless caller is super
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("username")
      .eq("id", data.userId)
      .maybeSingle();
    if (profile?.username === "super" || profile?.username === "admin") {
      const { data: isSuper } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", (context as any).userId)
        .eq("role", "super");
      if (!isSuper || isSuper.length === 0) throw new Error("Apenas super pode excluir contas protegidas");
    }
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updatePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ userId: z.string().uuid(), password: z.string().min(6).max(128) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const nivel = await ensureGestorUsuarios(context as any);
    await assertAlvoGerenciavel(nivel, data.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      password: data.password,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setUserRoles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ userId: z.string().uuid(), roles: z.array(RoleEnum).min(1).max(5) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const nivel = await ensureGestorUsuarios(context as any);
    assertPapeisPermitidos(nivel, data.roles);
    await assertAlvoGerenciavel(nivel, data.userId);
    if (nivel !== "admin" && data.userId === (context as any).userId) {
      throw new Error(ERRO_EQUIPE_APP);
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Determine if target already has the super role (only the seeded super may keep it)
    const { data: existing } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", data.userId);
    const wasSuper = (existing ?? []).some((r) => r.role === "super");
    const wantsSuper = data.roles.includes("super");
    if (wantsSuper && !wasSuper) {
      throw new Error("Não é permitido promover usuários a superusuário");
    }
    if (!wantsSuper && wasSuper) {
      throw new Error("Não é permitido remover o papel de superusuário");
    }
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    for (const role of data.roles) {
      await supabaseAdmin.from("user_roles").insert({ user_id: data.userId, role });
    }
    return { ok: true };
  });

// Seed 20 contas dedicadas para operadores de QR code (qrcode01..qrcode20).
// Cada conta recebe o papel "qrcode_operador" e senha fixa fornecida pela coordenação.
// Idempotente: se já existir, apenas garante o papel e mantém a senha atual.
// Operational QR operator accounts/passwords are omitted from publication.

export const seedQrCodeOperadores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ created: string[]; ensured: string[]; total: number }> => { blockPublicationAccountSeeding(); });

// =====================================================================
// Cadastro em lote a partir da planilha usuarios-cadastrar-2.xlsx.
// - Dedup por email; papéis se somam quando a mesma pessoa aparece em
//   mais de uma aba.
// - Motoristas compartilham o mesmo email na planilha; recebem login
//   sintético <primeironome>@sbpc.local e senha aleatória (o próprio
//   motorista define no 1º acesso via link de recuperação).
// - "equipe projeto" só garante o papel equipe_app; não reenvia convite
//   se o usuário já estiver confirmado (evita spam nos homologadores
//   que já definiram senha).
// Idempotente: se o email já existir, apenas garante papéis/telefone.
// =====================================================================

type SeedRow = {
  email: string;
  nome: string;
  tel: string;
  roles: string[];
  // Se true, cria com senha aleatória + email_confirm; usado nos
  // motoristas que compartilham o mesmo email real na planilha.
  syntheticLogin?: boolean;
  // Para syntheticLogin: guardamos o email real da planilha para exibição.
  realEmail?: string;
  // Se true, não envia convite/recovery para quem ainda não confirmou.
  // Usado no "equipe projeto" (homologadores já convidados antes).
  skipInvite?: boolean;
};

function buildPlanilhaSeeds(): SeedRow[] {
  const rows: SeedRow[] = [];
  const add = (r: SeedRow) => {
    const key = r.email.trim().toLowerCase();
    const existing = rows.find((x) => x.email === key);
    if (existing) {
      for (const role of r.roles) if (!existing.roles.includes(role)) existing.roles.push(role);
      if (!existing.tel && r.tel) existing.tel = r.tel;
      return;
    }
    rows.push({ ...r, email: key });
  };

  // libras -> monitor_libras
  const libras: Array<[string, string, string]> = [];
  for (const [nome, tel, email] of libras) add({ email, nome, tel, roles: ["monitor_libras"] });

  // operador central acessibilidade
  const ops: Array<[string, string, string]> = [];
  for (const [nome, tel, email] of ops) add({ email, nome, tel, roles: ["operador_acessibilidade"] });

  // supervisor acessibilidade -> coordenador_acessibilidade
  const sup: Array<[string, string, string]> = [];
  for (const [nome, tel, email] of sup) add({ email, nome, tel, roles: ["coordenador_acessibilidade"] });

  // motoristas -> login sintético <primeironome>@sbpc.local
  const mot: Array<[string, string, string, string]> = [];
  for (const [nome, tel, realEmail, uname] of mot) {
    add({
      email: `${uname}@sbpc.local`,
      nome,
      tel,
      roles: ["motorista"],
      syntheticLogin: true,
      realEmail,
    });
  }

  // monitor -> monitor_acessibilidade
  const mon: Array<[string, string, string]> = [];
  for (const [nome, tel, email] of mon) add({ email, nome, tel, roles: ["monitor_acessibilidade"] });

  // equipe projeto -> equipe_app (não reenviar convite p/ quem já confirmou)
  const proj: Array<[string, string, string]> = [];
  for (const [nome, tel, email] of proj) add({ email, nome, tel, roles: ["equipe_app"], skipInvite: true });

  // cuidador -> monitor_cuidador
  const cui: Array<[string, string, string]> = [];
  for (const [nome, tel, email] of cui) add({ email, nome, tel, roles: ["monitor_cuidador"] });

  return rows;
}

function randomPassword() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return "sbpc-" + Array.from(bytes, (b) => b.toString(36)).join("").slice(0, 16);
}

export const seedUsuariosPlanilha = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ redirectTo: z.string().url().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const seeds = buildPlanilhaSeeds();

    const created: string[] = [];
    const ensured: string[] = [];
    const invites: Array<{
      email: string;
      nome: string;
      link: string | null;
      password?: string;
      realEmail?: string;
      note?: string;
      error?: string;
    }> = [];

    const { data: list } = await supabaseAdmin.auth.admin.listUsers();
    const authIndex = new Map(
      list.users.map((u) => [(u.email ?? "").toLowerCase(), u]),
    );

    for (const s of seeds) {
      const email = s.email;
      const meta = {
        username: email.split("@")[0],
        nome: s.nome,
        nome_completo: s.nome,
        telefone: s.tel,
      };
      let userId: string | undefined;
      let note: string | undefined;
      let genPassword: string | undefined;
      const existing = authIndex.get(email);

      try {
        if (existing) {
          userId = existing.id;
          note = existing.email_confirmed_at ? "já confirmado" : "já existia (pendente)";
        } else if (s.syntheticLogin) {
          genPassword = randomPassword();
          const { data: cr, error } = await supabaseAdmin.auth.admin.createUser({
            email,
            password: genPassword,
            email_confirm: true,
            user_metadata: meta,
          });
          if (error || !cr.user) throw new Error(error?.message ?? "createUser falhou");
          userId = cr.user.id;
          created.push(email);
          note = "login sintético — senha aleatória gerada";
        } else if (s.skipInvite) {
          // Não convidar de novo; só cria conta unconfirmed se não existir.
          const { data: cr, error } = await supabaseAdmin.auth.admin.createUser({
            email,
            email_confirm: false,
            user_metadata: meta,
          });
          if (error || !cr.user) throw new Error(error?.message ?? "createUser falhou");
          userId = cr.user.id;
          created.push(email);
          note = "criado sem convite (equipe projeto)";
        } else {
          const user = await sendInviteEmail(supabaseAdmin, email, meta, data.redirectTo);
          userId = user?.id;
          if (userId) created.push(email);
        }
      } catch (err: any) {
        invites.push({ email, nome: s.nome, link: null, error: String(err?.message ?? err) });
        continue;
      }
      if (!userId) continue;

      // Atualiza perfil
      await supabaseAdmin
        .from("profiles")
        .update({ nome_completo: s.nome, telefone: s.tel || null, nome: s.nome })
        .eq("id", userId);

      // Garante papéis (soma, não substitui)
      for (const role of s.roles) {
        await supabaseAdmin
          .from("user_roles")
          .upsert({ user_id: userId, role: role as any }, { onConflict: "user_id,role" });
      }
      ensured.push(email);

      // Gera link copiável (recovery p/ existentes/sintéticos, invite p/ novos)
      let link: string | null = null;
      if (!s.skipInvite || !existing?.email_confirmed_at) {
        try {
          const type = existing || s.syntheticLogin ? "recovery" : "invite";
          const { data: linkData } = await supabaseAdmin.auth.admin.generateLink({
            type,
            email,
          } as any);
          link = buildAppSetupLink(linkData as any, type, data.redirectTo);
        } catch {
          link = null;
        }
      }

      invites.push({
        email,
        nome: s.nome,
        link,
        password: genPassword,
        realEmail: s.realEmail,
        note,
      });
    }

    return { created, ensured, invites, total: seeds.length };
  });


// ── Carga em lote: planilha "Cadastro_App" ────────────────────────────────
const CADASTRO_APP_SEEDS: Array<{ nome: string; tel: string; email: string; role: string }> = [];

export const seedCadastroApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ redirectTo: z.string().url().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const created: string[] = [];
    const ensured: string[] = [];
    const invites: Array<{
      email: string;
      nome: string;
      link: string | null;
      note?: string;
      error?: string;
    }> = [];

    const { data: list } = await supabaseAdmin.auth.admin.listUsers();
    const authIndex = new Map(list.users.map((u) => [(u.email ?? "").toLowerCase(), u]));

    for (const s of CADASTRO_APP_SEEDS) {
      const email = s.email.toLowerCase();
      const meta = {
        username: email.split("@")[0],
        nome: s.nome,
        nome_completo: s.nome,
        telefone: s.tel,
      };
      const existing = authIndex.get(email);
      let userId: string | undefined;
      let note: string | undefined;

      try {
        if (existing) {
          userId = existing.id;
          note = existing.email_confirmed_at ? "já existia (confirmado)" : "já existia (sem senha)";
          try {
            await sendRecoveryEmail(email, data.redirectTo);
            note += " — link de senha reenviado";
          } catch (e: any) {
            note += ` — falha ao reenviar email: ${String(e?.message ?? e)}`;
          }
        } else {
          const user = await sendInviteEmail(supabaseAdmin, email, meta, data.redirectTo);
          userId = user?.id;
          if (userId) created.push(email);
        }
      } catch (err: any) {
        invites.push({ email, nome: s.nome, link: null, error: String(err?.message ?? err) });
        continue;
      }
      if (!userId) continue;

      await supabaseAdmin
        .from("profiles")
        .update({ nome_completo: s.nome, telefone: s.tel || null, nome: s.nome })
        .eq("id", userId);

      await supabaseAdmin
        .from("user_roles")
        .upsert({ user_id: userId, role: s.role as any }, { onConflict: "user_id,role" });
      ensured.push(email);

      let link: string | null = null;
      try {
        const type = existing ? "recovery" : "invite";
        const { data: linkData } = await supabaseAdmin.auth.admin.generateLink({
          type,
          email,
        } as any);
        link = buildAppSetupLink(linkData as any, type, data.redirectTo);
      } catch {
        link = null;
      }

      invites.push({ email, nome: s.nome, link, note });
    }

    return { created, ensured, invites, total: CADASTRO_APP_SEEDS.length };
  });
