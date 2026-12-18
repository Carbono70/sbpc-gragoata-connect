import { useEffect, useRef, useState } from "react";
import { Accessibility, X, Type, Contrast, Pause, Moon, BookOpenText, type LucideIcon } from "lucide-react";
import { announce, useA11y } from "@/lib/a11y";

export function AccessibilityFab() {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useA11y();
  const panelRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        !btnRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const Toggle = ({
    id,
    label,
    desc,
    checked,
    onChange,
    Icon,
  }: {
    id: string;
    label: string;
    desc: string;
    checked: boolean;
    onChange: (v: boolean) => void;
    Icon: LucideIcon;
  }) => (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left transition min-h-14 ${
        checked
          ? "border-primary bg-primary/10"
          : "border-border bg-card hover:bg-secondary"
      }`}
    >
      <Icon size={24} aria-hidden="true" className="shrink-0 text-foreground" />
      <span className="flex-1">
        <span className="block font-semibold text-foreground">{label}</span>
        <span className="block text-xs text-muted-foreground mt-0.5">{desc}</span>
      </span>
      <span
        aria-hidden="true"
        className={`mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 ${
          checked ? "border-primary bg-primary" : "border-border bg-muted"
        }`}
      >
        <span
          className={`block h-4 w-4 rounded-full bg-white transition ${
            checked ? "translate-x-5" : "translate-x-1"
          }`}
        />
      </span>
      <span className="sr-only">{checked ? "Ativado" : "Desativado"}</span>
    </button>
  );

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Opções de acessibilidade"
        aria-expanded={open}
        aria-controls="a11y-panel"
        style={{ bottom: "88px" }}
        className="fixed right-4 z-50 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-lg hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
      >
        <Accessibility size={22} aria-hidden="true" />
      </button>

      {open ? (
        <div
          ref={panelRef}
          id="a11y-panel"
          role="dialog"
          aria-label="Opções de acessibilidade"
          style={{ bottom: "140px" }}
          className="fixed right-4 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border-2 border-border bg-card p-4 shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg text-foreground">Acessibilidade</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar opções de acessibilidade"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground hover:bg-secondary"
            >
              <X size={22} strokeWidth={2.25} aria-hidden="true" />
            </button>
          </div>

          <div className="grid gap-2">
            <Toggle
              id="a11y-large"
              Icon={Type}
              label="Aumentar texto"
              desc="Textos e botões maiores"
              checked={settings.largeText}
              onChange={(v) => setSettings({ largeText: v })}
            />
            <Toggle
              id="a11y-dark"
              Icon={Moon}
              label="Modo noturno"
              desc="Fundo escuro, letras claras"
              checked={settings.darkMode}
              onChange={(v) => {
                if (v && settings.highContrast) {
                  setSettings({ darkMode: true, highContrast: false });
                  announce("Modo noturno ativado. Alto contraste desativado.");
                } else {
                  setSettings({ darkMode: v });
                }
              }}
            />
            <Toggle
              id="a11y-contrast"
              Icon={Contrast}
              label="Alto contraste"
              desc="Cores mais fortes e bordas visíveis"
              checked={settings.highContrast}
              onChange={(v) => {
                if (v && settings.darkMode) {
                  setSettings({ highContrast: true, darkMode: false });
                  announce("Alto contraste ativado. Modo noturno desativado.");
                } else {
                  setSettings({ highContrast: v });
                }
              }}
            />
            {settings.darkMode || settings.highContrast ? (
              <p className="px-1 text-xs text-muted-foreground">
                Modo noturno e alto contraste não funcionam juntos — ativar um desliga o outro.
              </p>
            ) : null}
            <Toggle
              id="a11y-motion"
              Icon={Pause}
              label="Reduzir animações"
              desc="Menos movimento na tela"
              checked={settings.reduceMotion}
              onChange={(v) => setSettings({ reduceMotion: v })}
            />
            <Toggle
              id="a11y-dyslexia"
              Icon={BookOpenText}
              label="Amigável para dislexia"
              desc="Usa a fonte OpenDyslexic"
              checked={settings.dyslexiaFriendly}
              onChange={(v) => setSettings({ dyslexiaFriendly: v })}
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setSettings({
                largeText: false,
                highContrast: false,
                reduceMotion: false,
                dyslexiaFriendly: false,
                darkMode: false,
              })
            }
            className="mt-3 w-full rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary/70"
          >
            Restaurar padrão
          </button>
        </div>
      ) : null}
    </>
  );
}
