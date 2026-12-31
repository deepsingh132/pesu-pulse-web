import { describe, expect, it } from "vitest";

import {
  CNR_MIN_SGPA,
  DISTINCTION_AWARD_RS,
  DISTINCTION_MIN_SGPA,
  MCA_BATCH_SIZE,
  MRD_MIN_SGPA,
  isMcaProgram,
  mcaSeatCounts,
  predictScholarship,
} from "./scholarship";

describe("PES scholarship prediction", () => {
  it("computes MCA batch seat bands for 477 students", () => {
    expect(MCA_BATCH_SIZE).toBe(477);
    expect(mcaSeatCounts()).toEqual({
      batchSize: 477,
      mrdSeats: 24,
      cnrSeats: 95,
      top25Seats: 119,
      mrdRankStart: 1,
      mrdRankEnd: 24,
      cnrRankStart: 25,
      cnrRankEnd: 119,
    });
  });

  it("predicts MRD, CNR Rao and no-scholarship ranges from projected SGPA", () => {
    expect(MRD_MIN_SGPA).toBe(9.0);
    expect(CNR_MIN_SGPA).toBe(8.5);
    expect(DISTINCTION_MIN_SGPA).toBe(7.75);
    expect(DISTINCTION_AWARD_RS).toBe(3000);

    const mrd = predictScholarship(9.12, "MCA");
    expect(mrd.band).toBe("mrd");
    expect(mrd.seats?.mrdSeats).toBe(24);
    expect(mrd.nextThreshold).toBeNull();
    expect(mrd.gap).toBe(0);

    expect(predictScholarship(9.0, "MCA").band).toBe("mrd");

    const cnr = predictScholarship(8.72, "MCA");
    expect(cnr.band).toBe("cnr");
    expect(cnr.nextThreshold).toBe(9.0);
    expect(cnr.gap).toBe(0.28);

    expect(predictScholarship(8.5, "MCA").band).toBe("cnr");

    const distinction = predictScholarship(8.0, "MCA");
    expect(distinction.band).toBe("distinction");
    expect(distinction.nextThreshold).toBe(8.5);
    expect(distinction.gap).toBe(0.5);
    expect(predictScholarship(7.75, "MCA").band).toBe("distinction");

    const none = predictScholarship(7.03, "MCA");
    expect(none.band).toBe("none");
    expect(none.nextThreshold).toBe(7.75);
    expect(none.gap).toBe(0.72);
    expect(none.seats?.top25Seats).toBe(119);
    expect(predictScholarship(7.74, "MCA").band).toBe("none");
  });

  it("detects MCA and does not apply the 477 batch seats to other courses", () => {
    expect(isMcaProgram("MCA")).toBe(true);
    expect(isMcaProgram(" Master of Computer Applications ")).toBe(true);
    expect(isMcaProgram("MCA ")).toBe(true);
    expect(isMcaProgram("B.Tech CSE")).toBe(false);
    expect(isMcaProgram(null)).toBe(false);

    const other = predictScholarship(9.2, "B.Tech CSE");
    expect(other.isMca).toBe(false);
    expect(other.seats).toBeNull();
    expect(other.band).toBe("mrd");
  });

  it("handles invalid SGPA safely", () => {
    const invalid = predictScholarship(Number.NaN, "MCA");
    expect(invalid.band).toBe("none");
    expect(invalid.sgpa).toBe(0);
    expect(invalid.gap).toBe(0);
  });
});
