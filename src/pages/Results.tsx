import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  GraduationCap,
  Info,
  Layers,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { IsaClassGraph } from "../components/IsaClassGraph";
import { ScholarshipPrediction } from "../components/ScholarshipPrediction";
import { EmptyState, ProgressBar, Skeleton, cx } from "../components/ui";
import { RangeSlider, Select } from "../components/controls";
import {
  COMPONENT_WEIGHTS,
  DEFAULT_ESA_MARK,
  DEFAULT_INTERNALS_MARK,
  GRADE_CUTOFFS,
  GRADE_POINTS,
  cutoffFor,
  defaultIsa2RawEstimate,
  extractPlannerSubjects,
  projectSubject,
} from "../lib/gradePlanner";
import { useAuth } from "../context/Auth";
import type { ResultsPayload } from "../lib/types";
import { useApi } from "../lib/useApi";

type Tab = "isa" | "esa" | "grades" | "planner";

export function ResultsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("isa");
  const { data, loading } = useApi<ResultsPayload>("/results");

  const counts = {
    isa: data?.isa.length ?? 0,
    esa: data?.esa.length ?? 0,
    grades: data?.grades.length ?? 0,
  };

  const metrics = useMemo(() => {
    const latest = data?.grades?.[0] ?? null;
    let isaTotal = 0;
    let isaMax = 0;
    for (const group of data?.isa ?? []) {
      for (const row of group.subjects) {
        const marks = Number(row.marks);
        if (!Number.isFinite(marks) || !row.max_marks) continue;
        isaTotal += marks;
        isaMax += row.max_marks;
      }
    }
    const isaAverage = isaMax > 0 ? (isaTotal / isaMax) * 100 : null;
    const allSubjects = (data?.grades ?? []).flatMap((sem) => sem.subjects);
    const earned = allSubjects.reduce(
      (sum, subject) => sum + (subject.earned_credit ?? 0),
      0,
    );
    const totalCredits = allSubjects.reduce(
      (sum, subject) => sum + (subject.credits ?? 0),
      0,
    );
    return {
      cgpa: latest?.cgpa ?? null,
      sgpa: latest?.sgpa ?? null,
      semester: latest?.semester ?? null,
      isaAverage,
      isaCount: data?.isa.length ?? 0,
      earned,
      totalCredits,
    };
  }, [data]);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink sm:text-[30px] sm:leading-9 sm:tracking-[-0.02em]">
            Results
          </h1>
          <p className="mt-0.5 text-[13px] leading-5 text-muted">
            <span className="sm:hidden">
              ISA marks, grades and your path to the next CGPA.
            </span>
            <span className="hidden sm:inline">
              ISA marks, semester grades and your path to the next CGPA — from
              PESU Academy.
            </span>
          </p>
        </div>
        <Link
          to="/exam"
          className="inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[11px] font-semibold leading-4 text-ink transition hover:bg-elevated"
        >
          <GraduationCap className="size-3.5" aria-hidden="true" /> Exam mode
        </Link>
      </header>

      <section
        aria-label="Results summary"
        className="grid grid-cols-3 overflow-hidden rounded-[14px] border border-line bg-surface sm:grid-cols-4"
      >
        <MetricTile
          label="CGPA"
          value={metrics.cgpa ?? "—"}
          hint="Latest cumulative"
          tone="lime"
        />
        <MetricTile
          label="SGPA"
          value={metrics.sgpa ?? "—"}
          hint={
            metrics.semester != null
              ? `Semester ${metrics.semester}`
              : "Latest semester"
          }
        />
        <MetricTile
          label="ISA average"
          value={metrics.isaAverage != null ? `${Math.round(metrics.isaAverage)}%` : "—"}
          hint={`Across ${metrics.isaCount} ISA${metrics.isaCount === 1 ? "" : "s"}`}
        />
        <div className="hidden sm:block">
          <MetricTile
            label="Credits"
            value={
              metrics.totalCredits > 0
                ? `${metrics.earned} / ${metrics.totalCredits}`
                : "—"
            }
            hint="Earned so far"
          />
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Results sections"
          className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[10px] border border-line bg-surface p-1"
        >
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
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cx(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] px-2 text-[10px] font-semibold leading-4 transition sm:px-2.5 sm:text-[11px]",
                tab === key
                  ? "bg-elevated text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
                  : "text-muted hover:text-ink",
              )}
            >
              {key === "planner" ? (
                <>
                  <span className="sm:hidden">Planner</span>
                  <span className="hidden sm:inline">Grade planner</span>
                </>
              ) : (
                label
              )}
              {count ? (
                <span
                  className={cx(
                    "hidden rounded-full px-1.5 py-0.5 text-[9px] font-medium leading-3 sm:inline",
                    tab === key
                      ? "bg-lime/10 text-lime"
                      : "bg-elevated text-dim",
                  )}
                >
                  {count}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        {metrics.semester != null ? (
          <p className="hidden text-[10px] leading-[14px] text-dim sm:block">
            Latest semester · Semester {metrics.semester}
          </p>
        ) : null}
      </div>

      {loading && !data ? (
        <div className="space-y-3">
          <Skeleton className="h-40 w-full rounded-[14px]" />
          <Skeleton className="h-40 w-full rounded-[14px]" />
        </div>
      ) : tab === "isa" ? (
        <IsaView data={data} onPlan={() => setTab("planner")} />
      ) : tab === "esa" ? (
        <EsaView data={data} />
      ) : tab === "grades" ? (
        <GradesView data={data} />
      ) : (
        <PlannerView
          data={data}
          program={user?.program}
          branch={user?.branch}
        />
      )}
    </div>
  );
}

function MetricTile({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "lime";
}) {
  return (
    <div className="min-w-0 px-3 py-3 sm:px-5 sm:py-4">
      <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim sm:text-[10px]">
        {label}
      </p>
      <p
        className={cx(
          "mt-1 truncate font-mono text-[19px] font-semibold leading-6 sm:text-[22px] sm:leading-7",
          tone === "lime" ? "text-lime" : "text-ink",
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 truncate text-[9px] leading-3 text-dim sm:text-[10px] sm:leading-[14px]">
        {hint}
      </p>
    </div>
  );
}

function IsaView({
  data,
  onPlan,
}: {
  data: ResultsPayload | null;
  onPlan: () => void;
}) {
  if (!data?.isa.length) {
    return (
      <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
        <EmptyState
          icon={<BookOpen className="size-4" />}
          title="No ISA marks yet"
          body="They show up after faculty publish the first assessment."
        />
      </div>
    );
  }

  const groups = [...data.isa].reverse();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {groups.map((group) => {
          const total = group.subjects.reduce(
            (sum, subject) => sum + (Number(subject.marks) || 0),
            0,
          );
          const max = group.subjects.reduce(
            (sum, subject) => sum + (subject.max_marks ?? 0),
            0,
          );
          return (
            <section
              key={group.assessment}
              className="overflow-hidden rounded-[14px] border border-line bg-surface"
            >
              <div className="flex items-center gap-2.5 px-4 py-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-lime/10 text-lime">
                  <Layers className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] font-semibold leading-5 text-ink">
                    {group.assessment}
                  </h2>
                  <p className="text-[10px] leading-[14px] text-dim">
                    {group.subjects.length} subject
                    {group.subjects.length === 1 ? "" : "s"}
                  </p>
                </div>
                <span className="rounded-full bg-lime/10 px-2 py-0.5 font-mono text-[11px] font-semibold leading-4 text-lime">
                  {total.toFixed(0)} / {max.toFixed(0)}
                </span>
              </div>
              <div className="divide-y divide-line/60 border-t border-line">
                {group.subjects.map((subject) => (
                  <IsaSubjectRow
                    key={subject.subject_code}
                    subject={subject}
                    assessment={group.assessment}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onPlan}
        className="flex w-full items-center gap-3 rounded-[14px] border border-line bg-surface px-4 py-3 text-left transition hover:bg-elevated/50"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky/10 text-sky">
          <Info className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold leading-5 text-ink">
            <span className="hidden sm:inline">Planning your target grade?</span>
            <span className="sm:hidden">Plan your target grade</span>
          </span>
          <span className="mt-0.5 block text-[10px] leading-[14px] text-dim">
            <span className="hidden sm:inline">
              Estimate the ESA score you need for an A or S before results day.
            </span>
            <span className="sm:hidden">
              Estimate the ESA score you need for an A.
            </span>
          </span>
        </span>
        <span className="hidden shrink-0 items-center gap-1 rounded-[10px] border border-line bg-elevated px-3 py-1.5 text-[11px] font-semibold text-ink sm:inline-flex">
          Open grade planner <ArrowRight className="size-3" aria-hidden="true" />
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-dim sm:hidden"
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

function IsaSubjectRow({
  subject,
  assessment,
}: {
  subject: ResultsPayload["isa"][number]["subjects"][number];
  assessment: string;
}) {
  const [open, setOpen] = useState(false);
  const marks = Number(subject.marks);
  const localMax = subject.max_marks ?? 0;
  const ratio =
    localMax && Number.isFinite(marks) ? (marks / localMax) * 100 : 0;
  const barColor =
    ratio >= 70
      ? "var(--color-lime)"
      : ratio >= 40
        ? "var(--color-amber)"
        : "var(--color-danger)";
  return (
    <div className="px-4 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-[12px] font-medium leading-4 text-ink">
          {subject.subject_name}
        </p>
        <span className="shrink-0 font-mono text-[11px] leading-4">
          <span style={{ color: barColor }}>
            {subject.marks ?? "—"}/{localMax || "—"}
          </span>
          <span className="text-dim"> · {Math.round(ratio)}%</span>
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <ProgressBar
          label={`${subject.subject_name} ISA score`}
          className="h-1.5 flex-1"
          value={Number.isFinite(ratio) ? ratio : 0}
          color={barColor}
        />
        {subject.graph_available ? (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-line bg-elevated px-2 py-1 text-[10px] font-semibold leading-4 text-muted transition hover:bg-hover hover:text-ink"
          >
            <BarChart3 className="size-3.5 text-sky" aria-hidden="true" />
            Class graph
            {open ? (
              <ChevronUp className="size-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
      {open ? (
        <IsaClassGraph
          subjectCode={subject.subject_code}
          assessment={assessment}
          subjectName={subject.subject_name}
        />
      ) : null}
    </div>
  );
}

function EsaView({ data }: { data: ResultsPayload | null }) {
  if (!data?.esa.length) {
    return (
      <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
        <EmptyState
          icon={<GraduationCap className="size-4" />}
          title="No ESA grades yet"
          body="Final grades appear once the semester result is declared."
        />
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
      <div className="border-b border-line px-4 py-3">
        <h2 className="text-[15px] font-semibold leading-5 text-ink">
          End-semester grades
        </h2>
        <p className="text-[10px] leading-[14px] text-dim">
          {data.esa.length} result{data.esa.length === 1 ? "" : "s"}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[10px] uppercase tracking-wider text-dim">
              <th className="px-4 py-2.5 font-medium">Subject</th>
              <th className="px-3 py-2.5 font-medium">Semester</th>
              <th className="px-4 py-2.5 text-right font-medium">Grade</th>
            </tr>
          </thead>
          <tbody>
            {data.esa.map((row) => (
              <tr
                key={`${row.subject_code}-${row.semester}`}
                className="border-b border-line/50 last:border-0"
              >
                <td className="px-4 py-3">
                  <p className="text-[13px] text-ink">
                    {row.subject_name ?? row.subject_code}
                  </p>
                  <p className="text-[11px] text-dim">{row.subject_code}</p>
                </td>
                <td className="px-3 py-3 text-xs text-muted">
                  {row.semester ?? "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="inline-flex min-w-9 justify-center rounded-md border border-line bg-elevated px-2 py-1 font-mono text-xs font-semibold text-lime">
                    {row.grade ?? "—"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function GradesView({ data }: { data: ResultsPayload | null }) {
  if (!data?.grades.length) {
    return (
      <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
        <EmptyState
          icon={<GraduationCap className="size-4" />}
          title="No semester grades"
          body="Once results are finalised they appear here with SGPA and CGPA."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {data.grades.map((semester) => (
        <section
          key={semester.batch_class_id}
          className="overflow-hidden rounded-[14px] border border-line bg-surface"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div>
              <h2 className="text-[15px] font-semibold leading-5 text-ink">
                Semester {semester.semester}
              </h2>
              <p className="text-[10px] leading-[14px] text-dim">
                {semester.subjects.length} subjects
              </p>
            </div>
            <div className="flex gap-2">
              <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] font-medium leading-[14px] text-muted">
                SGPA {semester.sgpa ?? "—"}
              </span>
              <span className="rounded-full bg-lime/10 px-2 py-0.5 text-[10px] font-medium leading-[14px] text-lime">
                CGPA {semester.cgpa ?? "—"}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 lg:grid-cols-3">
            {semester.subjects.map((subject) => (
              <div
                key={subject.subject_code}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-line/60 bg-elevated/40 px-3 py-2.5"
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
        </section>
      ))}
    </div>
  );
}

function PlannerView({
  data,
  program,
  branch,
}: {
  data: ResultsPayload | null;
  program?: string | null;
  branch?: string | null;
}) {
  const [targetGrade, setTargetGrade] = useState("A");
  const [esaBySubject, setEsaBySubject] = useState<Record<string, number>>({});
  const [internalsBySubject, setInternalsBySubject] = useState<
    Record<string, number>
  >({});
  const [isa2EstimateBySubject, setIsa2EstimateBySubject] = useState<
    Record<string, number>
  >({});

  const subjects = useMemo(
    () => extractPlannerSubjects(data?.isa ?? []),
    [data],
  );

  const latestCredits = useMemo(() => {
    const semester = data?.grades?.[0];
    const map = new Map<string, number>();
    for (const row of semester?.subjects ?? []) {
      map.set(row.subject_code, row.credits || 3);
    }
    return map;
  }, [data]);

  const targetCutoff = cutoffFor(targetGrade);
  const rows = subjects.map((subject) => {
    const esaMark = esaBySubject[subject.code] ?? DEFAULT_ESA_MARK;
    const internals =
      internalsBySubject[subject.code] ?? DEFAULT_INTERNALS_MARK;
    const isa2RawEstimate =
      isa2EstimateBySubject[subject.code] ?? defaultIsa2RawEstimate(subject);
    const projection = projectSubject(subject, {
      esaMark,
      internals,
      targetCutoff,
      isa2RawEstimate,
    });
    return {
      ...subject,
      ...projection,
      isa2RawEstimate,
      credits: latestCredits.get(subject.code) ?? 3,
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
  const onTrack = rows.filter((row) => row.total >= targetCutoff).length;

  if (!subjects.length) {
    return (
      <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
        <EmptyState
          icon={<Calculator className="size-4" />}
          title="No ISA marks to plan with"
          body="The planner builds from your published ISA marks. It will appear after the first assessment."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ScholarshipPrediction
        program={program}
        branch={branch}
        sgpa={predictedSgpa}
      />
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_268px]">
      <div className="space-y-4">
        <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <h2 className="text-[15px] font-semibold leading-5 text-ink">
                ISA / ESA / Internals planner
              </h2>
              <p className="mt-0.5 text-[10px] leading-[14px] text-dim">
                Projected total out of 100, grade and the ESA mark you need.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-tooltip="ISA 1 20 + ISA 2 20 + ESA 50 + Internals 10"
                className="rounded-[8px] border border-line bg-elevated px-2 py-1 font-mono text-[9px] leading-3 text-dim"
              >
                20+20+50+10
              </span>
              <Select
                ariaLabel="Target grade"
                hideLabel
                dense
                value={targetGrade}
                onChange={(event) => setTargetGrade(event.target.value)}
                sheetTitle="Target grade"
                sheetSubtitle="Projected grade and ESA planner target"
                className="w-[150px]"
              >
                {GRADE_CUTOFFS.filter(([grade]) => grade !== "F").map(
                  ([grade, cutoff]) => (
                    <option key={grade} value={grade}>
                      Target {grade} · {cutoff}%
                    </option>
                  ),
                )}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 divide-x divide-line border-y border-line sm:grid-cols-4">
            <PlannerStat
              label="Predicted SGPA"
              value={predictedSgpa.toFixed(2)}
              tone="lime"
            />
            <PlannerStat
              label={`On track for ${targetGrade}`}
              value={`${onTrack} / ${rows.length}`}
            />
            <PlannerStat
              label="Target grade"
              value={`${targetGrade} · ${targetCutoff}%`}
            />
            <PlannerStat label="Marks split" value="20+20+50+10" />
          </div>

          <div className="divide-y divide-line/60">
            {rows.map((row) => {
              const onTrackRow = row.total >= targetCutoff;
              return (
                <div
                  key={row.code}
                  className="grid grid-cols-1 items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1.35fr)_160px]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold leading-4 text-ink">
                      {row.name}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] leading-[14px] text-dim">
                      {row.code} · ISA 1{" "}
                      {row.isa1 ? `${row.isa1.scaled.toFixed(1)}/20` : "pending"}{" "}
                      · ISA 2{" "}
                      {row.isa2
                        ? `${row.isa2.scaled.toFixed(1)}/20`
                        : `est ${row.isa2Scaled.toFixed(1)}/20`}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[10px] leading-[14px] text-dim">
                        <span>ESA mark</span>
                        <span className="font-mono font-medium text-ink">
                          {row.esaMark} / 100 → {row.esaScaled.toFixed(1)}/
                          {COMPONENT_WEIGHTS.esa}
                        </span>
                      </div>
                      <RangeSlider
                        ariaLabel={`ESA marks for ${row.code}`}
                        hideHeader
                        min={0}
                        max={100}
                        value={row.esaMark}
                        onChange={(value) =>
                          setEsaBySubject((prev) => ({
                            ...prev,
                            [row.code]: value,
                          }))
                        }
                        tone="lime"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[10px] leading-[14px] text-dim">
                        <span>Internals (adjust to your estimate)</span>
                        <span className="font-mono font-medium text-ink">
                          {row.internals} / {COMPONENT_WEIGHTS.internals}
                        </span>
                      </div>
                      <RangeSlider
                        ariaLabel={`Internals marks for ${row.code}`}
                        hideHeader
                        min={0}
                        max={COMPONENT_WEIGHTS.internals}
                        value={row.internals}
                        onChange={(value) =>
                          setInternalsBySubject((prev) => ({
                            ...prev,
                            [row.code]: value,
                          }))
                        }
                        tone="sky"
                        className="mt-1"
                      />
                    </div>
                    {!row.isa2 ? (
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[10px] leading-[14px] text-dim">
                          <span>ISA 2 estimate (not published yet)</span>
                          <span className="font-mono font-medium text-ink">
                            {Number.isInteger(row.isa2RawEstimate)
                              ? row.isa2RawEstimate
                              : row.isa2RawEstimate.toFixed(1)}
                            /40 → {row.isa2Scaled.toFixed(1)}/20
                          </span>
                        </div>
                        <RangeSlider
                          ariaLabel={`ISA 2 estimate for ${row.code}`}
                          hideHeader
                          min={0}
                          max={40}
                          step={0.5}
                          value={row.isa2RawEstimate}
                          onChange={(value) =>
                            setIsa2EstimateBySubject((prev) => ({
                              ...prev,
                              [row.code]: value,
                            }))
                          }
                          tone="amber"
                          className="mt-1"
                        />
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="font-mono text-[14px] font-semibold leading-5 text-ink">
                        {row.total.toFixed(1)}
                        <span className="text-[10px] font-normal text-dim">
                          {" "}
                          / 100
                        </span>
                      </p>
                      <p
                        className={cx(
                          "text-[10px] leading-[14px]",
                          onTrackRow ? "text-lime" : "text-amber",
                        )}
                      >
                        {onTrackRow
                          ? `On track for ${targetGrade}`
                          : row.impossible
                            ? row.isa2Estimated
                              ? `${targetGrade} out of reach at this ISA 2 est.`
                              : `${targetGrade} out of reach`
                            : row.secured
                              ? `Secured for ${targetGrade}`
                              : `Need ${row.needed}/100 in ESA for ${targetGrade}`}
                      </p>
                    </div>
                    <span
                      className={cx(
                        "flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold",
                        row.grade === "S" || row.grade === "A"
                          ? "bg-lime/10 text-lime"
                          : row.grade === "F"
                            ? "bg-danger/10 text-danger"
                            : "bg-sky/10 text-sky",
                      )}
                    >
                      {row.grade}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <p className="text-[10px] leading-4 text-dim">
          Planner estimates update as you move the ESA and internals sliders.
        </p>
      </div>

      <div className="space-y-3">
        <section className="rounded-[14px] border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-sky/10 text-sky">
              <Info className="size-4" aria-hidden="true" />
            </span>
            <h2 className="text-[13px] font-semibold leading-5 text-ink">
              How the planner works
            </h2>
          </div>
          <p className="mt-2 text-[10px] leading-[16px] text-muted">
            ISA 1 (40) and ISA 2 (40) each scale to {COMPONENT_WEIGHTS.isa1}{" "}
            marks, so the two ISAs are worth {COMPONENT_WEIGHTS.isa1 + COMPONENT_WEIGHTS.isa2}.
            ESA (100) scales to {COMPONENT_WEIGHTS.esa}. Internals are worth{" "}
            {COMPONENT_WEIGHTS.internals} marks and are not returned by the
            portal&apos;s Results tab, so set your own estimate with the 0–10
            slider. Total = {COMPONENT_WEIGHTS.isa1} + {COMPONENT_WEIGHTS.isa2}{" "}
            + {COMPONENT_WEIGHTS.esa} + {COMPONENT_WEIGHTS.internals} = 100.
            Until ISA 2 is published, its estimate slider starts at your ISA 1
            percentage so it counts toward the projection; the real ISA 2 mark
            replaces it automatically once published. SGPA uses each
            subject&apos;s credit value where available, otherwise 3 credits.
          </p>
        </section>

        <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
          <div className="px-4 py-3">
            <h2 className="text-[13px] font-semibold leading-5 text-ink">
              Grade cutoffs
            </h2>
            <p className="text-[10px] leading-[14px] text-dim">
              Total marks needed for each grade.
            </p>
          </div>
          <div className="divide-y divide-line/60 border-t border-line">
            {GRADE_CUTOFFS.filter(([grade]) => grade !== "F").map(
              ([grade, cutoff]) => (
                <div
                  key={grade}
                  className={cx(
                    "flex items-center justify-between gap-2 px-4 py-2 text-[11px] leading-4",
                    grade === targetGrade && "bg-lime/10",
                  )}
                >
                  <span
                    className={cx(
                      "font-medium",
                      grade === targetGrade ? "text-lime" : "text-muted",
                    )}
                  >
                    Grade {grade}
                    {grade === targetGrade ? (
                      <span className="ml-2 rounded-full bg-lime/15 px-1.5 py-0.5 text-[9px] text-lime">
                        Target
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cx(
                      "font-mono font-semibold",
                      grade === targetGrade ? "text-lime" : "text-ink",
                    )}
                  >
                    {cutoff}%+
                  </span>
                </div>
              ),
            )}
          </div>
        </section>
      </div>
      </div>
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
    <div className="min-w-0 px-4 py-3">
      <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
        {label}
      </p>
      <p
        className={cx(
          "mt-1 truncate font-mono text-[17px] font-semibold leading-6",
          tone === "lime" ? "text-lime" : "text-ink",
        )}
      >
        {value}
      </p>
    </div>
  );
}
