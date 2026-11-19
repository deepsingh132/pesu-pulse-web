/**
 * Display preferences that belong to the device, not the account.
 *
 * Text size is applied to the root element so rem-based typography scales with
 * the student's choice, on top of the OS/browser font-size setting. Reduced
 * motion is additive to the OS `prefers-reduced-motion` query.
 */

export type TextSize = "normal" | "large" | "xlarge";

const TEXT_KEY = "pulse:text-size";
const MOTION_KEY = "pulse:reduce-motion";

export function getTextSize(): TextSize {
  try {
    const value = window.localStorage.getItem(TEXT_KEY);
    if (value === "large" || value === "xlarge" || value === "normal") {
      return value;
    }
  } catch {
    /* storage unavailable in private modes */
  }
  return "normal";
}

export function setTextSize(value: TextSize): void {
  try {
    window.localStorage.setItem(TEXT_KEY, value);
  } catch {
    /* non-fatal */
  }
  applyA11yPreferences();
}

export function getReduceMotion(): boolean {
  try {
    return window.localStorage.getItem(MOTION_KEY) === "1";
  } catch {
    return false;
  }
}

export function setReduceMotion(value: boolean): void {
  try {
    window.localStorage.setItem(MOTION_KEY, value ? "1" : "0");
  } catch {
    /* non-fatal */
  }
  applyA11yPreferences();
}

export function applyA11yPreferences(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.textSize = getTextSize();
  if (getReduceMotion()) {
    root.dataset.reduceMotion = "true";
  } else {
    delete root.dataset.reduceMotion;
  }
}
