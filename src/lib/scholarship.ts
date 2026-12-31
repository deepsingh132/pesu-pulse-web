export const MCA_BATCH_SIZE = 477;
export const MRD_SHARE = 0.05;
export const CNR_SHARE = 0.2;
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

export type ScholarshipBand = "mrd" | "cnr" | "distinction" | "none";

export function isMcaProgram(program?: string | null): boolean {
  const normalized = (program || "").trim().toLowerCase();
  return (
    /\bmca\b/.test(normalized) ||
    normalized.includes("master of computer applications")
  );
}

export function mcaSeatCounts(batchSize = MCA_BATCH_SIZE): ScholarshipSeatCounts {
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
  program?: string | null,
): {
  band: ScholarshipBand;
  sgpa: number;
  isMca: boolean;
  seats: ScholarshipSeatCounts | null;
  nextThreshold: number | null;
  gap: number;
} {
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
  const mca = isMcaProgram(program);
  return {
    band,
    sgpa: finite ? sgpa : 0,
    isMca: mca,
    seats: mca ? mcaSeatCounts() : null,
    nextThreshold,
    gap,
  };
}
