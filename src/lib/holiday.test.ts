import { describe, expect, it } from "vitest";

import { holidayThemeEnabledFor } from "./holiday";

describe("holidayThemeEnabledFor", () => {
  it("enables the holiday theme on production and staging app hosts", () => {
    expect(holidayThemeEnabledFor("pesupulse.mandeep.app")).toBe(true);
    expect(holidayThemeEnabledFor("pesupulse.vercel.app")).toBe(true);
    expect(holidayThemeEnabledFor("pesu-pulse-eight.vercel.app")).toBe(true);
    expect(holidayThemeEnabledFor("pesu-pulse-staging.vercel.app")).toBe(true);
    expect(holidayThemeEnabledFor("pesupulse-staging.mandeep.app")).toBe(true);
    expect(
      holidayThemeEnabledFor("pesu-pulse-staging-abc123.vercel.app"),
    ).toBe(true);
    expect(holidayThemeEnabledFor("localhost")).toBe(false);
    expect(holidayThemeEnabledFor("pesu-pulse-git-branch.vercel.app")).toBe(
      false,
    );
  });

  it("honors explicit local overrides", () => {
    expect(holidayThemeEnabledFor("localhost", "1")).toBe(true);
    expect(holidayThemeEnabledFor("pesupulse.mandeep.app", "0")).toBe(false);
  });
});
