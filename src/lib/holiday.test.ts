import { describe, expect, it } from "vitest";

import { holidayThemeEnabledFor } from "./holiday";

describe("holidayThemeEnabledFor", () => {
  it("enables the holiday theme only on staging hosts by default", () => {
    expect(holidayThemeEnabledFor("pesu-pulse-staging.vercel.app")).toBe(true);
    expect(
      holidayThemeEnabledFor("pesu-pulse-staging-abc123.vercel.app"),
    ).toBe(true);
    expect(holidayThemeEnabledFor("pesupulse.vercel.app")).toBe(false);
    expect(holidayThemeEnabledFor("localhost")).toBe(false);
  });

  it("honors explicit local overrides", () => {
    expect(holidayThemeEnabledFor("localhost", "1")).toBe(true);
    expect(holidayThemeEnabledFor("pesu-pulse-staging.vercel.app", "0")).toBe(
      false,
    );
  });
});
