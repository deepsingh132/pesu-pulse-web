import { describe, expect, it } from "vitest";

import { parseJagoPreference, resolveJagoHidden } from "./jago";

describe("Jago visibility defaults", () => {
  it("defaults hidden on mobile and visible on desktop", () => {
    expect(resolveJagoHidden(null, true)).toBe(true);
    expect(resolveJagoHidden(null, false)).toBe(false);
  });

  it("honours an explicit student preference on every viewport", () => {
    expect(resolveJagoHidden(false, true)).toBe(false);
    expect(resolveJagoHidden(true, false)).toBe(true);
  });

  it("only treats stored 1/0 values as explicit preferences", () => {
    expect(parseJagoPreference("1")).toBe(true);
    expect(parseJagoPreference("0")).toBe(false);
    expect(parseJagoPreference(null)).toBeNull();
    expect(parseJagoPreference("yes")).toBeNull();
  });
});
