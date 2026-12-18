import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  listUsers,
  createUser,
  deleteUser,
  updatePassword,
  setUserRoles,
  sendPasswordSetupLink,
  updateUserInfo,
  seedDemoAccounts,
  seedTestAccounts,
  seedQrCodeOperadores,
  seedHomologadores,
  seedUsuariosPlanilha,
  seedCadastroApp,
  reenviarLinksMonitoresSemSenha,
  setVeiculoMotorista,
} from "@/lib/users.functions";


import { ROLE_LABEL, isRoleLegado, ROLES_EQUIPE_APP_GERENCIAVEIS, type AppRole, useAuth } from "@/lib/auth";
import { normalizarNumeroWhatsapp, linkWhatsapp } from "@/lib/whatsapp-emergencia";
import { supabase } from "@/integrations/supabase/client";


const ALL_ROLES: AppRole[] = [
  "admin",
  "monitor_acessibilidade",
  "monitor_libras",
  "monitor_cuidador",
  "motorista",
  "equipe_app",
  "operador_acessibilidade",
  "coordenador_acessibilidade",
  "operador_emergencia",
  "coordenador_emergencia",
  "super_central",
  "qrcode_operador",
  "homologador",
];


type UserRow = {
  id: string;
  username: string;
  nome: string | null;
  nome_completo: string | null;
  telefone: string | null;
  email: string | null;
  last_sign_in_at: string | null;
  confirmed: boolean;
  roles: string[];
  veiculo_tipo?: string | null;
  created_at: string;
};


import { resolvePublicOrigin } from "@/lib/public-origin";

const buildRedirectTo = () =>
  typeof window !== "undefined"
    ? `${resolvePublicOrigin(window.location.origin)}/definir-senha`
    : undefined;

export function UsuariosAdmin() {
  const auth = useAuth();
  const fnList = useServerFn(listUsers);
  const fnCreate = useServerFn(createUser);
  const fnDelete = useServerFn(deleteUser);
  const fnPwd = useServerFn(updatePassword);
  const fnRoles = useServerFn(setUserRoles);
  const fnVeiculo = useServerFn(setVeiculoMotorista);

  const fnLink = useServerFn(sendPasswordSetupLink);
  const fnUpdateInfo = useServerFn(updateUserInfo);
  const fnSeedDemo = useServerFn(seedDemoAccounts);
  const fnSeedTest = useServerFn(seedTestAccounts);
  const fnSeedQr = useServerFn(seedQrCodeOperadores);
  const fnSeedHomolog = useServerFn(seedHomologadores);
  const fnSeedPlanilha = useServerFn(seedUsuariosPlanilha);
  const fnSeedCadastroApp = useServerFn(seedCadastroApp);
  const fnReenviarMonitores = useServerFn(reenviarLinksMonitoresSemSenha);
  const [seeding, setSeeding] = useState(false);
  const [seedingTest, setSeedingTest] = useState(false);
  const [seedingQr, setSeedingQr] = useState(false);
  const [seedingHomolog, setSeedingHomolog] = useState(false);
  const [seedingPlanilha, setSeedingPlanilha] = useState(false);
  const [seedingCadastroApp, setSeedingCadastroApp] = useState(false);
  const [reenviandoMonitores, setReenviandoMonitores] = useState(false);
  const [planilhaResult, setPlanilhaResult] = useState<string | null>(null);

  const handleReenviarMonitores = async () => {
    if (!confirm(
      "Reenviar link de definição de senha para todos os monitores (acessibilidade, libras, cuidador) que ainda não fizeram login?"
    )) return;
    setReenviandoMonitores(true);
    try {
      const r: any = await fnReenviarMonitores({ data: { redirectTo: buildRedirectTo() } });
      const linhas: string[] = [];
      linhas.push(`Enviados (${r.enviados.length}):`);
      linhas.push(...r.enviados.map((e: any) => `  ✓ ${e.email}`));
      if (r.falhas.length) {
        linhas.push("", `Falhas (${r.falhas.length}):`);
        linhas.push(...r.falhas.map((e: any) => `  ✗ ${e.email} — ${e.motivo}`));
      }
      if (r.ignorados.length) {
        linhas.push("", `Ignorados (${r.ignorados.length}):`);
        linhas.push(...r.ignorados.map((e: any) => `  – ${e.email} (${e.motivo})`));
      }
      setPlanilhaResult(linhas.join("\n"));
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setReenviandoMonitores(false);
    }
  };


  const handleSeedPlanilha = async () => {
    if (!confirm(
      "Cadastrar em lote todos os usuários da planilha 'usuarios-cadastrar-2'?\n\n" +
      "• Usuários novos: convite por email + link copiável\n" +
      "• Motoristas: login <primeironome>@sbpc.local com senha aleatória (link p/ trocar)\n" +
      "• Equipe do projeto: só garante o papel equipe_app (sem reenvio de convite)\n" +
      "• Já existentes: soma papéis, mantém senha atual\n\n" +
      "Idempotente — pode rodar de novo sem problema."
    )) return;
    setSeedingPlanilha(true);
    setPlanilhaResult(null);
    try {
      const r: any = await fnSeedPlanilha({ data: { redirectTo: buildRedirectTo() } });
      const linhas = (r.invites ?? []).map((i: any) => {
        const parts = [
          i.nome,
          i.email,
          i.realEmail ? `(email real: ${i.realEmail})` : "",
          i.password ? `senha: ${i.password}` : "",
          i.note ?? "",
          i.error ? `ERRO: ${i.error}` : "",
          i.link ? `link: ${i.link}` : "",
        ].filter(Boolean);
        return parts.join(" | ");
      }).join("\n");
      const resumo =
        `Total processado: ${r.total}\n` +
        `Criadas agora: ${r.created?.length ?? 0}\n` +
        `Garantidas: ${r.ensured?.length ?? 0}\n\n` +
        linhas;
      setPlanilhaResult(resumo);
      reload();
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setSeedingPlanilha(false);
    }
  };

  const handleSeedCadastroApp = async () => {
    if (!confirm(
      "Cadastrar em lote os 12 usuários da planilha 'Cadastro_App'?\n\n" +
      "• 11 como monitor de acessibilidade e 1 como monitor de Libras\n" +
      "• Novos: convite por email + link copiável\n" +
      "• Já existentes: soma o papel e reenvia o link de definição de senha\n\n" +
      "Idempotente — pode rodar de novo sem problema."
    )) return;
    setSeedingCadastroApp(true);
    setPlanilhaResult(null);
    try {
      const r: any = await fnSeedCadastroApp({ data: { redirectTo: buildRedirectTo() } });
      const linhas = (r.invites ?? []).map((i: any) =>
        [i.nome, i.email, i.note ?? "", i.error ? `ERRO: ${i.error}` : "", i.link ? `link: ${i.link}` : ""]
          .filter(Boolean).join(" | ")
      ).join("\n");
      setPlanilhaResult(
        `Total processado: ${r.total}\nCriadas agora: ${r.created?.length ?? 0}\nGarantidas: ${r.ensured?.length ?? 0}\n\n` + linhas,
      );
      reload();
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setSeedingCadastroApp(false);
    }
  };

  const handleSeedHomolog = async () => {
    if (!confirm("Criar (ou garantir) as 11 contas de homologadores (equipe_app + qrcode_operador + homologador)? Cada um receberá um link para definir a própria senha.")) return;
    setSeedingHomolog(true);
    try {
      const r: any = await fnSeedHomolog({ data: { redirectTo: buildRedirectTo() } });
      const linhas = (r.invites ?? [])
        .map((i: any) => `${i.email}${i.link ? "  →  " + i.link : "  (sem link)"}`)
        .join("\n");
      alert(
        `Pronto.\nCriadas agora: ${r.created?.join(", ") || "(nenhuma nova)"}\n` +
        `Total garantidas: ${r.ensured?.length ?? 0}\n\nLinks (copie e envie a cada pessoa):\n${linhas}`,
      );
      reload();
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setSeedingHomolog(false);
    }
  };


  const handleSeedQr = async () => {
    if (!confirm("Criar (ou garantir) as 20 contas qrcode01..qrcode20 com o papel 'Operador de QR codes'?")) return;
    setSeedingQr(true);
    try {
      const r: any = await fnSeedQr({});
      alert(`Pronto.\nCriadas agora: ${r.created?.join(", ") || "(nenhuma nova)"}\nGarantidas: ${r.ensured?.length ?? 0} contas.`);
      reload();
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setSeedingQr(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!confirm("Criar (ou garantir) contas de exemplo para todos os papéis operacionais? Senha padrão: [not-included]")) return;
    setSeeding(true);
    try {
      const r: any = await fnSeedDemo({});
      alert(`Pronto.\nCriadas agora: ${r.created?.join(", ") || "(nenhuma nova)"}\nGarantidas: ${r.ensured?.join(", ") || "—"}\nSenha padrão: [not-included]`);
      reload();
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setSeeding(false);
    }
  };

  const handleSeedTest = async () => {
    if (!confirm("Criar (ou garantir) contas de teste? Senha padrão: [not-included]")) return;
    setSeedingTest(true);
    try {
      const r: any = await fnSeedTest({});
      alert(`Pronto.\nCriadas agora: ${r.created?.join(", ") || "(nenhuma nova)"}\nGarantidas: ${r.ensured?.join(", ") || "—"}\nSenha padrão: [not-included]`);
      reload();
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setSeedingTest(false);
    }
  };

  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const reload = () => {
    setLoading(true);
    fnList({})
      .then((u) => setUsers(u as UserRow[]))
      .catch((e) => setErr(String(e?.message ?? e)))
      .finally(() => setLoading(false));
  };
  useEffect(reload, []);

  // create form
  const [fEmail, setFEmail] = useState("");
  const [fNome, setFNome] = useState("");
  const [fTel, setFTel] = useState("");
  const [fRoles, setFRoles] = useState<AppRole[]>(["monitor_acessibilidade"]);
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const r: any = await fnCreate({
        data: {
          email: fEmail.trim().toLowerCase(),
          nome_completo: fNome.trim(),
          telefone: fTel.trim(),
          roles: fRoles,
          sendInvite: true,
          redirectTo: buildRedirectTo(),
        },
      });
      setFEmail(""); setFNome(""); setFTel(""); setFRoles(["monitor_acessibilidade"]);
      reload();
      const statusMsg = r?.emailSent
        ? `Usuário criado e email de convite enviado para ${fEmail.trim().toLowerCase()}.`
        : r?.emailError
        ? `Usuário criado, mas o envio do email falhou (${r.emailError}).`
        : "Usuário criado.";
      if (r?.inviteLink) {
        await navigator.clipboard.writeText(r.inviteLink).catch(() => {});
        alert(
          statusMsg +
            "\n\nO link de definição de senha também foi copiado para a área de transferência — " +
            "envie manualmente se o email não chegar em alguns minutos (checar também a pasta de spam)."
        );
      } else {
        alert(statusMsg);
      }

    } catch (e: any) {
      setErr(String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string, label: string) => {
    if (!confirm(`Excluir usuário "${label}"?`)) return;
    try { await fnDelete({ data: { userId: id } }); reload(); }
    catch (e: any) { alert(String(e?.message ?? e)); }
  };

  const handleSendLink = async (id: string, type: "invite" | "recovery") => {
    try {
      const r: any = await fnLink({ data: { userId: id, type, redirectTo: buildRedirectTo() } });
      const label = type === "invite" ? "convite" : "redefinição de senha";
      const statusMsg = r?.emailSent
        ? `Email de ${label} enviado para ${r.email}.`
        : r?.emailError
        ? `Falha ao enviar email de ${label} (${r.emailError}).`
        : `Email de ${label} despachado.`;
      if (r?.link) {
        await navigator.clipboard.writeText(r.link).catch(() => {});
        alert(
          statusMsg +
            "\n\nO link também foi copiado para a área de transferência — " +
            "envie manualmente se o email não chegar (checar também a pasta de spam)."
        );
      } else {
        alert(statusMsg);
      }
    } catch (e: any) { alert(String(e?.message ?? e)); }
  };

  const [whatsBusy, setWhatsBusy] = useState<string | null>(null);

  const numeroWhatsapp = (tel: string | null | undefined) => {
    const d = normalizarNumeroWhatsapp(tel ?? "");
    if (!d) return "";
    if (d.length >= 12) return d; // já tem DDI
    if (d.length === 10 || d.length === 11) return `55${d}`;
    return d;
  };

  const handleConviteWhatsapp = async (u: UserRow) => {
    const numero = numeroWhatsapp(u.telefone);
    setWhatsBusy(u.id);
    try {
      const nunca = !u.last_sign_in_at;
      const r: any = await fnLink({
        data: {
          userId: u.id,
          type: nunca ? "invite" : "recovery",
          sendEmail: false,
          redirectTo: buildRedirectTo(),
        },
      });
      if (!r?.link) {
        alert("Não foi possível gerar o link de definição de senha. Tente novamente.");
        return;
      }
      const nome = (u.nome_completo || u.nome || "").split(" ")[0] || "";
      const msg = [
        "*SBPC 2026 na UFF*",
        `Olá${nome ? `, ${nome}` : ""}! Você foi cadastrado(a) no aplicativo de apoio do evento.`,
        `Defina sua senha por este link (válido por 24h): ${r.link}`,
        `Seu login é: ${r.email ?? u.email ?? u.username}`,
      ].join("\n");

      await navigator.clipboard.writeText(r.link).catch(() => {});
      if (numero) {
        window.open(linkWhatsapp(numero, msg), "_blank", "noopener,noreferrer");
      } else {
        alert(
          "Usuário sem telefone cadastrado.\n\nO link de definição de senha foi copiado para a área de transferência — envie manualmente.",
        );
      }
    } catch (e: any) {
      alert(String(e?.message ?? e));
    } finally {
      setWhatsBusy(null);
    }
  };




  const handleAdminSetPassword = async (id: string) => {
    if (!confirm(
      "Definir manualmente uma senha para este usuário?\n\n" +
      "O fluxo recomendado é enviar o link para o próprio usuário definir sua senha."
    )) return;
    const pwd = prompt("Nova senha (mínimo 6 caracteres):");
    if (!pwd || pwd.length < 6) return;
    try { await fnPwd({ data: { userId: id, password: pwd } }); alert("Senha atualizada"); }
    catch (e: any) { alert(String(e?.message ?? e)); }
  };

  const toggleRole = async (id: string, role: AppRole, current: string[]) => {
    const next = current.includes(role) ? current.filter((r) => r !== role) : [...current, role];
    if (next.length === 0) { alert("Mantenha ao menos um papel"); return; }
    try { await fnRoles({ data: { userId: id, roles: next as AppRole[] } }); reload(); }
    catch (e: any) { alert(String(e?.message ?? e)); }
  };

  const [salvandoVeiculo, setSalvandoVeiculo] = useState<string | null>(null);

  const handleSetVeiculo = async (
    id: string,
    veiculo: "cadeira_rodas" | "mobilidade_reduzida" | null,
  ) => {
    const anterior = users;
    setSalvandoVeiculo(id);
    // Atualização otimista para dar retorno imediato ao clique
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, veiculo_tipo: veiculo } : u)),
    );
    try {
      await fnVeiculo({ data: { userId: id, veiculo } });
      reload();
    } catch (e: any) {
      setUsers(anterior);
      alert(String(e?.message ?? e));
    } finally {
      setSalvandoVeiculo(null);
    }
  };



  const handleEditContact = async (u: UserRow) => {
    const nome = prompt("Nome completo:", u.nome_completo ?? u.nome ?? "");
    if (nome === null) return;
    const tel = prompt("Telefone:", u.telefone ?? "");
    if (tel === null) return;
    try {
      await fnUpdateInfo({
        data: {
          userId: u.id,
          nome_completo: nome.trim() || undefined,
          telefone: tel.trim() || undefined,
        },
      });
      reload();
    } catch (e: any) { alert(String(e?.message ?? e)); }
  };

  // Equipe App (sem admin/super) gerencia apenas monitores, libras, cuidadores
  // e motoristas.
  const souAdmin = auth.roles.some((r) => r === "admin" || r === "super");
  const rolesDisponiveis = souAdmin ? ALL_ROLES : ROLES_EQUIPE_APP_GERENCIAVEIS;

  const visiveis = users
    .filter((u) => u.roles.length === 0 || u.roles.some((r) => !isRoleLegado(r)))
    .filter(
      (u) =>
        souAdmin ||
        u.roles.length === 0 ||
        u.roles.every((r) => (ROLES_EQUIPE_APP_GERENCIAVEIS as string[]).includes(r)),
    );



  const filtered = visiveis.filter((u) => {
    if (!filter.trim()) return true;
    const q = filter.trim().toLowerCase();
    return (
      (u.email ?? "").toLowerCase().includes(q) ||
      (u.nome_completo ?? "").toLowerCase().includes(q) ||
      (u.nome ?? "").toLowerCase().includes(q) ||
      (u.telefone ?? "").toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.roles.filter((r) => !isRoleLegado(r)).some((r) => r.toLowerCase().includes(q))
    );
  });

  return (
    <section className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Usuários</h2>
          <p className="text-sm text-muted-foreground">
            Logado como <strong>{auth.username ?? "—"}</strong> · papéis: {auth.roles.join(", ") || "nenhum"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {souAdmin ? (
            <>
              <button type="button" onClick={handleSeedDemo} disabled={seeding}
                className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-60">
                {seeding ? "Criando…" : "Contas de exemplo"}
              </button>
              <button type="button" onClick={handleSeedTest} disabled={seedingTest}
                className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-60">
                {seedingTest ? "Criando…" : "Contas de teste"}
              </button>
              <button type="button" onClick={handleSeedQr} disabled={seedingQr}
                className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-60">
                {seedingQr ? "Criando…" : "Contas QR (01..20)"}
              </button>
              <button type="button" onClick={handleSeedHomolog} disabled={seedingHomolog}
                className="rounded-full border border-amber-500 bg-amber-50 px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-100 disabled:opacity-60">
                {seedingHomolog ? "Criando…" : "Contas Homologadores (11)"}
              </button>
              <button type="button" onClick={handleSeedPlanilha} disabled={seedingPlanilha}
                className="rounded-full border border-primary bg-primary/10 px-3 py-1.5 text-sm text-primary hover:bg-primary/20 disabled:opacity-60">
                {seedingPlanilha ? "Cadastrando…" : "Cadastrar em lote (planilha)"}
              </button>
              <button type="button" onClick={handleSeedCadastroApp} disabled={seedingCadastroApp}
                className="rounded-full border border-primary bg-primary/10 px-3 py-1.5 text-sm text-primary hover:bg-primary/20 disabled:opacity-60">
                {seedingCadastroApp ? "Cadastrando…" : "Cadastrar planilha Cadastro_App (12)"}
              </button>
            </>
          ) : null}
          {souAdmin ? (
            <button type="button" onClick={handleReenviarMonitores} disabled={reenviandoMonitores}
              className="rounded-full border border-emerald-500 bg-emerald-50 px-3 py-1.5 text-sm text-emerald-900 hover:bg-emerald-100 disabled:opacity-60">
              {reenviandoMonitores ? "Reenviando…" : "Reenviar link p/ monitores sem senha"}
            </button>
          ) : null}


          <button type="button"
            onClick={async () => { await supabase.auth.signOut(); location.href = "/auth"; }}
            className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-secondary">
            Sair
          </button>
        </div>

      </header>

      {planilhaResult ? (
        <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="font-medium">Resultado do cadastro em lote</h3>
            <div className="flex gap-2">
              <button type="button"
                onClick={() => { navigator.clipboard.writeText(planilhaResult).catch(() => {}); alert("Copiado."); }}
                className="rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary">
                Copiar
              </button>
              <button type="button" onClick={() => setPlanilhaResult(null)}
                className="rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary">
                Fechar
              </button>
            </div>
          </div>
          <textarea readOnly value={planilhaResult}
            className="h-72 w-full resize-y rounded-md border border-input bg-background p-2 font-mono text-[11px]" />
          <p className="mt-2 text-xs text-muted-foreground">
            Guarde este texto — contém os links de definição de senha e as senhas geradas para os motoristas.
          </p>
        </div>
      ) : null}

      <form onSubmit={handleCreate} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
        <h3 className="sm:col-span-2 font-medium">Criar novo usuário</h3>
        <p className="sm:col-span-2 text-xs text-muted-foreground">
          O login do usuário será o email informado. Após criar a conta, o sistema envia um link
          para que o próprio usuário defina sua senha no primeiro acesso.
        </p>
        <label className="text-sm">
          <span className="mb-1 block">Nome completo <span className="text-destructive">*</span></span>
          <input required value={fNome} onChange={(e) => setFNome(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block">Telefone <span className="text-destructive">*</span></span>
          <input required inputMode="tel" value={fTel} onChange={(e) => setFTel(e.target.value)}
            placeholder="(21) 99999-9999"
            className="w-full rounded-md border border-input bg-background px-3 py-2" />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block">Email (será o login) <span className="text-destructive">*</span></span>
          <input required type="email" autoComplete="email" value={fEmail}
            onChange={(e) => setFEmail(e.target.value)}
            placeholder="contact-1e23d461@example.invalid"
            className="w-full rounded-md border border-input bg-background px-3 py-2" />
        </label>
        <fieldset className="text-sm sm:col-span-2">
          <legend className="mb-1">Papéis <span className="text-destructive">*</span></legend>
          <div className="flex flex-wrap gap-2">
            {rolesDisponiveis.map((r) => (
              <label key={r} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1">
                <input type="checkbox" checked={fRoles.includes(r)}
                  onChange={(e) => setFRoles(e.target.checked ? [...fRoles, r] : fRoles.filter((x) => x !== r))} />
                {ROLE_LABEL[r]}
              </label>
            ))}
          </div>
        </fieldset>
        {err ? <p className="sm:col-span-2 text-sm text-destructive">{err}</p> : null}
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy}
            className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {busy ? "Criando…" : "Criar usuário e enviar convite"}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-medium">Usuários ({filtered.length}{filter ? ` / ${visiveis.length}` : ""})</h3>
          <input
            type="search" value={filter} onChange={(e) => setFilter(e.target.value)}
            placeholder="Buscar por nome, email, telefone ou papel…"
            className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-1.5 text-sm"
          />
        </div>
        {loading ? <p className="text-sm text-muted-foreground">Carregando…</p> : null}
        <ul className="grid gap-3">
          {filtered.map((u) => {
            const nunca = !u.last_sign_in_at;
            const label = u.nome_completo || u.nome || u.email || u.username;
            return (
              <li key={u.id} className="rounded-xl border border-border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {label}
                      {nunca ? (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                          Senha ainda não definida
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground truncate">
                      {u.email ?? u.username}
                      {u.telefone ? ` · ${u.telefone}` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {u.roles.filter((r) => !isRoleLegado(r)).length
                        ? u.roles.filter((r) => !isRoleLegado(r)).map((r) => ROLE_LABEL[r as AppRole] ?? r).join(", ")
                        : "sem papéis"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button onClick={() => handleEditContact(u)}
                      className="rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary">
                      Editar dados
                    </button>
                    <button onClick={() => handleSendLink(u.id, nunca ? "invite" : "recovery")}
                      className="rounded-md border border-primary/40 px-2 py-1 text-xs text-primary hover:bg-primary/10">
                      {nunca ? "Reenviar convite" : "Enviar link de redefinição"}
                    </button>
                    <button
                      onClick={() => handleConviteWhatsapp(u)}
                      disabled={whatsBusy === u.id}
                      title={u.telefone ? `Enviar para ${u.telefone}` : "Sem telefone cadastrado — o link será copiado"}
                      className="rounded-md border border-emerald-600/40 px-2 py-1 text-xs text-emerald-700 hover:bg-emerald-600/10 disabled:opacity-60 dark:text-emerald-300">
                      {whatsBusy === u.id ? "Gerando…" : "Convite por WhatsApp"}
                    </button>

                    <button onClick={() => handleAdminSetPassword(u.id)}
                      className="rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary">
                      Definir senha manual
                    </button>
                    <button onClick={() => handleDelete(u.id, label)}
                      className="rounded-md border border-destructive/40 px-2 py-1 text-xs text-destructive hover:bg-destructive/10">
                      Excluir
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {rolesDisponiveis.map((r) => {
                    const active = u.roles.includes(r);
                    return (
                      <button key={r} type="button" onClick={() => toggleRole(u.id, r, u.roles)}
                        className={`rounded-full border px-2 py-0.5 text-xs ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-secondary"}`}>
                        {ROLE_LABEL[r]}
                      </button>
                    );
                  })}
                </div>
                {u.roles.includes("motorista") ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Veículo:</span>
                    {(
                      [
                        { id: "cadeira_rodas" as const, label: "Cadeira de rodas" },
                        { id: "mobilidade_reduzida" as const, label: "Mobilidade reduzida" },
                      ]
                    ).map((op) => {
                      const active = u.veiculo_tipo === op.id;
                      return (
                        <button
                          key={op.id}
                          type="button"
                          disabled={salvandoVeiculo === u.id}
                          onClick={() => handleSetVeiculo(u.id, active ? null : op.id)}
                          className={`rounded-full border px-2 py-0.5 disabled:opacity-60 ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-secondary"}`}
                        >
                          {op.label}
                        </button>
                      );
                    })}
                    {salvandoVeiculo === u.id ? (
                      <span className="text-muted-foreground">salvando…</span>
                    ) : !u.veiculo_tipo ? (
                      <span className="text-destructive">não definido</span>
                    ) : null}
                  </div>
                ) : null}

              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
