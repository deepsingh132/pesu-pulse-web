import { describe, expect, it } from "vitest";

import {
  DISPLAY_NAME_MAX_LENGTH,
  normalizeDisplayName,
  validateDisplayName,
} from "./registration";

describe("registration name validation", () => {
  it("trims outer whitespace and collapses internal runs", () => {
    expect(normalizeDisplayName("  Aarav \t\n  Sharma  ")).toBe("Aarav Sharma");
    expect(normalizeDisplayName("   ")).toBe("");
  });

  it("rejects blank and too-long names", () => {
    expect(validateDisplayName("")).toBe("Name is required.");
    expect(validateDisplayName("   \t\n ")).toBe("Name is required.");
    expect(validateDisplayName("x".repeat(DISPLAY_NAME_MAX_LENGTH))).toBeNull();
    expect(validateDisplayName("x".repeat(DISPLAY_NAME_MAX_LENGTH + 1))).toBe(
      "Name must be 120 characters or fewer.",
    );
  });
});
