import { useState } from "react";
import * as XLSX from "xlsx";
import { Download, FileSpreadsheet } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { listUsers } from "@/lib/users.functions";
import { ROLE_LABEL, type AppRole } from "@/lib/auth";

type SheetSpec = { name: string; rows: Record<string, unknown>[] };

function download(workbookName: string, sheets: SheetSpec[]) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.rows.length ? s.rows : [{}]);
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  XLSX.writeFile(wb, workbookName);
}

function ts() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

export function ExportacaoAdmin() {
  const fnListUsers = useServerFn(listUsers);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const wrap = async (id: string, fn: () => Promise<void>) => {
    setErr(null);
    setMsg(null);
    setBusy(id);
    try {
      await fn();
      setMsg("Planilha gerada com sucesso.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const exportLocais = () =>
    wrap("locais", async () => {
      const [{ data: locais, error: e1 }, { data: tipos, error: e2 }, { data: vinc, error: e3 }] =
        await Promise.all([
          supabase.from("locais_evento").select("*").order("nome"),
          supabase.from("tipos_local").select("*").order("label"),
          supabase.from("locais_evento_tipos").select("*"),
        ]);
      if (e1 || e2 || e3) throw new Error(e1?.message || e2?.message || e3?.message);

      const tiposById = new Map((tipos ?? []).map((t) => [t.id, t.label]));
      const tiposPorLocal = new Map<string, string[]>();
      for (const v of vinc ?? []) {
        const arr = tiposPorLocal.get(v.local_id) ?? [];
        arr.push(tiposById.get(v.tipo_id) ?? v.tipo_id);
        tiposPorLocal.set(v.local_id, arr);
      }
      const locaisById = new Map((locais ?? []).map((l) => [l.id, l.nome]));

      const rowsLocais = (locais ?? []).map((l) => ({
        nome: l.nome,
        sigla: l.sigla ?? "",
        numero_mapa: l.numero_mapa ?? "",
        tipos: (tiposPorLocal.get(l.id) ?? []).join(", "),
        localizacao_texto: l.localizacao_texto ?? "",
        referencia: l.referencia ?? "",
        acessibilidade: l.acessibilidade ?? "",
        observacoes: l.observacoes ?? "",
        latitude: l.latitude ?? "",
        longitude: l.longitude ?? "",
        ponto_embarque: l.ponto_embarque_id ? (locaisById.get(l.ponto_embarque_id) ?? "") : "",
        ativo: l.ativo ? "sim" : "não",
        slug_legado: l.slug_legado ?? "",
        criada_em: l.criada_em,
        atualizada_em: l.atualizada_em,
      }));

      const rowsTipos = (tipos ?? []).map((t) => ({
        slug: t.slug,
        label: t.label,
        icone: t.icone ?? "",
        cor: t.cor ?? "",
      }));

      download(`sbpc-locais-${ts()}.xlsx`, [
        { name: "Locais", rows: rowsLocais },
        { name: "Tipos de local", rows: rowsTipos },
      ]);
    });

  const exportQrcodes = () =>
    wrap("qr", async () => {
      const { data, error } = await supabase.from("qr_pontos").select("*").order("qrcodeid");
      if (error) throw error;
      const rows = (data ?? []).map((q) => ({
        qrcodeid: q.qrcodeid,
        nome: q.nome ?? "",
        local_id: q.local_id ?? "",
        descricao: q.descricao ?? "",
        lat: q.lat ?? "",
        lng: q.lng ?? "",
        precisao_metros: q.precisao_metros ?? "",
        ativo: q.ativo ? "sim" : "não",
        impresso_em: q.impresso_em ?? "",
        criada_em: q.criada_em,
        atualizada_em: q.atualizada_em,
      }));
      download(`sbpc-qrcodes-${ts()}.xlsx`, [{ name: "QR codes", rows }]);
    });

  const exportUsuarios = () =>
    wrap("users", async () => {
      const users = (await fnListUsers({})) as Array<{
        id: string;
        username: string;
        nome: string | null;
        roles: string[];
        created_at: string;
      }>;
      const rows = users.map((u) => ({
        username: u.username,
        nome: u.nome ?? "",
        papeis: u.roles.map((r) => ROLE_LABEL[r as AppRole] ?? r).join(", "),
        papeis_tecnicos: u.roles.join(", "),
        criado_em: u.created_at,
      }));
      // Split by papel for a "por papel" sheet
      const porPapel: Record<string, Record<string, unknown>[]> = {};
      for (const u of users) {
        for (const r of u.roles) {
          const key = ROLE_LABEL[r as AppRole] ?? r;
          (porPapel[key] = porPapel[key] ?? []).push({
            username: u.username,
            nome: u.nome ?? "",
          });
        }
      }
      const rowsPorPapel = Object.entries(porPapel)
        .sort(([a], [b]) => a.localeCompare(b))
        .flatMap(([papel, us]) =>
          us.map((u) => ({ papel, ...u })),
        );
      download(`sbpc-usuarios-${ts()}.xlsx`, [
        { name: "Usuários", rows },
        { name: "Por papel", rows: rowsPorPapel },
      ]);
    });

  const exportAtendentes = () =>
    wrap("atendentes", async () => {
      const { data: atendentes, error } = await supabase
        .from("atendentes")
        .select("*");
      if (error) throw error;
      const rowsAtendentes = (atendentes ?? []).map((a) => ({
        nome: a.nome ?? "",
        papel: a.papel ?? "",
        status: a.status ?? "",
        user_id: a.user_id ?? "",
        atualizada_em: a.atualizada_em,
      }));
      download(`sbpc-atendentes-${ts()}.xlsx`, [
        { name: "Atendentes", rows: rowsAtendentes },
      ]);
    });


  const exportWhatsapp = () =>
    wrap("wpp", async () => {
      const { data, error } = await supabase
        .from("whatsapp_emergencia_contatos")
        .select("*")
        .order("nome");
      if (error) throw error;
      const rows = (data ?? []).map((c) => ({
        nome: c.nome,
        numero: c.numero,
        papel: c.papel ?? "",
        ativo: c.ativo ? "sim" : "não",
        criado_em: c.criado_em,
        atualizada_em: c.atualizada_em,
      }));
      download(`sbpc-whatsapp-emergencia-${ts()}.xlsx`, [{ name: "Contatos WhatsApp", rows }]);
    });

  const exportTudo = () =>
    wrap("all", async () => {
      const [
        { data: locais },
        { data: tipos },
        { data: vinc },
        { data: qrs },
        { data: atendentes },
        { data: wpp },
        usersRaw,
      ] = await Promise.all([
        supabase.from("locais_evento").select("*").order("nome"),
        supabase.from("tipos_local").select("*").order("label"),
        supabase.from("locais_evento_tipos").select("*"),
        supabase.from("qr_pontos").select("*").order("qrcodeid"),
        supabase.from("atendentes").select("*"),
        supabase.from("whatsapp_emergencia_contatos").select("*").order("nome"),
        fnListUsers({}) as Promise<
          Array<{ id: string; username: string; nome: string | null; roles: string[]; created_at: string }>
        >,
      ]);

      const tiposById = new Map((tipos ?? []).map((t) => [t.id, t.label]));
      const tiposPorLocal = new Map<string, string[]>();
      for (const v of vinc ?? []) {
        const arr = tiposPorLocal.get(v.local_id) ?? [];
        arr.push(tiposById.get(v.tipo_id) ?? v.tipo_id);
        tiposPorLocal.set(v.local_id, arr);
      }
      const locaisById = new Map((locais ?? []).map((l) => [l.id, l.nome]));

      download(`sbpc-configuracoes-${ts()}.xlsx`, [
        {
          name: "Locais",
          rows: (locais ?? []).map((l) => ({
            nome: l.nome,
            sigla: l.sigla ?? "",
            numero_mapa: l.numero_mapa ?? "",
            tipos: (tiposPorLocal.get(l.id) ?? []).join(", "),
            localizacao_texto: l.localizacao_texto ?? "",
            referencia: l.referencia ?? "",
            acessibilidade: l.acessibilidade ?? "",
            observacoes: l.observacoes ?? "",
            latitude: l.latitude ?? "",
            longitude: l.longitude ?? "",
            ponto_embarque: l.ponto_embarque_id ? (locaisById.get(l.ponto_embarque_id) ?? "") : "",
            ativo: l.ativo ? "sim" : "não",
          })),
        },
        {
          name: "Tipos de local",
          rows: (tipos ?? []).map((t) => ({ slug: t.slug, label: t.label, icone: t.icone ?? "", cor: t.cor ?? "" })),
        },
        {
          name: "QR codes",
          rows: (qrs ?? []).map((q) => ({
            qrcodeid: q.qrcodeid,
            nome: q.nome ?? "",
            local_id: q.local_id ?? "",
            descricao: q.descricao ?? "",
            lat: q.lat ?? "",
            lng: q.lng ?? "",
            precisao_metros: q.precisao_metros ?? "",
            ativo: q.ativo ? "sim" : "não",
          })),
        },
        {
          name: "Usuários",
          rows: usersRaw.map((u) => ({
            username: u.username,
            nome: u.nome ?? "",
            papeis: u.roles.map((r) => ROLE_LABEL[r as AppRole] ?? r).join(", "),
            criado_em: u.created_at,
          })),
        },
        {
          name: "Atendentes",
          rows: (atendentes ?? []).map((a) => ({
            nome: a.nome ?? "",
            papel: a.papel ?? "",
            status: a.status ?? "",
          })),
        },
        {
          name: "WhatsApp emergência",
          rows: (wpp ?? []).map((c) => ({
            nome: c.nome,
            numero: c.numero,
            papel: c.papel ?? "",
            ativo: c.ativo ? "sim" : "não",
          })),
        },
      ]);
    });

  const botoes: Array<{ id: string; label: string; desc: string; run: () => void }> = [
    { id: "all", label: "Baixar tudo (planilha única)", desc: "Todas as configurações em uma planilha com várias abas.", run: exportTudo },
    { id: "locais", label: "Locais do evento", desc: "Locais cadastrados, tipos e vínculos.", run: exportLocais },
    { id: "qr", label: "QR codes", desc: "Pontos de QR cadastrados com coordenadas.", run: exportQrcodes },
    { id: "users", label: "Usuários", desc: "Usuários e papéis (monitores, operadores, coordenadores, etc.).", run: exportUsuarios },
    { id: "atendentes", label: "Atendentes", desc: "Atendentes, papéis e status de serviço.", run: exportAtendentes },
    { id: "wpp", label: "Contatos WhatsApp (emergência)", desc: "Contatos usados nos avisos de emergência.", run: exportWhatsapp },
  ];

  return (
    <section className="grid gap-5">
      <header>
        <h2 className="font-display text-xl font-semibold">Exportação</h2>
        <p className="text-sm text-muted-foreground">
          Baixe planilhas (.xlsx) com as configurações atuais do sistema. A exportação apenas lê os dados — nada é alterado.
        </p>
      </header>

      {err ? <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{err}</p> : null}
      {msg ? <p className="rounded-md border border-success/40 bg-success/10 p-3 text-sm">{msg}</p> : null}

      <ul className="grid gap-3 sm:grid-cols-2">
        {botoes.map((b) => (
          <li key={b.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-start gap-3">
              <FileSpreadsheet size={22} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              <div className="grid gap-1">
                <p className="font-medium">{b.label}</p>
                <p className="text-xs text-muted-foreground">{b.desc}</p>
              </div>
            </div>
            <div className="mt-3">
              <button
                type="button"
                onClick={b.run}
                disabled={busy !== null}
                className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-sm font-medium text-foreground hover:bg-primary/20 disabled:opacity-60"
              >
                <Download size={16} aria-hidden="true" />
                {busy === b.id ? "Gerando…" : "Baixar .xlsx"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
