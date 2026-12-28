import { describe, expect, it } from "vitest";

import { featureKeyForPath, takeFeatureUsageReport } from "./featureUsage";

describe("feature discovery usage tracking", () => {
  it("maps catalog feature routes to their discovery keys", () => {
    expect(featureKeyForPath("/study-buddy")).toBe("study_buddy");
    expect(featureKeyForPath("/duels/join/ABC123")).toBe("pulse_duel");
    expect(featureKeyForPath("/ai-tutor")).toBe("ai_tutor");
    expect(featureKeyForPath("/exam")).toBe("syllabus");
    expect(featureKeyForPath("/materials/view")).toBe("material_downloads");
    expect(featureKeyForPath("/placements")).toBe("placement_tales");
    expect(featureKeyForPath("/study/esa-papers")).toBe("esa_papers");
    expect(featureKeyForPath("/")).toBeNull();
    expect(featureKeyForPath("/study")).toBeNull();
  });

  it("reports a feature at most once per local day", () => {
    const day = new Date(2026, 11, 28, 10, 0, 0);
    const nextDay = new Date(2026, 11, 29, 10, 0, 0);
    expect(takeFeatureUsageReport(900001, "study_buddy", day)).toBe(true);
    expect(takeFeatureUsageReport(900001, "study_buddy", day)).toBe(false);
    expect(takeFeatureUsageReport(900001, "pulse_duel", day)).toBe(true);
    expect(takeFeatureUsageReport(900001, "study_buddy", nextDay)).toBe(true);
  });
});
