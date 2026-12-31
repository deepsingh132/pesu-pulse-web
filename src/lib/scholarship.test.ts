import { describe, expect, it } from "vitest";

import {
  CNR_MIN_SGPA,
  DISTINCTION_AWARD_RS,
  DISTINCTION_MIN_SGPA,
  MCA_BATCH_SIZE,
  MRD_MIN_SGPA,
  courseBatchInfo,
  courseIdentity,
  isMcaProgram,
  parseBatchSize,
  predictScholarship,
  seatCountsForBatch,
} from "./scholarship";

describe("PES scholarship prediction", () => {
  it("computes MCA batch seat bands for 477 students", () => {
    expect(MCA_BATCH_SIZE).toBe(477);
    expect(seatCountsForBatch(477)).toEqual({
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

  it("uses the same percentage formula for any course batch size", () => {
    expect(seatCountsForBatch(120)).toMatchObject({
      mrdSeats: 6,
      cnrSeats: 24,
      top25Seats: 30,
      mrdRankEnd: 6,
      cnrRankStart: 7,
      cnrRankEnd: 30,
    });
    expect(seatCountsForBatch(123)).toMatchObject({
      mrdSeats: 6,
      cnrSeats: 25,
      top25Seats: 31,
      cnrRankStart: 7,
      cnrRankEnd: 31,
    });
  });

  it("detects MCA from program or branch and labels other courses", () => {
    expect(isMcaProgram("MCA")).toBe(true);
    expect(isMcaProgram(" Master of Computer Applications ")).toBe(true);
    expect(isMcaProgram("B.Tech CSE")).toBe(false);
    expect(isMcaProgram(null)).toBe(false);

    expect(courseIdentity("MCA", null)).toMatchObject({
      label: "MCA",
      isMca: true,
    });
    expect(courseIdentity("B.Tech.", "MCA")).toMatchObject({
      label: "MCA",
      isMca: true,
    });
    expect(courseIdentity("B.Tech.", "CSE")).toMatchObject({
      label: "B.Tech. · CSE",
      isMca: false,
    });
    expect(courseIdentity(null, null)).toMatchObject({
      label: "Your course",
      isMca: false,
    });
  });

  it("applies the 477 preset only to MCA and accepts a course batch size override", () => {
    expect(courseBatchInfo("MCA", null)).toMatchObject({
      batchSize: 477,
      batchSource: "preset",
      isMca: true,
    });
    expect(courseBatchInfo("Master of Computer Applications", null)).toMatchObject({
      batchSize: 477,
      batchSource: "preset",
    });
    expect(courseBatchInfo("B.Tech.", "CSE")).toMatchObject({
      batchSize: null,
      batchSource: null,
      isMca: false,
    });
    expect(courseBatchInfo("B.Tech.", "CSE", 123)).toMatchObject({
      batchSize: 123,
      batchSource: "custom",
    });
    expect(courseBatchInfo("MCA", null, 477)).toMatchObject({
      batchSize: 477,
      batchSource: "preset",
    });
    expect(courseBatchInfo("MCA", null, 500)).toMatchObject({
      batchSize: 500,
      batchSource: "custom",
    });
  });

  it("parses valid whole-number batch sizes and rejects invalid input", () => {
    expect(parseBatchSize("477")).toBe(477);
    expect(parseBatchSize(" 120 ")).toBe(120);
    expect(parseBatchSize(123.9)).toBe(123);
    expect(parseBatchSize("0")).toBeNull();
    expect(parseBatchSize("-5")).toBeNull();
    expect(parseBatchSize("abc")).toBeNull();
    expect(parseBatchSize("12.5")).toBeNull();
    expect(parseBatchSize("100001")).toBeNull();
    expect(parseBatchSize(null)).toBeNull();
  });

  it("predicts MRD, CNR Rao, Distinction and no-award bands for MCA", () => {
    expect(MRD_MIN_SGPA).toBe(9.0);
    expect(CNR_MIN_SGPA).toBe(8.5);
    expect(DISTINCTION_MIN_SGPA).toBe(7.75);
    expect(DISTINCTION_AWARD_RS).toBe(3000);

    const mrd = predictScholarship(9.12, { program: "MCA" });
    expect(mrd.band).toBe("mrd");
    expect(mrd.seats?.mrdSeats).toBe(24);
    expect(mrd.nextThreshold).toBeNull();
    expect(mrd.gap).toBe(0);
    expect(predictScholarship(9.0, { program: "MCA" }).band).toBe("mrd");

    const cnr = predictScholarship(8.72, { program: "MCA" });
    expect(cnr.band).toBe("cnr");
    expect(cnr.nextThreshold).toBe(9.0);
    expect(cnr.gap).toBe(0.28);
    expect(predictScholarship(8.5, { program: "MCA" }).band).toBe("cnr");

    const distinction = predictScholarship(8.0, { program: "MCA" });
    expect(distinction.band).toBe("distinction");
    expect(distinction.nextThreshold).toBe(8.5);
    expect(distinction.gap).toBe(0.5);
    expect(predictScholarship(7.75, { program: "MCA" }).band).toBe(
      "distinction",
    );

    const none = predictScholarship(7.03, { program: "MCA" });
    expect(none.band).toBe("none");
    expect(none.nextThreshold).toBe(7.75);
    expect(none.gap).toBe(0.72);
    expect(none.seats?.top25Seats).toBe(119);
    expect(predictScholarship(7.74, { program: "MCA" }).band).toBe("none");
  });

  it("predicts all bands for non-MCA courses without applying the MCA batch", () => {
    const mrd = predictScholarship(9.2, {
      program: "B.Tech.",
      branch: "CSE",
    });
    expect(mrd.band).toBe("mrd");
    expect(mrd.seats).toBeNull();
    expect(mrd.batchSize).toBeNull();

    const cnrWithBatch = predictScholarship(8.72, {
      program: "B.Tech.",
      branch: "CSE",
      batchSize: 123,
    });
    expect(cnrWithBatch.band).toBe("cnr");
    expect(cnrWithBatch.gap).toBe(0.28);
    expect(cnrWithBatch.seats).toMatchObject({
      batchSize: 123,
      mrdSeats: 6,
      cnrSeats: 25,
      top25Seats: 31,
    });

    const distinction = predictScholarship(8.0, {
      program: "B.Tech.",
      branch: "CSE",
    });
    expect(distinction.band).toBe("distinction");
    expect(distinction.seats).toBeNull();

    const none = predictScholarship(7.03, {
      program: "B.Tech.",
      branch: "CSE",
      batchSize: 123,
    });
    expect(none.band).toBe("none");
    expect(none.seats?.top25Seats).toBe(31);
  });

  it("handles invalid SGPA safely", () => {
    const invalid = predictScholarship(Number.NaN, { program: "MCA" });
    expect(invalid.band).toBe("none");
    expect(invalid.sgpa).toBe(0);
    expect(invalid.gap).toBe(0);
  });
});
