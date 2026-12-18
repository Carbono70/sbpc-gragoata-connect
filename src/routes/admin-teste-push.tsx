import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellRing, CheckCircle2, XCircle, AlertTriangle, ArrowLeft, Send } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { subscribePush, unsubscribePush, sendTestPush } from "@/lib/push.functions";

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string;

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export const Route = createFileRoute("/admin-teste-push")({
  head: () => ({
    meta: [
      { title: "Teste de notificações push — Admin SBPC 2026" },
      { name: "description", content: "Página de teste para validar notificações push do navegador." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireAuth roles={["admin", "super", "coordenador"]}>
      <TestePushPage />
    </RequireAuth>
  ),
});

const SW_URL = "/sw-push-test.js";

type Suporte = {
  notification: boolean;
  serviceWorker: boolean;
  secureContext: boolean;
};

function detectarSuporte(): Suporte {
  if (typeof window === "undefined") {
    return { notification: false, serviceWorker: false, secureContext: false };
  }
  return {
    notification: "Notification" in window,
    serviceWorker: "serviceWorker" in navigator,
    secureContext: window.isSecureContext,
  };
}

function TestePushPage() {
  const [suporte, setSuporte] = useState<Suporte>({ notification: false, serviceWorker: false, secureContext: false });
  const [permissao, setPermissao] = useState<NotificationPermission | "indisponivel">("indisponivel");
  const [logs, setLogs] = useState<{ ts: string; msg: string; tipo: "info" | "ok" | "erro" }[]>([]);
  const [swPronto, setSwPronto] = useState(false);
  const [contagem, setContagem] = useState<number | null>(null);

  const log = useCallback((msg: string, tipo: "info" | "ok" | "erro" = "info") => {
    const ts = new Date().toLocaleTimeString("pt-BR");
    setLogs((l) => [{ ts, msg, tipo }, ...l].slice(0, 30));
  }, []);

  useEffect(() => {
    const s = detectarSuporte();
    setSuporte(s);
    if (s.notification) setPermissao(Notification.permission);
  }, []);

  const pedirPermissao = useCallback(async () => {
    if (!("Notification" in window)) {
      log("Notification API não suportada neste navegador.", "erro");
      return;
    }
    try {
      const p = await Notification.requestPermission();
      setPermissao(p);
      log(`Permissão: ${p}`, p === "granted" ? "ok" : "erro");
    } catch (err) {
      log(`Erro ao pedir permissão: ${String(err)}`, "erro");
    }
  }, [log]);

  const dispararLocal = useCallback(() => {
    if (Notification.permission !== "granted") {
      log("Permissão não concedida.", "erro");
      return;
    }
    try {
      const n = new Notification("SBPC 2026 — Teste", {
        body: "Notificação de teste funcionando ✅",
        icon: "/favicon.ico",
        tag: "sbpc-teste",
      });
      n.onclick = () => {
        window.focus();
        n.close();
      };
      log("Notificação local disparada.", "ok");
    } catch (err) {
      log(`Erro ao disparar: ${String(err)}`, "erro");
    }
  }, [log]);

  const registrarSW = useCallback(async () => {
    if (!("serviceWorker" in navigator)) {
      log("Service Worker não suportado.", "erro");
      return null;
    }
    try {
      const reg = await navigator.serviceWorker.register(SW_URL);
      await navigator.serviceWorker.ready;
      setSwPronto(true);
      log("Service Worker registrado.", "ok");
      return reg;
    } catch (err) {
      log(`Erro ao registrar SW: ${String(err)}`, "erro");
      return null;
    }
  }, [log]);

  const dispararViaSW = useCallback(async () => {
    if (Notification.permission !== "granted") {
      log("Permissão não concedida.", "erro");
      return;
    }
    const reg = (await navigator.serviceWorker.getRegistration(SW_URL)) ?? (await registrarSW());
    if (!reg) return;
    log("Disparando em 5s — pode trocar de aba ou minimizar.", "info");
    setContagem(5);
    let restante = 5;
    const timer = setInterval(() => {
      restante -= 1;
      setContagem(restante > 0 ? restante : null);
      if (restante <= 0) clearInterval(timer);
    }, 1000);
    setTimeout(async () => {
      try {
        await reg.showNotification("SBPC 2026 — Push via SW", {
          body: "Esta notificação veio do Service Worker 🚀",
          icon: "/favicon.ico",
          badge: "/favicon.ico",
          tag: "sbpc-teste-sw",
          requireInteraction: false,
        });
        log("Notificação via SW exibida.", "ok");
      } catch (err) {
        log(`Erro showNotification: ${String(err)}`, "erro");
      }
    }, 5000);
  }, [log, registrarSW]);

  const desregistrarSW = useCallback(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    for (const r of regs) {
      if (r.active?.scriptURL.endsWith(SW_URL)) {
        await r.unregister();
        log("Service Worker desregistrado.", "ok");
      }
    }
    setSwPronto(false);
    setAssinado(false);
  }, [log]);

  const [assinado, setAssinado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const subscribeFn = useServerFn(subscribePush);
  const unsubscribeFn = useServerFn(unsubscribePush);
  const sendFn = useServerFn(sendTestPush);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator)) return;
      const reg = await navigator.serviceWorker.getRegistration(SW_URL);
      if (!reg) return;
      const sub = await reg.pushManager.getSubscription();
      setAssinado(!!sub);
    })();
  }, [swPronto]);

  const assinarPush = useCallback(async () => {
    try {
      if (Notification.permission !== "granted") {
        const p = await Notification.requestPermission();
        setPermissao(p);
        if (p !== "granted") {
          log("Permissão negada.", "erro");
          return;
        }
      }
      const reg = (await navigator.serviceWorker.getRegistration(SW_URL)) ?? (await registrarSW());
      if (!reg) return;
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY).buffer as ArrayBuffer,
        }));
      const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        log("Assinatura inválida do navegador.", "erro");
        return;
      }
      await subscribeFn({
        data: {
          endpoint: json.endpoint,
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
          userAgent: navigator.userAgent.slice(0, 500),
        },
      });
      setAssinado(true);
      log("Assinatura de push registrada no servidor.", "ok");
    } catch (err) {
      log(`Erro ao assinar push: ${String(err)}`, "erro");
    }
  }, [log, registrarSW, subscribeFn]);

  const cancelarAssinatura = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker.getRegistration(SW_URL);
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await unsubscribeFn({ data: { endpoint } });
      }
      setAssinado(false);
      log("Assinatura cancelada.", "ok");
    } catch (err) {
      log(`Erro ao cancelar: ${String(err)}`, "erro");
    }
  }, [log, unsubscribeFn]);

  const enviarPushReal = useCallback(async () => {
    setEnviando(true);
    try {
      const r = (await sendFn({ data: {} })) as { ok: boolean; enviados?: number; removidos?: number; erros?: string[]; mensagem?: string };
      if (!r.ok) {
        log(r.mensagem ?? "Falha ao enviar.", "erro");
      } else {
        log(`Enviados: ${r.enviados ?? 0} | removidos: ${r.removidos ?? 0}`, (r.enviados ?? 0) > 0 ? "ok" : "info");
        if (r.erros && r.erros.length) log(`Erros: ${r.erros.join(" | ")}`, "erro");
      }
    } catch (err) {
      log(`Erro: ${String(err)}`, "erro");
    } finally {
      setEnviando(false);
    }
  }, [log, sendFn]);

  const podeNotificar = permissao === "granted";


  return (
    <PageLayout
      title="Teste de notificações push"
      intro="Cenário simples para validar permissão e exibição de notificações no navegador. Sem servidor, sem chaves."
    >
      <div className="mb-4">
        <Link to="/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Voltar ao admin
        </Link>
      </div>

      <section className="rounded-2xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Status do navegador</h2>
        <ul className="mt-3 space-y-2 text-sm">
          <StatusLinha ok={suporte.notification} label="Notification API" />
          <StatusLinha ok={suporte.serviceWorker} label="Service Worker" />
          <StatusLinha ok={suporte.secureContext} label="Contexto seguro (HTTPS/localhost)" />
          <li className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <span>Permissão atual: <strong>{permissao}</strong></span>
          </li>
          <li className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-muted-foreground" />
            <span>Service Worker registrado: <strong>{swPronto ? "sim" : "não"}</strong></span>
          </li>
        </ul>
      </section>

      <section className="mt-4 rounded-2xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Cenário de teste</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Clique em <strong>Ativar notificações</strong> e aceite o prompt do navegador.</li>
          <li>Clique em <strong>Disparar notificação local</strong> — deve aparecer imediatamente.</li>
          <li>Clique em <strong>Disparar via Service Worker (5s)</strong>, troque de aba ou minimize a janela.</li>
          <li>Clique na notificação — a aba deve voltar ao foco.</li>
        </ol>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={pedirPermissao} disabled={!suporte.notification || permissao === "granted"}>
            Ativar notificações
          </Button>
          <Button onClick={dispararLocal} disabled={!podeNotificar} variant="secondary">
            Disparar notificação local
          </Button>
          <Button onClick={dispararViaSW} disabled={!podeNotificar || contagem !== null} variant="secondary">
            {contagem !== null ? `Disparando em ${contagem}s…` : "Disparar via Service Worker (5s)"}
          </Button>
          {swPronto && (
            <Button onClick={desregistrarSW} variant="ghost">
              Desregistrar SW
            </Button>
          )}
        </div>
      </section>

      <section className="mt-4 rounded-2xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Push real (servidor + VAPID)</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Envia uma notificação a partir do servidor — chega mesmo com a aba <strong>fechada</strong>.
          Restrito a admin, super e coordenador.
        </p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Clique em <strong>Assinar push</strong> (registra SW + cria assinatura no navegador e no servidor).</li>
          <li>Feche a aba (ou minimize) e clique em <strong>Enviar push de teste</strong> de outro dispositivo, ou aguarde alguns segundos.</li>
          <li>A notificação deve aparecer — clicar abre <code>/admin-teste-push</code>.</li>
        </ol>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={assinarPush} disabled={!suporte.serviceWorker || assinado}>
            {assinado ? "Assinado ✓" : "Assinar push"}
          </Button>
          <Button onClick={enviarPushReal} disabled={!assinado || enviando} variant="secondary">
            <Send className="mr-1 h-4 w-4" />
            {enviando ? "Enviando…" : "Enviar push de teste"}
          </Button>
          {assinado && (
            <Button onClick={cancelarAssinatura} variant="ghost">
              Cancelar assinatura
            </Button>
          )}
        </div>
      </section>



      <section className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p><strong>Limitações deste teste:</strong></p>
            <ul className="list-disc pl-5">
              <li>iOS Safari só mostra notificações se o site estiver instalado como PWA na tela inicial.</li>
              <li>Funciona em HTTPS e localhost; HTTP puro é bloqueado pelo navegador.</li>
              <li>Este teste é local — não envia push com a aba totalmente fechada. Para isso é necessário VAPID + servidor (próxima etapa).</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mt-4 rounded-2xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Log</h2>
        {logs.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nenhuma ação ainda.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm font-mono">
            {logs.map((l, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-muted-foreground">{l.ts}</span>
                <span className={l.tipo === "ok" ? "text-green-600" : l.tipo === "erro" ? "text-destructive" : "text-foreground"}>
                  {l.msg}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageLayout>
  );
}

function StatusLinha({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {ok ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-destructive" />}
      <span>{label}: <strong>{ok ? "suportado" : "indisponível"}</strong></span>
    </li>
  );
}
