import { useSyncExternalStore } from "react";

const KEY = "pesu-pulse-jago-hidden";
const THOUGHTS_KEY = "pesu-pulse-jago-thoughts";
export const JAGO_MOBILE_QUERY = "(max-width: 1023px)";
const listeners = new Set<() => void>();

export function parseJagoPreference(raw: string | null): boolean | null {
  if (raw === "1") return true;
  if (raw === "0") return false;
  return null;
}

export function resolveJagoHidden(
  preference: boolean | null,
  mobileViewport: boolean,
): boolean {
  return preference ?? mobileViewport;
}

function readPreference(): boolean | null {
  try {
    return parseJagoPreference(window.localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

function readMobileViewport(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  try {
    return window.matchMedia(JAGO_MOBILE_QUERY).matches;
  } catch {
    return false;
  }
}

function readThoughts(): boolean {
  try {
    return window.localStorage.getItem(THOUGHTS_KEY) !== "0";
  } catch {
    return true;
  }
}

let preference: boolean | null =
  typeof window === "undefined" ? null : readPreference();
let mobileViewport =
  typeof window === "undefined" ? false : readMobileViewport();
let hidden = resolveJagoHidden(preference, mobileViewport);
let thoughts = typeof window === "undefined" ? true : readThoughts();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

if (typeof window !== "undefined" && window.matchMedia) {
  try {
    const media = window.matchMedia(JAGO_MOBILE_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      mobileViewport = event.matches;
      hidden = resolveJagoHidden(preference, mobileViewport);
      emit();
    };
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", onChange);
    } else if (typeof media.addListener === "function") {
      media.addListener(onChange);
    }
  } catch {
    /* older browser: keep the initial viewport decision */
  }
}

export function useJagoHidden() {
  const value = useSyncExternalStore(subscribe, () => hidden, () => false);
  return {
    hidden: value,
    /** True until the student explicitly shows or hides Jago on this device. */
    isDefault: preference === null,
    setHidden(next: boolean) {
      preference = next;
      hidden = resolveJagoHidden(preference, mobileViewport);
      try {
        window.localStorage.setItem(KEY, next ? "1" : "0");
      } catch {
        /* private mode */
      }
      emit();
    },
  };
}

export function useJagoThoughts() {
  const value = useSyncExternalStore(subscribe, () => thoughts, () => thoughts);
  return {
    enabled: value,
    setEnabled(next: boolean) {
      thoughts = next;
      try {
        window.localStorage.setItem(THOUGHTS_KEY, next ? "1" : "0");
      } catch {
        /* private mode */
      }
      emit();
    },
  };
}
