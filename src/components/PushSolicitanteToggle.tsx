import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellOff, BellRing, Loader2 } from "lucide-react";
import {
  subscribePushProtocolo,
  unsubscribePushProtocolo,
} from "@/lib/push-publico.functions";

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

export function PushSolicitanteToggle({ protocolo }: { protocolo: string }) {
  const fnSub = useServerFn(subscribePushProtocolo);
  const fnUnsub = useServerFn(unsubscribePushProtocolo);
  const [status, setStatus] = useState<Status>("desconhecido");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    (async () => {
      if (typeof window === "undefined") return;
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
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
  }, [protocolo]);

  const ativar = useCallback(async () => {
    setErro(null);
    setCarregando(true);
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
          protocolo,
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
          userAgent: navigator.userAgent,
        },
      });
      setStatus("ativo");
    } catch (e: any) {
      console.error("[push-solicitante] ativar:", e);
      setErro(e?.message ?? "Não foi possível ativar as notificações.");
      setStatus("inativo");
    } finally {
      setCarregando(false);
    }
  }, [fnSub, protocolo]);

  const desativar = useCallback(async () => {
    setErro(null);
    setCarregando(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration(SW_URL);
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await fnUnsub({ data: { endpoint: sub.endpoint } }).catch(() => undefined);
        await sub.unsubscribe().catch(() => undefined);
      }
      setStatus("inativo");
    } catch (e: any) {
      console.error("[push-solicitante] desativar:", e);
      setErro(e?.message ?? "Não foi possível desativar.");
    } finally {
      setCarregando(false);
    }
  }, [fnUnsub]);

  if (status === "indisponivel") {
    return (
      <section
        aria-labelledby="push-sol-h"
        className="rounded-2xl border border-border bg-card p-4"
      >
        <h2 id="push-sol-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Receber avisos deste pedido
        </h2>
        <p className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground">
          <BellOff size={16} aria-hidden="true" />
          Este navegador não suporta notificações push.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="push-sol-h"
      className="rounded-2xl border border-border bg-card p-4"
    >
      <h2 id="push-sol-h" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Receber avisos deste pedido
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Seja avisado no celular quando o status mudar, mesmo com a tela bloqueada ou fechada.
      </p>

      {status === "negado" ? (
        <p className="mt-3 inline-flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <BellOff size={14} aria-hidden="true" />
          As notificações estão bloqueadas neste navegador. Libere nas configurações do site para ativar.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {status === "ativo" ? (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-medium text-success">
              <BellRing size={14} aria-hidden="true" />
              Avisos ativos para este pedido
            </span>
            <button
              type="button"
              onClick={() => void desativar()}
              disabled={carregando}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary disabled:opacity-50"
            >
              {carregando ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <BellOff size={14} aria-hidden="true" />}
              Parar de receber
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => void ativar()}
            disabled={carregando || status === "negado"}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow hover:brightness-110 disabled:opacity-50"
          >
            {carregando ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Bell size={16} aria-hidden="true" />
            )}
            Ativar notificações deste pedido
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
