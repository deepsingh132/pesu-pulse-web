const MONTHS = new Set([
  "jan",
  "january",
  "feb",
  "february",
  "mar",
  "march",
  "apr",
  "april",
  "may",
  "jun",
  "june",
  "jul",
  "july",
  "aug",
  "august",
  "sep",
  "sept",
  "september",
  "oct",
  "october",
  "nov",
  "november",
  "dec",
  "december",
]);

const ASSESSMENT_RE =
  /^(isa)\s*[-–—]?\s*(ii|i|2|1)\b(?:\s+([a-z]{3,9}))?(?:\s+(\d{4}))?$/i;

/**
 * Portal seating calls the assessment "ISA 1 Dec 2026". That suffix is the
 * exam cycle (December 2026), not the exam date. Normalize it to the same
 * "ISA-1" label used by timetable/announcement rows so it cannot be misread.
 */
export function assessmentLabel(value: string | null | undefined): string {
  const text = (value || "").trim().replace(/\s+/g, " ");
  if (!text) return "Assessment";
  const match = ASSESSMENT_RE.exec(text);
  if (!match) return text;
  const month = (match[3] || "").toLowerCase();
  if (month && !MONTHS.has(month)) return text;
  const token = match[2].toLowerCase();
  return token === "2" || token === "ii" ? "ISA-2" : "ISA-1";
}
