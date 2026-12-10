import { useSyncExternalStore } from "react";

const KEY = "pesu-pulse-jago-hidden";
const THOUGHTS_KEY = "pesu-pulse-jago-thoughts";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

let hidden = typeof window === "undefined" ? false : read();
let thoughts = typeof window === "undefined" ? true : readThoughts();

function readThoughts(): boolean {
  try {
    return window.localStorage.getItem(THOUGHTS_KEY) !== "0";
  } catch {
    return true;
  }
}

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useJagoHidden() {
  const value = useSyncExternalStore(subscribe, () => hidden, () => hidden);
  return {
    hidden: value,
    setHidden(next: boolean) {
      hidden = next;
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
