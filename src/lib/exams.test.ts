import { describe, expect, it } from "vitest";

import { assessmentLabel } from "./exams";

describe("assessmentLabel", () => {
  it("normalizes portal cycle labels to ISA-N without treating them as dates", () => {
    expect(assessmentLabel("ISA 1 Dec 2026")).toBe("ISA-1");
    expect(assessmentLabel("ISA 2 Apr 2027")).toBe("ISA-2");
    expect(assessmentLabel("  isa   1  December  2026 ")).toBe("ISA-1");
    expect(assessmentLabel("ISA-1")).toBe("ISA-1");
    expect(assessmentLabel("ISA 2")).toBe("ISA-2");
  });

  it("preserves unknown labels and supplies a fallback", () => {
    expect(assessmentLabel("ISA 1 Mock 2026")).toBe("ISA 1 Mock 2026");
    expect(assessmentLabel("Backlog Exam")).toBe("Backlog Exam");
    expect(assessmentLabel("")).toBe("Assessment");
    expect(assessmentLabel(null)).toBe("Assessment");
  });
});
