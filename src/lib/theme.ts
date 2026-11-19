import { useEffect, useState, useSyncExternalStore } from "react";

export type ThemeMode = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "pesu-pulse-theme";
const EVENT = "pesu:theme-changed";

function systemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

/** Native WebView pages live inside the dark Android shell, so keep them dark. */
export function isEmbedded(): boolean {
  return (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("embed")
  );
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (isEmbedded()) return "dark";
  return mode === "system" ? systemTheme() : mode;
}

function readMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value === "light" || value === "dark" || value === "system") {
      return value;
    }
  } catch {
    /* private mode */
  }
  return "system";
}

function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);
  if (typeof document === "undefined") return resolved;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", resolved === "light" ? "#F5F6F7" : "#08090b");
  return resolved;
}

let cached: ThemeMode | null = null;
const listeners = new Set<() => void>();

function currentMode(): ThemeMode {
  if (cached === null) cached = readMode();
  return cached;
}

function emit() {
  for (const listener of listeners) listener();
}

export function setThemeMode(mode: ThemeMode) {
  cached = mode;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* private mode */
  }
  applyTheme(mode);
  emit();
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

if (typeof document !== "undefined") {
  applyTheme(currentMode());
}

export function useTheme() {
  const mode = useSyncExternalStore(subscribe, currentMode, currentMode);
  const [resolved, setResolved] = useState<ResolvedTheme>(() =>
    resolveTheme(mode),
  );

  useEffect(() => {
    setResolved(applyTheme(mode));
    if (mode !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => {
      setResolved(applyTheme("system"));
      window.dispatchEvent(new Event(EVENT));
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [mode]);

  function setMode(next: ThemeMode) {
    setThemeMode(next);
  }

  function toggle() {
    setThemeMode(resolveTheme(mode) === "light" ? "dark" : "light");
  }

  return { mode, resolved, setMode, toggle };
}
