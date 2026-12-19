import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DAY_NAMES,
  RISK_LABEL,
  initials,
  isStale,
  pct,
  relativeTime,
} from "./format";

afterEach(() => {
  vi.useRealTimers();
});

describe("format helpers", () => {
  it("formats percentages and handles missing values", () => {
    expect(pct(83.333, 1)).toBe("83.3%");
    expect(pct(85, 0)).toBe("85%");
    expect(pct(null)).toBe("—");
    expect(pct(undefined)).toBe("—");
    expect(pct(Number.NaN)).toBe("—");
  });

  it("builds initials safely", () => {
    expect(initials("Mandeep Singh")).toBe("MS");
    expect(initials("Aarav")).toBe("A");
    expect(initials("")).toBe("P");
    expect(initials(null)).toBe("P");
  });

  it("treats naive server timestamps as UTC and computes relative times", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T12:00:00Z"));
    expect(relativeTime("2026-12-19T11:59:45")).toBe("just now");
    expect(relativeTime("2026-12-19T11:55:00")).toBe("5 min ago");
    expect(relativeTime("2026-12-19T10:00:00")).toBe("2 h ago");
    expect(relativeTime("2026-12-17T12:00:00")).toBe("2 d ago");
    expect(relativeTime(null)).toBe("never");
  });

  it("detects stale timestamps and exposes stable labels", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T12:00:00Z"));
    expect(isStale("2026-12-19T11:50:00", 30)).toBe(false);
    expect(isStale("2026-12-19T11:00:00", 30)).toBe(true);
    expect(isStale(null)).toBe(true);
    expect(DAY_NAMES[0]).toBe("Sunday");
    expect(RISK_LABEL.at_risk).toBe("Tight");
  });
});