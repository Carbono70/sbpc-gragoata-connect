import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellOff, BellRing, CheckCircle2, Loader2, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  listarAvisos,
  marcarAvisoLido,
  type AvisoListado,
} from "@/lib/avisos.functions";
import { subscribePush } from "@/lib/push.functions";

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

function tempo(ts: string): string {
  const d = new Date(ts).getTime();
  const diff = Math.max(0, Date.now() - d);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AvisosInbox() {
  const auth = useAuth();
  const fnListar = useServerFn(listarAvisos);
  const fnMarcar = useServerFn(marcarAvisoLido);
  const fnSubscribe = useServerFn(subscribePush);

  const [avisos, setAvisos] = useState<AvisoListado[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [pushStatus, setPushStatus] = useState<
    "desconhecido" | "ativo" | "inativo" | "negado" | "indisponivel"
  >("desconhecido");
  const [ativandoPush, setAtivandoPush] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const knownIdsRef = useRef<Set<string>>(new Set());
  const initRef = useRef(false);

  const tocar = useCallback(() => {
    try {
      if (typeof window === "undefined") return;
      if (!audioRef.current) {
        const Ctx =
          (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!Ctx) return;
        audioRef.current = new Ctx();
      }
      const ctx = audioRef.current!;
      if (ctx.state === "suspended") void ctx.resume();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g);
      g.connect(ctx.destination);
      o.type = "square";
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      o.start();
      o.stop(ctx.currentTime + 0.65);
    } catch {
      /* noop */
    }
  }, []);

  const carregar = useCallback(async () => {
    try {
      const lista = await fnListar({ data: { limite: 50 } });
      const arr = lista as AvisoListado[];
      if (initRef.current) {
        const novosUrgentes = arr.filter(
          (a) =>
            !knownIdsRef.current.has(a.id) &&
            !a.lido &&
            a.prioridade === "urgente",
        );
        if (novosUrgentes.length > 0) tocar();
      } else {
        initRef.current = true;
      }
      arr.forEach((a) => knownIdsRef.current.add(a.id));
      setAvisos(arr);
    } catch (e) {
      console.error("[avisos] listar:", e);
    } finally {
      setCarregando(false);
    }
  }, [fnListar, tocar]);

  useEffect(() => {
    if (!auth.session) return;
    void carregar();
    const ch = supabase
      .channel("avisos-inbox")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "avisos" },
        () => void carregar(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [auth.session, carregar]);

  // Detecta status push
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (typeof window === "undefined") return;
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        if (!cancel) setPushStatus("indisponivel");
        return;
      }
      if (Notification.permission === "denied") {
        if (!cancel) setPushStatus("negado");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration(SW_URL);
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (!cancel) setPushStatus(sub ? "ativo" : "inativo");
      } catch {
        if (!cancel) setPushStatus("inativo");
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  const ativarPush = useCallback(async () => {
    setAtivandoPush(true);
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        setPushStatus("indisponivel");
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPushStatus(perm === "denied" ? "negado" : "inativo");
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
      await fnSubscribe({
        data: {
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
          userAgent: navigator.userAgent,
        },
      });
      setPushStatus("ativo");
    } catch (e) {
      console.error("[avisos] ativarPush:", e);
      setPushStatus("inativo");
    } finally {
      setAtivandoPush(false);
    }
  }, [fnSubscribe]);

  const marcar = useCallback(
    async (id: string) => {
      setAvisos((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, lido: true, lido_em: new Date().toISOString() } : a,
        ),
      );
      try {
        await fnMarcar({ data: { aviso_id: id } });
      } catch (e) {
        console.error("[avisos] marcar:", e);
        void carregar();
      }
    },
    [fnMarcar, carregar],
  );

  const naoLidos = avisos.filter((a) => !a.lido).length;

  return (
    <section
      id="avisos"
      aria-labelledby="avisos-titulo"
      className="rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <Megaphone size={18} className="text-primary" aria-hidden="true" />
        <h2 id="avisos-titulo" className="font-display text-base font-semibold">
          Avisos da Central
        </h2>
        {naoLidos > 0 ? (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-xs font-semibold text-destructive"
            aria-label={`${naoLidos} não lidos`}
          >
            {naoLidos} novo{naoLidos > 1 ? "s" : ""}
          </span>
        ) : null}
        <div className="ml-auto text-xs">
          <PushStatusBadge
            status={pushStatus}
            ativando={ativandoPush}
            onAtivar={ativarPush}
          />
        </div>
      </header>

      {carregando ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          Carregando…
        </p>
      ) : avisos.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum aviso até o momento.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {avisos.map((a) => {
            const urgente = a.prioridade === "urgente";
            return (
              <li
                key={a.id}
                className={`rounded-xl border p-3 ${
                  a.lido
                    ? "border-border bg-secondary/40"
                    : urgente
                      ? "border-destructive/60 bg-destructive/10"
                      : "border-primary/40 bg-primary/5"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {urgente ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2 py-0.5 font-semibold text-destructive-foreground">
                      🚨 Urgente
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 font-medium text-foreground">
                      Aviso
                    </span>
                  )}
                  <span className="font-medium text-foreground">{a.autor_nome}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">{tempo(a.criado_em)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">
                  {a.texto}
                </p>
                <div className="mt-2 flex items-center justify-end">
                  {a.lido ? (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <CheckCircle2 size={14} aria-hidden="true" />
                      Lida {a.lido_em ? tempo(a.lido_em) : ""}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void marcar(a.id)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                    >
                      <CheckCircle2 size={14} aria-hidden="true" />
                      Marcar como lida
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function PushStatusBadge({
  status,
  ativando,
  onAtivar,
}: {
  status: string;
  ativando: boolean;
  onAtivar: () => void;
}) {
  if (status === "ativo") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
        <BellRing size={12} aria-hidden="true" />
        Push ativo
      </span>
    );
  }
  if (status === "negado") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive">
        <BellOff size={12} aria-hidden="true" />
        Push bloqueado
      </span>
    );
  }
  if (status === "indisponivel") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
        <BellOff size={12} aria-hidden="true" />
        Push indisponível
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onAtivar}
      disabled={ativando}
      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/15 disabled:opacity-60"
    >
      {ativando ? (
        <Loader2 size={12} className="animate-spin" aria-hidden="true" />
      ) : (
        <Bell size={12} aria-hidden="true" />
      )}
      Ativar notificações
    </button>
  );
}
