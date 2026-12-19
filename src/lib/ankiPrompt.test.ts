import { describe, expect, it } from "vitest";

import { buildAnkiPrompt, buildMockIsaPrompt } from "./ankiPrompt";

const OPTIONS = {
  subject: "Databases and Applications",
  code: "UQ26CA653A",
  isa: 1 as const,
  units: "Unit 1, Unit 2",
};

describe("AI import prompts", () => {
  it("asks for explicit same-topic Distractors for deck MCQs", () => {
    const prompt = buildAnkiPrompt(OPTIONS);
    expect(prompt).toContain("Front,Back,Distractors,Tags,Media");
    expect(prompt).toContain("Distractors rule for cards.csv");
    expect(prompt).toContain("No keyword-match giveaway");
    expect(prompt).toContain("separated by");
    expect(prompt).toContain("||");
    expect(prompt).toContain("isa_papers.json");
  });

  it("includes distractor quality rules in the mock-ISA-only prompt", () => {
    const prompt = buildMockIsaPrompt(OPTIONS);
    expect(prompt).toContain("No keyword-match giveaway");
    expect(prompt).toContain("Plausibility test");
    expect(prompt).toContain("answer_index");
    expect(prompt).toContain("isa_papers.json");
  });
});
