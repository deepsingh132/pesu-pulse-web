import { describe, expect, it } from "vitest";

import { isJagoFocusPath } from "./focusMode";

describe("isJagoFocusPath", () => {
  it("suppresses Jago on chat so the composer and send button stay clear", () => {
    expect(isJagoFocusPath("/chat")).toBe(true);
    expect(isJagoFocusPath("/chat/")).toBe(true);
    expect(isJagoFocusPath("/chat/threads/1")).toBe(true);
  });

  it("keeps existing focus routes suppressed and normal pages available", () => {
    expect(isJagoFocusPath("/study-buddy")).toBe(true);
    expect(isJagoFocusPath("/study/review")).toBe(true);
    expect(isJagoFocusPath("/study/12/review")).toBe(true);
    expect(isJagoFocusPath("/duels/7")).toBe(true);
    expect(isJagoFocusPath("/study")).toBe(false);
    expect(isJagoFocusPath("/clubs")).toBe(false);
    expect(isJagoFocusPath("/")).toBe(false);
  });
});
