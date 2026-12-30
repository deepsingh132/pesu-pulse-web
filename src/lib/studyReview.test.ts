import { describe, expect, it } from "vitest";

import { parseReviewLaunch } from "./studyReview";

describe("parseReviewLaunch", () => {
  it("defaults to the full normal queue", () => {
    expect(parseReviewLaunch(new URLSearchParams())).toEqual({
      limit: 50,
      hard: false,
      cardId: null,
    });
  });

  it("parses short nudge sessions with optional hard/card filters", () => {
    expect(
      parseReviewLaunch(
        new URLSearchParams("limit=5&hard=1&card_id=42&nudge=hard"),
      ),
    ).toEqual({ limit: 5, hard: true, cardId: 42 });
    expect(
      parseReviewLaunch(new URLSearchParams("limit=3&nudge=streak")),
    ).toEqual({ limit: 3, hard: false, cardId: null });
  });

  it("clamps invalid limits and ignores malformed card ids", () => {
    expect(parseReviewLaunch(new URLSearchParams("limit=999"))).toMatchObject({
      limit: 50,
    });
    expect(parseReviewLaunch(new URLSearchParams("limit=0"))).toMatchObject({
      limit: 50,
    });
    expect(
      parseReviewLaunch(new URLSearchParams("card_id=abc&hard=yes")),
    ).toEqual({ limit: 50, hard: false, cardId: null });
  });
});
