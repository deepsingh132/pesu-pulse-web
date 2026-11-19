import { useEffect, useState } from "react";

export type AccentKey = "lime" | "sunset" | "ocean" | "violet" | "rose";

export interface AccentMeta {
  key: AccentKey;
  label: string;
  description: string;
  swatch: string;
}

export const ACCENTS: AccentMeta[] = [
  {
    key: "lime",
    label: "Pulse Lime",
    description: "The original PESU Pulse accent.",
    swatch: "#c9f56d",
  },
  {
    key: "sunset",
    label: "Sunset",
    description: "A warm amber accent for evening revision.",
    swatch: "#ffb86b",
  },
  {
    key: "ocean",
    label: "Ocean",
    description: "A cool blue accent for long study sessions.",
    swatch: "#79d7ff",
  },
  {
    key: "violet",
    label: "Violet",
    description: "A soft violet accent with a quiet glow.",
    swatch: "#c9a7ff",
  },
  {
    key: "rose",
    label: "Rosewood",
    description: "A warm rose accent for your notes and cards.",
    swatch: "#ff9ec7",
  },
];

const STORAGE_KEY = "pulse:accent";
const EVENT = "pulse:accent-changed";

export function isAccentKey(value: string | null | undefined): value is AccentKey {
  return ACCENTS.some((accent) => accent.key === value);
}

export function getAccent(): AccentKey {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isAccentKey(stored) ? stored : "lime";
  } catch {
    return "lime";
  }
}

export function applyAccent(
  value: string | null | undefined,
  { persist = false }: { persist?: boolean } = {},
): AccentKey {
  const key = isAccentKey(value) ? value : "lime";
  if (typeof document !== "undefined") {
    document.documentElement.dataset.accent = key;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const light = document.documentElement.dataset.theme === "light";
      const colors: Record<AccentKey, string> = {
        lime: light ? "#F5F6F7" : "#08090b",
        sunset: light ? "#fff7ed" : "#0d0906",
        ocean: light ? "#eff9ff" : "#060b10",
        violet: light ? "#f8f5ff" : "#090611",
        rose: light ? "#fff5f9" : "#10060a",
      };
      meta.setAttribute("content", colors[key]);
    }
  }
  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, key);
    } catch {
      /* private mode */
    }
    window.dispatchEvent(new Event(EVENT));
  }
  return key;
}

export function setAccent(value: string): AccentKey {
  return applyAccent(value, { persist: true });
}

export function useAccent(): AccentKey {
  const [accent, setAccentState] = useState<AccentKey>(() =>
    typeof window === "undefined" ? "lime" : getAccent(),
  );

  useEffect(() => {
    const update = () => setAccentState(getAccent());
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return accent;
}

if (typeof document !== "undefined") {
  applyAccent(getAccent());
}
