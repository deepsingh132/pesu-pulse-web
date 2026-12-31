export const MCA_BATCH_SIZE = 477;
export const MRD_SHARE = 0.05;
export const CNR_SHARE = 0.2;
export const MAX_COURSE_BATCH_SIZE = 100000;
/** Commonly cited PES scholarship benchmark (CGPA for MRD; SGPA proxy here). */
export const MRD_MIN_SGPA = 9.0;
/** Commonly cited PES CNR Rao minimum SGPA benchmark. */
export const CNR_MIN_SGPA = 8.5;
/** Distinction Award: 7.75+ SGPA, Rs. 3,000 award + merit certificate. */
export const DISTINCTION_MIN_SGPA = 7.75;
export const DISTINCTION_AWARD_RS = 3000;

export interface ScholarshipSeatCounts {
  batchSize: number;
  mrdSeats: number;
  cnrSeats: number;
  top25Seats: number;
  mrdRankStart: number;
  mrdRankEnd: number;
  cnrRankStart: number;
  cnrRankEnd: number;
}

export interface CourseBatchPreset {
  key: string;
  label: string;
  batchSize: number;
}

export interface CourseBatchInfo {
  key: string;
  label: string;
  preset: CourseBatchPreset | null;
  batchSize: number | null;
  batchSource: "preset" | "custom" | null;
  isMca: boolean;
}

export type ScholarshipBand = "mrd" | "cnr" | "distinction" | "none";

export interface ScholarshipPredictionInput {
  program?: string | null;
  branch?: string | null;
  batchSize?: number | string | null;
}

export interface ScholarshipPrediction {
  band: ScholarshipBand;
  sgpa: number;
  courseKey: string;
  courseLabel: string;
  isMca: boolean;
  batchSize: number | null;
  batchSource: "preset" | "custom" | null;
  seats: ScholarshipSeatCounts | null;
  nextThreshold: number | null;
  gap: number;
}

/**
 * Known course batch presets. MCA is the only batch size we can confirm from
 * the university's published strength; every other course uses the same seat
 * formula with that course's own batch size.
 */
export const COURSE_BATCH_PRESETS: readonly CourseBatchPreset[] = [
  { key: "mca", label: "MCA", batchSize: MCA_BATCH_SIZE },
];

function cleanCoursePart(value?: string | null): string {
  return (value || "").trim().replace(/\s+/g, " ");
}

function normalizeCoursePart(value?: string | null): string {
  return cleanCoursePart(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function isMcaProgram(program?: string | null): boolean {
  const normalized = normalizeCoursePart(program);
  return (
    /\bmca\b/.test(normalized) ||
    normalized.includes("master of computer applications")
  );
}

export function isMcaCourse(
  program?: string | null,
  branch?: string | null,
): boolean {
  return isMcaProgram(program) || isMcaProgram(branch);
}

export function courseIdentity(
  program?: string | null,
  branch?: string | null,
): { key: string; label: string; isMca: boolean } {
  const cleanProgram = cleanCoursePart(program);
  const cleanBranch = cleanCoursePart(branch);
  const isMca = isMcaCourse(cleanProgram, cleanBranch);
  const normalizedProgram = normalizeCoursePart(cleanProgram);
  const normalizedBranch = normalizeCoursePart(cleanBranch);
  const key = `${normalizedProgram || "unknown"}|${normalizedBranch || "unknown"}`;

  if (isMca) return { key, label: "MCA", isMca };

  const parts: string[] = [];
  if (cleanProgram) parts.push(cleanProgram);
  if (
    cleanBranch &&
    normalizeCoursePart(cleanBranch) !== normalizedProgram
  ) {
    parts.push(cleanBranch);
  }
  return {
    key,
    label: parts.join(" · ") || "Your course",
    isMca: false,
  };
}

export function parseBatchSize(
  value: number | string | null | undefined,
): number | null {
  if (value == null) return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    const size = Math.floor(value);
    return size >= 1 && size <= MAX_COURSE_BATCH_SIZE ? size : null;
  }
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const size = Number(trimmed);
  return Number.isSafeInteger(size) &&
    size >= 1 &&
    size <= MAX_COURSE_BATCH_SIZE
    ? size
    : null;
}

export function courseBatchInfo(
  program?: string | null,
  branch?: string | null,
  customBatchSize?: number | string | null,
): CourseBatchInfo {
  const course = courseIdentity(program, branch);
  const preset = course.isMca ? COURSE_BATCH_PRESETS[0] : null;
  const custom = parseBatchSize(customBatchSize);
  if (custom != null) {
    return {
      ...course,
      preset,
      batchSize: custom,
      batchSource:
        preset && custom === preset.batchSize ? "preset" : "custom",
    };
  }
  if (preset) {
    return {
      ...course,
      preset,
      batchSize: preset.batchSize,
      batchSource: "preset",
    };
  }
  return {
    ...course,
    preset: null,
    batchSize: null,
    batchSource: null,
  };
}

export function seatCountsForBatch(batchSize: number): ScholarshipSeatCounts {
  const size = Math.max(1, Math.floor(batchSize));
  const mrdSeats = Math.round(size * MRD_SHARE);
  const cnrSeats = Math.round(size * CNR_SHARE);
  return {
    batchSize: size,
    mrdSeats,
    cnrSeats,
    top25Seats: mrdSeats + cnrSeats,
    mrdRankStart: 1,
    mrdRankEnd: mrdSeats,
    cnrRankStart: mrdSeats + 1,
    cnrRankEnd: mrdSeats + cnrSeats,
  };
}

export function predictScholarship(
  sgpa: number,
  input: ScholarshipPredictionInput = {},
): ScholarshipPrediction {
  const finite = Number.isFinite(sgpa) && sgpa > 0;
  const band: ScholarshipBand = !finite
    ? "none"
    : sgpa >= MRD_MIN_SGPA
      ? "mrd"
      : sgpa >= CNR_MIN_SGPA
        ? "cnr"
        : sgpa >= DISTINCTION_MIN_SGPA
          ? "distinction"
          : "none";
  const nextThreshold =
    band === "mrd"
      ? null
      : band === "cnr"
        ? MRD_MIN_SGPA
        : band === "distinction"
          ? CNR_MIN_SGPA
          : DISTINCTION_MIN_SGPA;
  const gap =
    nextThreshold != null && finite
      ? Math.max(0, Math.round((nextThreshold - sgpa) * 100) / 100)
      : 0;
  const batch = courseBatchInfo(
    input.program,
    input.branch,
    input.batchSize,
  );
  return {
    band,
    sgpa: finite ? sgpa : 0,
    courseKey: batch.key,
    courseLabel: batch.label,
    isMca: batch.isMca,
    batchSize: batch.batchSize,
    batchSource: batch.batchSource,
    seats: batch.batchSize != null ? seatCountsForBatch(batch.batchSize) : null,
    nextThreshold,
    gap,
  };
}

export function scholarshipBatchStorageKey(courseKey: string): string {
  return `pulse:scholarship-batch:${courseKey}`;
}
