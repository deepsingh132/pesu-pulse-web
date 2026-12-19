import { describe, expect, it } from "vitest";

import type {
  StudyBuddyPaper,
  StudyBuddyTheory,
  StudyBuddyTheoryAiResult,
} from "./types";
import {
  answeredTheoryCount,
  applyTheoryGradeResults,
  buildTheoryGradeRequest,
  theoryFeedbackMap,
} from "./theoryGrading";

function theory(id: string, cardId = 0): StudyBuddyTheory {
  return {
    id,
    card_id: cardId,
    question: `Question ${id}?`,
    answer: `Model answer ${id}.`,
    marks: 4,
    keywords: ["key"],
    source: {
      deck_id: cardId ? 1 : 0,
      deck_title: "Deck",
      kind: cardId ? "notes" : "ai_paper",
      source_ref: "",
    },
  };
}

function paper(overrides: Partial<StudyBuddyPaper> = {}): StudyBuddyPaper {
  return {
    ready: true,
    subject: {
      subject_id: 1,
      subject_code: "DBMS",
      subject_title: "Database Systems",
    },
    isa: 1,
    unit_titles: [],
    pattern: {
      total_marks: 40,
      duration_minutes: 60,
      mcq: {
        count: 20,
        total: 24,
        one_mark: { count: 16, marks: 1, total: 16 },
        two_mark: { count: 4, marks: 2, total: 8 },
      },
      theory: { count: 4, marks: 4, total: 16 },
    },
    mcq: [],
    theory: [theory("theory-11", 11), theory("theory-12", 12)],
    source_counts: { decks: 1, mcq_cards: 20, theory_cards: 4 },
    ...overrides,
  };
}

function result(
  id: string,
  overrides: Partial<StudyBuddyTheoryAiResult> = {},
): StudyBuddyTheoryAiResult {
  return {
    id,
    score: 3,
    max_marks: 4,
    feedback: "Good coverage.",
    graded: true,
    skipped: false,
    ...overrides,
  };
}

describe("theoryGrading helpers", () => {
  it("counts only non-blank theory answers", () => {
    const questions = [theory("a"), theory("b"), theory("c")];
    expect(
      answeredTheoryCount(questions, {
        a: "Normalization removes redundancy.",
        b: "   \n\t ",
      }),
    ).toBe(1);
    expect(answeredTheoryCount(questions, {})).toBe(0);
  });

  it("builds a paper_id request for imported papers and card_ids for deck papers", () => {
    const answers = { "theory-11": "Answer one", "theory-12": "" };
    const imported = buildTheoryGradeRequest(
      paper({ paper_id: 9, theory: [theory("long-1")] }),
      { "long-1": "Imported answer" },
    );
    expect(imported).toEqual({
      paper_id: 9,
      answers: [{ question_id: "long-1", answer: "Imported answer" }],
    });
    expect("card_ids" in imported).toBe(false);

    const deck = buildTheoryGradeRequest(paper(), answers);
    expect(deck).toEqual({
      card_ids: [11, 12],
      answers: [
        { question_id: "theory-11", answer: "Answer one" },
        { question_id: "theory-12", answer: "" },
      ],
    });
    expect("paper_id" in deck).toBe(false);
  });

  it("applies AI scores only for answered/graded questions", () => {
    const previous = { "theory-11": 1, "theory-12": 2 };
    const next = applyTheoryGradeResults(
      [
        result("theory-11", { score: 4 }),
        result("theory-12", {
          score: 0,
          feedback: "",
          graded: false,
          skipped: true,
        }),
      ],
      previous,
    );
    expect(next).toEqual({ "theory-11": 4, "theory-12": 2 });
    expect(previous).toEqual({ "theory-11": 1, "theory-12": 2 });
  });

  it("collects trimmed feedback only for graded answers", () => {
    expect(
      theoryFeedbackMap([
        result("a", { feedback: "  Missing index detail.  " }),
        result("b", { feedback: "   " }),
        result("c", { graded: false, skipped: true, feedback: "skip" }),
      ]),
    ).toEqual({ a: "Missing index detail." });
  });
});
