import { describe, expect, it } from "vitest";

import { duelAuditSummary } from "./audit";

describe("duel audit summaries", () => {
  it("summarizes a live match with its mode, deck and players", () => {
    expect(
      duelAuditSummary({
        action: "duel.match.started",
        detail: {
          match_id: 7,
          mode: "duel",
          mode_label: "1v1",
          deck_title: "Cell biology",
          players: [
            { id: 1, name: "Aarav", role: "host", score: 0 },
            { id: 2, name: "Riya", role: "player", score: 0 },
          ],
        },
      }),
    ).toBe("Match #7 · 1v1 · Cell biology · Aarav (host) vs Riya");
  });

  it("summarizes a multi-versus result with winner, reason and scores", () => {
    expect(
      duelAuditSummary({
        action: "duel.match.finished",
        detail: {
          match_id: 9,
          mode: "multi",
          mode_label: "Multi-versus",
          deck_title: "Genetics",
          winner_name: "Riya",
          end_reason: "completed",
          players: [
            { id: 1, name: "Aarav", role: "host", score: 3 },
            { id: 2, name: "Riya", role: "player", score: 4 },
            { id: 3, name: "Kabir", role: "player", score: 1 },
          ],
        },
      }),
    ).toBe(
      "Match #9 · Multi-versus · Genetics · Winner: Riya (completed) · Aarav (host) 3 vs Riya 4 vs Kabir 1",
    );
  });

  it("handles draws and ignores unrelated audit entries", () => {
    expect(
      duelAuditSummary({
        action: "duel.match.finished",
        detail: {
          match_id: 11,
          mode: "duel",
          deck_title: "",
          winner_name: null,
          end_reason: "abandoned",
          players: [{ name: "Aarav", role: "host", score: 2 }],
        },
      }),
    ).toBe("Match #11 · 1v1 · Untitled deck · Draw (abandoned) · Aarav (host) 2");
    expect(
      duelAuditSummary({ action: "access.approve", detail: { reason: "ok" } }),
    ).toBeNull();
  });
});
