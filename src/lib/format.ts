import type { ClassStatus, RiskStatus } from "./types";

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function pct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

function parseTimestamp(value: string): Date {
  const trimmed = value.trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  // Backend timestamps may be naive UTC strings. Treat
  // those as UTC instead of letting the browser read them as local time.
  return new Date(dateOnly || hasZone ? trimmed : `${trimmed}Z`);
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = parseTimestamp(iso);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

export function longDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = parseTimestamp(iso);
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function clockTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = parseTimestamp(iso);
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "never";
  const then = parseTimestamp(iso).getTime();
  const diff = Date.now() - then;
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} d ago`;
}

export function isStale(iso: string | null | undefined, minutes = 30): boolean {
  if (!iso) return true;
  return Date.now() - parseTimestamp(iso).getTime() > minutes * 60_000;
}

export const RISK_COLOR: Record<RiskStatus, string> = {
  safe: "var(--color-lime)",
  watch: "var(--color-sky)",
  at_risk: "var(--color-amber)",
  critical: "var(--color-danger)",
};

export const RISK_TEXT: Record<RiskStatus, string> = {
  safe: "text-lime",
  watch: "text-sky",
  at_risk: "text-amber",
  critical: "text-danger",
};

export const RISK_LABEL: Record<RiskStatus, string> = {
  safe: "Comfortable",
  watch: "Watch",
  at_risk: "Tight",
  critical: "Below target",
};

