import { useSyncExternalStore } from "react";

const KEY = "pesu-pulse-low-data";
const EVENT = "pesu:low-data-changed";

type Connection = { saveData?: boolean };
function systemSaveData(): boolean {
  if (typeof navigator === "undefined") return false;
  return Boolean((navigator as Navigator & { connection?: Connection }).connection?.saveData);
}

function read(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const value = window.localStorage.getItem(KEY);
    if (value === "1") return true;
    if (value === "0") return false;
  } catch {
    /* private mode */
  }
  return systemSaveData();
}

let enabled = read();
const listeners = new Set<() => void>();

function apply(value: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.lowData = value ? "1" : "0";
  document.documentElement.style.setProperty(
    "color-scheme",
    document.documentElement.dataset.theme === "light" ? "light" : "dark",
  );
}

export function isLowData(): boolean {
  return enabled;
}

export function setLowData(value: boolean): void {
  enabled = value;
  try {
    window.localStorage.setItem(KEY, value ? "1" : "0");
  } catch {
    /* private mode */
  }
  apply(value);
  for (const listener of listeners) listener();
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLowData() {
  const value = useSyncExternalStore(subscribe, () => enabled, () => enabled);
  return { enabled: value, setEnabled: setLowData };
}

if (typeof document !== "undefined") apply(enabled);
