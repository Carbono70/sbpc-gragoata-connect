import { useEffect, useState } from "react";

/**
 * Anuncia uma mensagem para leitores de tela via região aria-live
 * montada em __root.tsx. Funciona em NVDA, JAWS, VoiceOver e TalkBack.
 *
 * @param msg  Texto a anunciar.
 * @param tone "polite" (padrão) aguarda o leitor terminar; "assertive" interrompe.
 */
export function announce(msg: string, tone: "polite" | "assertive" = "polite") {
  if (typeof document === "undefined" || !msg) return;
  const id = tone === "assertive" ? "a11y-live-assertive" : "a11y-live-polite";
  const el = document.getElementById(id);
  if (!el) return;
  // Limpa antes de re-escrever — leitores ignoram texto idêntico ao anterior.
  el.textContent = "";
  // Pequeno atraso garante que o leitor perceba a mudança.
  window.setTimeout(() => {
    el.textContent = msg;
  }, 50);
}

export type A11ySettings = {
  largeText: boolean;
  highContrast: boolean;
  reduceMotion: boolean;
  dyslexiaFriendly: boolean;
  darkMode: boolean;
};

const KEY = "sbpc:a11y";
const DEFAULTS: A11ySettings = {
  largeText: false,
  highContrast: false,
  reduceMotion: false,
  dyslexiaFriendly: false,
  darkMode: false,
};

const listeners = new Set<() => void>();
let current: A11ySettings = DEFAULTS;

function read(): A11ySettings {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

function apply(s: A11ySettings) {
  if (typeof document === "undefined") return;
  const el = document.documentElement;
  el.classList.toggle("a11y-large-text", s.largeText);
  el.classList.toggle("a11y-high-contrast", s.highContrast);
  el.classList.toggle("a11y-reduce-motion", s.reduceMotion);
  el.classList.toggle("a11y-dyslexia", s.dyslexiaFriendly);
  el.classList.toggle("dark", s.darkMode);
}

export function initA11y() {
  current = read();
  apply(current);
}

export function getA11y(): A11ySettings {
  return current;
}

export function setA11y(patch: Partial<A11ySettings>) {
  current = { ...current, ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* ignore */
  }
  apply(current);
  listeners.forEach((l) => l());
}

export function useA11y(): [A11ySettings, (p: Partial<A11ySettings>) => void] {
  const [s, setS] = useState<A11ySettings>(() => (typeof window === "undefined" ? DEFAULTS : read()));
  useEffect(() => {
    current = read();
    apply(current);
    setS(current);
    const fn = () => setS({ ...current });
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return [s, setA11y];
}
