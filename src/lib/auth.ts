import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";

export type AppRole =
  | "super"
  | "admin"
  | "coordenador"
  | "monitor_acessibilidade"
  | "monitor_libras"
  | "monitor_cuidador"
  | "equipe_medica"
  | "motorista"
  | "equipe_app"
  | "operador_central"
  | "coordenador_central"
  | "operador_acessibilidade"
  | "coordenador_acessibilidade"
  | "operador_emergencia"
  | "coordenador_emergencia"
  | "super_central"
  | "qrcode_operador"
  | "homologador";


export const ROLE_LABEL: Record<AppRole, string> = {
  super: "Superusuário",
  admin: "Administrador",
  coordenador: "Coordenador de equipe",
  monitor_acessibilidade: "Monitor",
  monitor_libras: "Monitor Libras",
  monitor_cuidador: "Monitor Cuidador",
  equipe_medica: "Equipe médica",
  motorista: "Motorista",
  equipe_app: "Equipe App",
  operador_central: "Operador da central (legado)",
  coordenador_central: "Coordenador da central (legado)",
  operador_acessibilidade: "Operador — Central de Acessibilidade",
  coordenador_acessibilidade: "Coordenador — Central de Acessibilidade",
  operador_emergencia: "Operador — Central de Emergências",
  coordenador_emergencia: "Coordenador — Central de Emergências",
  super_central: "Super central (acessibilidade + emergências)",
  qrcode_operador: "Operador de QR codes",
  homologador: "Homologador",

};

// Rótulo curto exibido na central para diferenciar tipos de monitor
export const ROLE_SHORT_LABEL: Partial<Record<AppRole, string>> = {
  monitor_acessibilidade: "monitor",
  monitor_libras: "libras",
  monitor_cuidador: "cuidador",
};

// Papéis legados: continuam válidos no banco (e nas checagens de permissão),
// mas não são mais oferecidos nem exibidos na interface de administração.
export const ROLES_LEGADOS: AppRole[] = [
  "coordenador",
  "equipe_medica",
  "operador_central",
  "coordenador_central",
];

export const isRoleLegado = (r: string) => (ROLES_LEGADOS as string[]).includes(r);

// Papéis que podem cadastrar/editar pontos de QR code na área /qrcodes
export const ROLES_QRCODE: AppRole[] = [
  "super",
  "admin",
  "coordenador",
  "qrcode_operador",
];


// Papéis que dão acesso à Central de Acessibilidade (atender/atribuir)
export const ROLES_CENTRAL_ACESSIBILIDADE: AppRole[] = [
  "super",
  "admin",
  "super_central",
  "coordenador",
  "coordenador_acessibilidade",
  "operador_acessibilidade",
  // legados
  "operador_central",
  "coordenador_central",
];

// Papéis que dão acesso à Central de Emergências
export const ROLES_CENTRAL_EMERGENCIA: AppRole[] = [
  "super",
  "admin",
  "super_central",
  "coordenador",
  "coordenador_emergencia",
  "operador_emergencia",
  // legados
  "operador_central",
  "coordenador_central",
];

// União: qualquer pessoa da equipe das centrais (usado para gating amplo)
export const ROLES_CENTRAL: AppRole[] = Array.from(
  new Set<AppRole>([...ROLES_CENTRAL_ACESSIBILIDADE, ...ROLES_CENTRAL_EMERGENCIA]),
);

// Todos os tipos de monitor têm o mesmo fluxo de atendimento
export const ROLES_MONITOR: AppRole[] = [
  "monitor_acessibilidade",
  "monitor_libras",
  "monitor_cuidador",
];

export const ROLES_ATENDENTE: AppRole[] = [
  ...ROLES_MONITOR,
  "motorista",
  "equipe_medica",
];

// Papéis que a Equipe App pode ver e atribuir na gestão de usuários.
export const ROLES_EQUIPE_APP_GERENCIAVEIS: AppRole[] = [
  "monitor_acessibilidade",
  "monitor_libras",
  "monitor_cuidador",
  "motorista",
];


export const EMAIL_DOMAIN = "sbpc.local";
export const usernameToEmail = (u: string) =>
  u.includes("@") ? u.trim().toLowerCase() : `${u.trim().toLowerCase()}@${EMAIL_DOMAIN}`;
export const emailToUsername = (e: string | null | undefined) =>
  (e ?? "").split("@")[0];

export type AuthState = {
  loading: boolean;
  session: Session | null;
  username: string | null;
  roles: AppRole[];
  rolesLoaded: boolean;
  // Homologação
  homologAtivo: boolean;
  homologPapelAtivo: string | null;
  refreshHomolog: () => Promise<void>;
};

// Lista global de listeners para invalidar a sessão de homologação em toda a app
const homologListeners = new Set<() => void>();
export function notifyHomologChanged() {
  homologListeners.forEach((fn) => {
    try { fn(); } catch { /* noop */ }
  });
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [rolesLoaded, setRolesLoaded] = useState(false);
  const [homologAtivo, setHomologAtivo] = useState(false);
  const [homologPapelAtivo, setHomologPapelAtivo] = useState<string | null>(null);

  // Fluxo de homologação removido: nenhum usuário entra em modo homologação.
  const fetchHomolog = async (_uid?: string, _hasHomologRole?: boolean) => {
    setHomologAtivo(false);
    setHomologPapelAtivo(null);
  };


  useEffect(() => {
    let mounted = true;
    const fetchAll = async (uid: string | undefined) => {
      if (!uid) {
        if (mounted) {
          setRoles([]);
          setRolesLoaded(true);
          setHomologAtivo(false);
          setHomologPapelAtivo(null);
        }
        return;
      }
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", uid);
      if (!mounted) return;
      const rs = (data ?? []).map((r) => r.role as AppRole);
      setRoles(rs);
      setRolesLoaded(true);
      await fetchHomolog(uid, rs.includes("homologador"));
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      fetchAll(data.session?.user.id).finally(() => mounted && setLoading(false));
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setRolesLoaded(false);
      fetchAll(s?.user.id);
    });

    const listener = () => {
      supabase.auth.getSession().then(({ data }) => {
        const uid = data.session?.user.id;
        if (!uid) return;
        supabase.from("user_roles").select("role").eq("user_id", uid).then(({ data: rd }) => {
          const rs = (rd ?? []).map((r) => r.role as AppRole);
          fetchHomolog(uid, rs.includes("homologador"));
        });
      });
    };
    homologListeners.add(listener);

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
      homologListeners.delete(listener);
    };
  }, []);

  const refreshHomolog = async () => {
    const uid = session?.user.id;
    await fetchHomolog(uid, roles.includes("homologador"));
  };

  return {
    loading,
    session,
    username: emailToUsername(session?.user.email),
    roles,
    rolesLoaded,
    homologAtivo,
    homologPapelAtivo,
    refreshHomolog,
  };
}

export const hasAnyRole = (have: AppRole[], need: AppRole[]) =>
  need.some((r) => have.includes(r));

// Fluxo de homologação removido: nunca concede bypass de papéis.
export const isHomologadorAtivo = (_a: Pick<AuthState, "roles" | "homologAtivo">) => false;


// Equipe App (sem admin/super) só enxerga a gestão de usuários no /admin.
// Enquanto os papéis ainda não carregaram, assumimos o modo restrito para não
// exibir os demais cards por um instante.
export const isEquipeAppSomenteUsuarios = (
  a: Pick<AuthState, "roles" | "rolesLoaded">,
) => {
  const ehAdmin = a.roles.some((r) => r === "admin" || r === "super");
  if (ehAdmin) return false;
  if (!a.rolesLoaded) return true;
  return a.roles.includes("equipe_app");
};


