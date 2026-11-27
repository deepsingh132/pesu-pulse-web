import { BookOpen, Calculator, GraduationCap, Layers } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Badge, Button, Card, CardHeader, EmptyState, ProgressBar, Skeleton, cx } from "../components/ui";
import type { ResultsPayload } from "../lib/types";
import { useApi } from "../lib/useApi";

type Tab = "isa" | "esa" | "grades" | "planner";

export function ResultsPage() {
  const [tab, setTab] = useState<Tab>("isa");
  const { data, loading } = useApi<ResultsPayload>("/results");

  const counts = {
    isa: data?.isa.length ?? 0,
    esa: data?.esa.length ?? 0,
    grades: data?.grades.length ?? 0,
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Results</h1>
          <p className="mt-1 text-sm text-muted">
            Internal assessment marks and semester-end grades from PESU Academy.
          </p>
        </div>
        <Link to="/exam">
          <Button variant="secondary" size="sm">
            <GraduationCap className="size-3.5" />
            Exam mode
          </Button>
        </Link>
      </header>

      <div className="inline-flex rounded-xl border border-line bg-surface p-1">
        {(
          [
            ["isa", "ISA marks", counts.isa],
            ["esa", "ESA grades", counts.esa],
            ["grades", "Semesters", counts.grades],
            ["planner", "Grade planner", 0],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cx(
              "flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition",
              tab === key
                ? "bg-elevated text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]"
                : "text-muted hover:text-ink",
            )}
          >
            {label}
            {count ? (
              <span className="rounded-full bg-elevated px-1.5 py-0.5 text-[10px] text-dim">
                {count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="space-y-3">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : tab === "isa" ? (
        <IsaView data={data} />
      ) : tab === "esa" ? (
        <EsaView data={data} />
      ) : tab === "grades" ? (
        <GradesView data={data} />
      ) : (
        <PlannerView data={data} />
      )}
    </div>
  );
}

function IsaView({ data }: { data: ResultsPayload | null }) {
  if (!data?.isa.length) {
    return (
      <Card>
        <EmptyState
          icon={<BookOpen className="size-4" />}
          title="No ISA marks yet"
          body="They show up after faculty publish the first assessment."
        />
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {data.isa.map((group) => {
        const total = group.subjects.reduce(
          (sum, subject) => sum + (Number(subject.marks) || 0),
          0,
        );
        const max = group.subjects.reduce(
          (sum, subject) => sum + (subject.max_marks ?? 0),
          0,
        );
        return (
          <Card key={group.assessment}>
            <CardHeader
              title={group.assessment}
              subtitle={`${group.subjects.length} subjects`}
              icon={<Layers className="size-4" />}
              action={
                <Badge tone="lime">
                  {total.toFixed(0)} / {max.toFixed(0)}
                </Badge>
              }
            />
            <div className="divide-y divide-line/60">
              {group.subjects.map((subject) => {
                const marks = Number(subject.marks);
                const localMax = subject.max_marks ?? 0;
                const ratio = localMax ? (marks / localMax) * 100 : 0;
                return (
                  <div key={subject.subject_code} className="px-5 py-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 truncate text-[13px] text-ink">
                        {subject.subject_name}
                      </p>
                      <span className="shrink-0 font-mono text-xs">
                        <span className="text-ink">{subject.marks ?? "—"}</span>
                        <span className="text-dim">/{localMax || "—"}</span>
                      </span>
                    </div>
                    <ProgressBar
                      className="mt-1.5"
                      value={Number.isFinite(ratio) ? ratio : 0}
                      color={
                        ratio >= 70
                          ? "var(--color-lime)"
                          : ratio >= 40
                            ? "var(--color-amber)"
                            : "var(--color-danger)"
                      }
                    />
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function EsaView({ data }: { data: ResultsPayload | null }) {
  if (!data?.esa.length) {
    return (
      <Card>
        <EmptyState
          icon={<GraduationCap className="size-4" />}
          title="No ESA grades yet"
          body="Final grades appear once the semester result is declared."
        />
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader title="End-semester grades" subtitle={`${data.esa.length} results`} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead>
            <tr className="border-b border-line/70 text-left text-[10px] uppercase tracking-wider text-dim">
              <th className="px-5 py-2.5 font-medium">Subject</th>
              <th className="px-3 py-2.5 font-medium">Semester</th>
              <th className="px-5 py-2.5 text-right font-medium">Grade</th>
            </tr>
          </thead>
          <tbody>
            {data.esa.map((row) => (
              <tr key={`${row.subject_code}-${row.semester}`} className="border-b border-line/40 last:border-0">
                <td className="px-5 py-3">
                  <p className="text-[13px] text-ink">{row.subject_name ?? row.subject_code}</p>
                  <p className="text-[11px] text-dim">{row.subject_code}</p>
                </td>
                <td className="px-3 py-3 text-xs text-muted">{row.semester ?? "—"}</td>
                <td className="px-5 py-3 text-right">
                  <span className="inline-flex min-w-9 justify-center rounded-md border border-line bg-elevated px-2 py-1 font-mono text-xs font-semibold text-lime">
                    {row.grade ?? "—"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function GradesView({ data }: { data: ResultsPayload | null }) {
  if (!data?.grades.length) {
    return (
      <Card>
        <EmptyState
          icon={<GraduationCap className="size-4" />}
          title="No semester grades"
          body="Once results are finalised they appear here with SGPA and CGPA."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {data.grades.map((semester) => (
        <Card key={semester.batch_class_id}>
          <CardHeader
            title={`Semester ${semester.semester}`}
            subtitle={`${semester.subjects.length} subjects`}
            action={
              <div className="flex gap-2">
                <Badge tone="muted">SGPA {semester.sgpa ?? "—"}</Badge>
                <Badge tone="lime">CGPA {semester.cgpa ?? "—"}</Badge>
              </div>
            }
          />
          <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {semester.subjects.map((subject) => (
              <div
                key={subject.subject_code}
                className="flex items-center justify-between gap-3 rounded-xl border border-line/60 bg-elevated/40 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-ink">
                    {subject.subject_name}
                  </p>
                  <p className="text-[10px] text-dim">
                    {subject.subject_code} · {subject.credits} credits
                  </p>
                </div>
                <span className="shrink-0 rounded-md border border-lime/25 bg-lime/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-lime">
                  {subject.grade}
                </span>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

const GRADE_POINTS: Record<string, number> = {
  S: 10,
  A: 9,
  B: 8,
  C: 7,
  D: 6,
  E: 5,
  F: 0,
};

const GRADE_CUTOFFS = [
  ["S", 90],
  ["A", 80],
  ["B", 70],
  ["C", 60],
  ["D", 50],
  ["E", 40],
  ["F", 0],
] as const;

function gradeFor(total: number): string {
  for (const [grade, cutoff] of GRADE_CUTOFFS) {
    if (total >= cutoff) return grade;
  }
  return "F";
}

function cutoffFor(grade: string): number {
  return GRADE_CUTOFFS.find(([key]) => key === grade)?.[1] ?? 0;
}

function PlannerView({ data }: { data: ResultsPayload | null }) {
  const [isaWeight, setIsaWeight] = useState(50);
  const [targetGrade, setTargetGrade] = useState("A");
  const [esaBySubject, setEsaBySubject] = useState<Record<string, number>>({});

  const subjects = useMemo(() => {
    const map = new Map<
      string,
      {
        code: string;
        name: string;
        marks: number;
        max: number;
        cutoff: number | null;
      }
    >();
    for (const group of data?.isa ?? []) {
      for (const row of group.subjects) {
        const marks = Number(row.marks);
        const max = row.max_marks ?? 0;
        if (!Number.isFinite(marks) || max <= 0) continue;
        const current = map.get(row.subject_code) ?? {
          code: row.subject_code,
          name: row.subject_name || row.subject_code,
          marks: 0,
          max: 0,
          cutoff: row.cutoff_marks ?? null,
        };
        current.marks += marks;
        current.max += max;
        current.name = row.subject_name || current.name;
        if (row.cutoff_marks != null) current.cutoff = row.cutoff_marks;
        map.set(row.subject_code, current);
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [data]);

  const latestCredits = useMemo(() => {
    const semester = data?.grades?.[0];
    const map = new Map<string, number>();
    for (const row of semester?.subjects ?? []) {
      map.set(row.subject_code, row.credits || 3);
    }
    return map;
  }, [data]);

  const esaWeight = 100 - isaWeight;
  const targetCutoff = cutoffFor(targetGrade);
  const rows = subjects.map((subject) => {
    const isaScaled = subject.max
      ? (subject.marks / subject.max) * isaWeight
      : 0;
    const esa = esaBySubject[subject.code] ?? 60;
    const total = isaScaled + (esa / 100) * esaWeight;
    const neededRaw =
      esaWeight > 0
        ? ((targetCutoff - isaScaled) / esaWeight) * 100
        : targetCutoff <= isaScaled
          ? 0
          : 101;
    const needed = Math.max(0, Math.min(101, neededRaw));
    const credits = latestCredits.get(subject.code) ?? 3;
    return {
      ...subject,
      isaScaled,
      esa,
      total,
      grade: gradeFor(total),
      needed,
      credits,
      secured: neededRaw <= 0,
      impossible: neededRaw > 100,
    };
  });
  const totalCredits = rows.reduce((sum, row) => sum + row.credits, 0);
  const predictedSgpa =
    totalCredits > 0
      ? rows.reduce(
          (sum, row) => sum + (GRADE_POINTS[row.grade] ?? 0) * row.credits,
          0,
        ) / totalCredits
      : 0;

  if (!subjects.length) {
    return (
      <Card>
        <EmptyState
          icon={<Calculator className="size-4" />}
          title="No ISA marks to plan with"
          body="The planner builds from your published ISA marks. It will appear after the first assessment."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-5 py-3">
          <div>
            <p className="text-sm font-semibold text-ink">ISA / ESA planner</p>
            <p className="text-[11px] text-dim">
              Projected total, grade and the ESA mark you need.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-line bg-elevated p-0.5">
              {[50, 40].map((weight) => (
                <button
                  key={weight}
                  type="button"
                  onClick={() => setIsaWeight(weight)}
                  className={`rounded-md px-2 py-1 text-[10px] transition ${
                    isaWeight === weight
                      ? "bg-surface text-ink"
                      : "text-dim hover:text-ink"
                  }`}
                >
                  {weight}/{100 - weight}
                </button>
              ))}
            </div>
            <select
              aria-label="Target grade"
              value={targetGrade}
              onChange={(event) => setTargetGrade(event.target.value)}
              className="rounded-lg border border-line bg-elevated px-2 py-1.5 text-[11px] text-ink outline-none"
            >
              {GRADE_CUTOFFS.filter(([grade]) => grade !== "F").map(
                ([grade, cutoff]) => (
                  <option key={grade} value={grade}>
                    Target {grade} ({cutoff}%)
                  </option>
                ),
              )}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 border-b border-line/60 px-5 py-3 sm:grid-cols-4">
          <PlannerStat label="Subjects" value={`${rows.length}`} />
          <PlannerStat
            label="Predicted SGPA"
            value={predictedSgpa.toFixed(2)}
            tone="lime"
          />
          <PlannerStat
            label={`At ${targetGrade} target`}
            value={`${rows.filter((row) => row.total >= targetCutoff).length}/${rows.length}`}
          />
          <PlannerStat label="ISA weight" value={`${isaWeight}%`} />
        </div>
        <div className="divide-y divide-line/60">
          {rows.map((row) => (
            <div key={row.code} className="px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-ink">
                    {row.name}
                  </p>
                  <p className="text-[10px] text-dim">
                    {row.code} · ISA {row.marks.toFixed(0)}/{row.max.toFixed(0)}{" "}
                    · scaled {row.isaScaled.toFixed(1)}/{isaWeight}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={row.grade === "F" ? "danger" : "lime"}>
                    {row.grade}
                  </Badge>
                  <span className="font-mono text-sm font-semibold text-ink">
                    {row.total.toFixed(1)}
                  </span>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <span className="w-12 shrink-0 text-[10px] text-dim">ESA</span>
                <input
                  type="range"
                  aria-label={`ESA marks for ${row.code}`}
                  min={0}
                  max={100}
                  value={row.esa}
                  onChange={(event) =>
                    setEsaBySubject((prev) => ({
                      ...prev,
                      [row.code]: Number(event.target.value),
                    }))
                  }
                  className="min-w-0 flex-1 accent-[var(--color-lime)]"
                />
                <span className="w-8 shrink-0 text-right font-mono text-[11px] text-ink">
                  {row.esa}
                </span>
              </div>
              <p className="mt-1 text-[10px] text-dim">
                {row.total >= targetCutoff
                  ? `On track for ${targetGrade}.`
                  : row.impossible
                    ? `${targetGrade} is out of reach with this ISA score.`
                    : row.secured
                      ? `Already secured for ${targetGrade}.`
                      : `Need ${row.needed.toFixed(0)}/100 in ESA for ${targetGrade}.`}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">How the planner works</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          ISA is scaled to {isaWeight}% using every published ISA assessment;
          ESA fills the remaining {esaWeight}%. Grade cutoffs: S 90, A 80, B 70,
          C 60, D 50, E 40. SGPA uses the latest semester’s credits where
          available, otherwise 3 credits per subject.
        </p>
      </Card>
    </div>
  );
}

function PlannerStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "lime";
}) {
  return (
    <div className="rounded-lg border border-line/60 bg-elevated/40 px-3 py-2">
      <p className="text-[9px] uppercase tracking-wider text-dim">{label}</p>
      <p
        className={`mt-0.5 font-mono text-sm font-semibold ${
          tone === "lime" ? "text-lime" : "text-ink"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

