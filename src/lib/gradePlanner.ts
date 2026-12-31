import type { ResultsPayload } from "./types";

export const GRADE_CUTOFFS = [
  ["S", 90],
  ["A", 80],
  ["B", 70],
  ["C", 60],
  ["D", 50],
  ["E", 40],
  ["F", 0],
] as const;

export const GRADE_POINTS: Record<string, number> = {
  S: 10,
  A: 9,
  B: 8,
  C: 7,
  D: 6,
  E: 5,
  F: 0,
};

/** PESU marks split: ISA 1 (40→20) + ISA 2 (40→20) + ESA (100→50) + internals (10). */
export const COMPONENT_WEIGHTS = {
  isa1: 20,
  isa2: 20,
  esa: 50,
  internals: 10,
} as const;

export const DEFAULT_ESA_MARK = 60;
export const DEFAULT_INTERNALS_MARK = 8;
export const ISA_RAW_MAX = 40;

export interface IsaComponent {
  marks: number;
  max: number;
  scaled: number;
}

export interface PlannerSubject {
  code: string;
  name: string;
  isa1: IsaComponent | null;
  isa2: IsaComponent | null;
  cutoff: number | null;
}

export interface PlannerProjection {
  isa1Scaled: number;
  isa2Scaled: number;
  isa2Estimated: boolean;
  isaTotal: number;
  esaMark: number;
  esaScaled: number;
  internals: number;
  total: number;
  grade: string;
  needed: number;
  secured: boolean;
  impossible: boolean;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function gradeFor(total: number): string {
  for (const [grade, cutoff] of GRADE_CUTOFFS) {
    if (total >= cutoff) return grade;
  }
  return "F";
}

export function cutoffFor(grade: string): number {
  return GRADE_CUTOFFS.find(([key]) => key === grade)?.[1] ?? 0;
}

/** Scale a 40-mark ISA assessment to its 20-mark contribution. */
export function scaleIsa(marks: number, maxMarks: number): number {
  if (
    !Number.isFinite(marks) ||
    !Number.isFinite(maxMarks) ||
    maxMarks <= 0
  ) {
    return 0;
  }
  return clamp(
    (marks / maxMarks) * COMPONENT_WEIGHTS.isa1,
    0,
    COMPONENT_WEIGHTS.isa1,
  );
}

/** Scale a 100-mark ESA paper to its 50-mark contribution. */
export function scaleEsa(esaMark: number): number {
  return clamp(
    (esaMark / 100) * COMPONENT_WEIGHTS.esa,
    0,
    COMPONENT_WEIGHTS.esa,
  );
}

/** Default pending ISA 2 estimate: mirror the student's ISA 1 percentage. */
export function defaultIsa2RawEstimate(subject: PlannerSubject): number {
  if (!subject.isa1 || subject.isa1.max <= 0) return 0;
  return clamp(
    (subject.isa1.marks / subject.isa1.max) * ISA_RAW_MAX,
    0,
    ISA_RAW_MAX,
  );
}

export function extractPlannerSubjects(
  groups: ResultsPayload["isa"],
): PlannerSubject[] {
  const subjects = new Map<string, PlannerSubject>();
  for (const group of groups) {
    const match = group.assessment.match(/\bisa\s*[- ]?\s*(\d+)\b/i);
    if (!match) continue;
    const slot = Number(match[1]);
    if (slot !== 1 && slot !== 2) continue;
    const key = slot === 1 ? "isa1" : "isa2";
    for (const row of group.subjects) {
      const code = row.subject_code.trim();
      if (!code) continue;
      const marks = Number(row.marks);
      const maxMarks = row.max_marks ?? 0;
      if (!Number.isFinite(marks) || maxMarks <= 0) continue;
      const current = subjects.get(code) ?? {
        code,
        name: row.subject_name || code,
        isa1: null,
        isa2: null,
        cutoff: row.cutoff_marks ?? null,
      };
      if (!current[key]) {
        current[key] = {
          marks,
          max: maxMarks,
          scaled: scaleIsa(marks, maxMarks),
        };
      }
      current.name = row.subject_name || current.name;
      if (row.cutoff_marks != null) current.cutoff = row.cutoff_marks;
      subjects.set(code, current);
    }
  }
  return [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function projectSubject(
  subject: PlannerSubject,
  options: {
    esaMark: number;
    internals: number;
    targetCutoff: number;
    /** Raw ISA 2 estimate out of 40, used only when ISA 2 is not published. */
    isa2RawEstimate?: number;
  },
): PlannerProjection {
  const isa1Scaled = subject.isa1?.scaled ?? 0;
  const isa2Estimated = subject.isa2 === null;
  const isa2Raw = clamp(
    options.isa2RawEstimate ?? defaultIsa2RawEstimate(subject),
    0,
    ISA_RAW_MAX,
  );
  const isa2Scaled =
    subject.isa2?.scaled ?? (isa2Estimated ? scaleIsa(isa2Raw, ISA_RAW_MAX) : 0);
  const isaTotal = isa1Scaled + isa2Scaled;
  const esaMark = clamp(options.esaMark, 0, 100);
  const internals = clamp(
    options.internals,
    0,
    COMPONENT_WEIGHTS.internals,
  );
  const esaScaled = scaleEsa(esaMark);
  const total = isaTotal + esaScaled + internals;
  const neededRaw =
    ((options.targetCutoff - isaTotal - internals) / COMPONENT_WEIGHTS.esa) *
    100;
  const secured = neededRaw <= 0;
  const impossible = neededRaw > 100;
  const needed = Math.ceil(clamp(neededRaw, 0, 100));
  return {
    isa1Scaled,
    isa2Scaled,
    isa2Estimated,
    isaTotal,
    esaMark,
    esaScaled,
    internals,
    total,
    grade: gradeFor(total),
    needed,
    secured,
    impossible,
  };
}
