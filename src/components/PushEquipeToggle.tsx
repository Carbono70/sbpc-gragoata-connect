import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellOff, BellRing, Loader2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { subscribePush, unsubscribePush } from "@/lib/push.functions";

const VAPID_PUBLIC_KEY =
  (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ??
  "BPE55jTSKhUmXRHyxGrLnwlekT96GnVk7jIlNZk_yn3lRYfVbzNYLZF-d72e_LgLEDVMffkBmB79DaVOENK4mDo";
const SW_URL = "/sw-push-test.js";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const s = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(s);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type Status = "desconhecido" | "ativo" | "inativo" | "negado" | "indisponivel";

/**
 * Toggle para inscrição de push em usuários da equipe (atendentes e staff da central).
 * Usa a tabela `push_subscriptions` associada ao usuário autenticado.
 */
export function PushEquipeToggle({ compact = false }: { compact?: boolean }) {
  const fnSub = useServerFn(subscribePush);
  const fnUnsub = useServerFn(unsubscribePush);
  const [status, setStatus] = useState<Status>("desconhecido");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [iosNaoInstalado, setIosNaoInstalado] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      if (typeof window === "undefined") return;
      // iOS só entrega push quando o site está aberto como PWA instalado (standalone).
      const ua = navigator.userAgent || "";
      const isIOS = /iphone|ipad|ipod/i.test(ua);
      const standalone =
        (window.navigator as any).standalone === true ||
        window.matchMedia?.("(display-mode: standalone)").matches === true;
      if (isIOS && !standalone) {
        if (!cancel) {
          setIosNaoInstalado(true);
          setStatus("inativo");
        }
        return;
      }
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        if (!cancel) setStatus("indisponivel");
        return;
      }
      if (Notification.permission === "denied") {
        if (!cancel) setStatus("negado");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration(SW_URL);
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (!cancel) setStatus(sub ? "ativo" : "inativo");
      } catch {
        if (!cancel) setStatus("inativo");
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);


  const ativar = useCallback(async () => {
    setErro(null);
    setBusy(true);
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        setStatus("indisponivel");
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setStatus(perm === "denied" ? "negado" : "inativo");
        return;
      }
      const reg =
        (await navigator.serviceWorker.getRegistration(SW_URL)) ??
        (await navigator.serviceWorker.register(SW_URL));
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
        });
      }
      const json = sub.toJSON();
      await fnSub({
        data: {
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
          userAgent: navigator.userAgent,
        },
      });
      setStatus("ativo");
    } catch (e: any) {
      console.error("[push-equipe] ativar:", e);
      setErro(e?.message ?? "Não foi possível ativar as notificações.");
      setStatus("inativo");
    } finally {
      setBusy(false);
    }
  }, [fnSub]);

  const desativar = useCallback(async () => {
    setErro(null);
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration(SW_URL);
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await fnUnsub({ data: { endpoint: sub.endpoint } }).catch(() => undefined);
        await sub.unsubscribe().catch(() => undefined);
      }
      setStatus("inativo");
    } catch (e: any) {
      console.error("[push-equipe] desativar:", e);
      setErro(e?.message ?? "Não foi possível desativar.");
    } finally {
      setBusy(false);
    }
  }, [fnUnsub]);

  if (compact) {
    const disabled = busy || status === "indisponivel" || status === "negado" || iosNaoInstalado;
    const label = iosNaoInstalado
      ? "Instale o app"
      : status === "ativo"
        ? "Notif. ativas"
        : status === "negado"
          ? "Notif. bloqueadas"
          : status === "indisponivel"
            ? "Sem suporte"
            : "Ativar notif.";
    const Icon =
      status === "ativo"
        ? BellRing
        : status === "negado" || status === "indisponivel" || iosNaoInstalado
          ? BellOff
          : Bell;
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => (status === "ativo" ? void desativar() : void ativar())}
          disabled={disabled}
          title={
            iosNaoInstalado
              ? "No iPhone, instale o app na Tela de Início e abra pelo ícone antes de ativar notificações."
              : status === "negado"
                ? "As notificações estão bloqueadas neste navegador. Libere nas configurações do site."
                : status === "indisponivel"
                  ? "Este navegador não suporta notificações push."
                  : status === "ativo"
                    ? "Clique para parar de receber notificações neste dispositivo"
                    : "Clique para receber notificações neste dispositivo"
          }
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary disabled:opacity-60"
          aria-pressed={status === "ativo"}
        >
          {busy ? (
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <Icon size={14} aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{label}</span>
        </button>
        <Link
          to="/instrucoes-notificacoes"
          className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
          title="Como habilitar notificações e instalar o app"
        >
          ajuda
        </Link>
      </div>
    );
  }

  if (iosNaoInstalado) {
    return (
      <section className="rounded-2xl border border-amber-400 bg-amber-50 p-4 dark:bg-amber-950/30">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-900 dark:text-amber-200">
          Instale o app antes de ativar
        </h2>
        <p className="mt-2 text-sm text-amber-900 dark:text-amber-100">
          No iPhone/iPad, as notificações <strong>só funcionam</strong> quando o app está
          instalado na Tela de Início e aberto pelo ícone — não pelo Safari.
        </p>
        <ol className="mt-2 list-decimal pl-5 text-sm text-amber-900 dark:text-amber-100">
          <li>Toque em Compartilhar → <strong>Adicionar à Tela de Início</strong>.</li>
          <li>Feche o Safari e abra o app <strong>pelo ícone SBPC</strong>.</li>
          <li>Faça login e volte aqui para ativar as notificações.</li>
        </ol>
        <Link
          to="/instrucoes-notificacoes"
          className="mt-3 inline-block text-xs text-primary underline underline-offset-2"
        >
          Ver instruções passo a passo
        </Link>
      </section>
    );
  }

  if (status === "indisponivel") {
    return (
      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Notificações no dispositivo
        </h2>
        <p className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground">
          <BellOff size={16} aria-hidden="true" />
          Este navegador não suporta notificações push. Use Chrome ou Edge em Android/Desktop, ou
          Safari em iOS 16.4+ (instale o app na tela inicial primeiro).
        </p>
        <Link
          to="/instrucoes-notificacoes"
          className="mt-2 inline-block text-xs text-primary underline underline-offset-2"
        >
          Ver instruções passo a passo
        </Link>

      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Notificações no dispositivo
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Receba avisos de novos chamados e designações mesmo com o app fechado.{" "}
        <Link to="/instrucoes-notificacoes" className="text-primary underline underline-offset-2">
          Como habilitar
        </Link>
        .
      </p>

      {status === "negado" ? (
        <p className="mt-3 inline-flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <BellOff size={14} aria-hidden="true" />
          As notificações estão bloqueadas neste navegador. Libere nas configurações do site.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {status === "ativo" ? (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-medium text-success">
              <BellRing size={14} aria-hidden="true" />
              Notificações ativas neste dispositivo
            </span>
            <button
              type="button"
              onClick={() => void desativar()}
              disabled={busy}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-50"
            >
              {busy ? (
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <BellOff size={14} aria-hidden="true" />
              )}
              Parar notificações neste dispositivo
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => void ativar()}
            disabled={busy || status === "negado"}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow hover:brightness-110 disabled:opacity-50"
          >
            {busy ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Bell size={16} aria-hidden="true" />
            )}
            Ativar notificações neste dispositivo
          </button>
        )}
      </div>

      {erro ? (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {erro}
        </p>
      ) : null}
    </section>
  );
}
