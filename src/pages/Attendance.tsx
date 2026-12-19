import {
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Info,
  Loader2,
  Share2,
  Target,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Sparkline, StatRing } from "../components/charts";
import { SubjectDrawer } from "../components/subject";
import { Button, EmptyState, Modal, ModalButton, Skeleton, cx } from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { RISK_COLOR, RISK_LABEL } from "../lib/format";
import { shareSummaryCard } from "../lib/shareCard";
import type { Overall, Semester, Subject, TrendPoint } from "../lib/types";
import { useApi } from "../lib/useApi";

interface AttendancePayload {
  overall: Overall;
  subjects: Subject[];
  trend: TrendPoint[];
  semesters: Semester[];
  selected_batch_class_id: number | null;
}

const HEADER_BTN =
  "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-elevated px-2.5 py-1 text-xs font-semibold leading-4 text-ink transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50";

const STATUS_PILL: Record<Subject["status"], string> = {
  safe: "bg-lime/[0.12] text-success",
  watch: "bg-sky/10 text-sky",
  at_risk: "bg-amber/10 text-amber",
  critical: "bg-danger/10 text-danger",
};

const STATUS_DOT: Record<Subject["status"], string> = {
  safe: "bg-lime",
  watch: "bg-sky",
  at_risk: "bg-amber",
  critical: "bg-danger",
};

function StatusPill({
  status,
  label,
}: {
  status: Subject["status"];
  label: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold leading-4 sm:text-[11px]",
        STATUS_PILL[status],
      )}
    >
      <span
        aria-hidden="true"
        className={cx("size-[5px] shrink-0 rounded-full", STATUS_DOT[status])}
      />
      {label}
    </span>
  );
}

function HeroMetric({
  label,
  value,
  sub,
  valueClassName,
}: {
  label: string;
  value: string;
  sub: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-[3px] xl:flex-1">
      <p className="text-xs font-semibold uppercase leading-4 tracking-[0.08em] text-dim sm:text-[10px] sm:leading-3">
        {label}
      </p>
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <p
          className={cx(
            "text-xl font-semibold leading-6 tracking-[-0.005em]",
            valueClassName ?? "text-ink",
          )}
        >
          {value}
        </p>
        <p className="text-xs font-normal leading-4 text-dim sm:text-[11px]">
          {sub}
        </p>
      </div>
    </div>
  );
}

export function AttendancePage() {
  const toast = useToast();
  const [selected, setSelected] = useState<Subject | null>(null);
  const [switching, setSwitching] = useState<number | null>(null);
  const [sharing, setSharing] = useState(false);
  const [overallMiss, setOverallMiss] = useState(0);
  const [howOpen, setHowOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  const { data, loading, error, refetch } = useApi<AttendancePayload>("/attendance", {
    pollMs: 60_000,
  });

  // Deep link: /attendance?subject=DBMS opens that subject's drawer.
  useEffect(() => {
    if (!data) return;
    const code = params.get("subject");
    if (!code) return;
    const subject = data.subjects.find(
      (item) => item.subject_code.toLowerCase() === code.toLowerCase(),
    );
    if (subject) setSelected(subject);
    const next = new URLSearchParams(params);
    next.delete("subject");
    setParams(next, { replace: true });
  }, [data, params, setParams]);

  async function shareAttendance() {
    if (!data) return;
    setSharing(true);
    try {
      const semester = data.semesters.find((item) => item.selected);
      const result = await shareSummaryCard({
        title: "Attendance snapshot",
        subtitle: `${semester?.class_name ?? "Semester"} · target ${data.overall.target_pct}% · updated ${new Date().toLocaleDateString("en-IN")}`,
        metrics: [
          {
            label: "Overall attendance",
            value: `${data.overall.percentage.toFixed(1)}%`,
            detail: `${Math.round(data.overall.attended)} of ${data.overall.total} classes`,
          },
          {
            label: "Bunk budget",
            value:
              data.overall.can_bunk != null ? `+${data.overall.can_bunk}` : "—",
            detail: "classes you can still miss",
          },
          {
            label: "Must attend",
            value: `${data.overall.must_attend}`,
            detail: "to reach your target",
          },
          {
            label: "Subjects below target",
            value: `${data.overall.at_risk_subjects}`,
            detail: `of ${data.overall.subjects} subjects`,
          },
        ],
        note: `Room for ${data.overall.can_bunk ?? 0} more absences while staying above ${data.overall.target_pct}%.`,
        filename: "pesu-pulse-attendance.png",
      });
      if (result === "shared") {
        toast.push("Attendance summary shared", "success");
      } else if (result === "downloaded") {
        toast.push("Summary image saved", "success");
      }
    } catch (err) {
      toast.push(
        err instanceof Error ? err.message : "Could not create the summary",
        "error",
      );
    } finally {
      setSharing(false);
    }
  }

  async function switchSemester(batchClassId: number) {
    setSwitching(batchClassId);
    try {
      await api.patch("/settings", { selected_batch_class_id: batchClassId });
      await refetch(true);
      toast.push("Semester switched. Syncing in the background.", "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not switch", "error");
    } finally {
      setSwitching(null);
    }
  }

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-6">
        <div className="space-y-2">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-[197px] w-full" />
        <Skeleton className="h-[347px] w-full" />
        <Skeleton className="h-[146px] w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <section className="rounded-[14px] border border-line bg-surface">
        <EmptyState
          title="Could not load attendance"
          body={error}
          action={<Button onClick={() => void refetch()}>Retry</Button>}
        />
      </section>
    );
  }

  if (!data) return null;

  const overall = data.overall;
  const tone = RISK_COLOR[overall.status];
  const statusLabel = RISK_LABEL[overall.status];
  const delta = overall.percentage - overall.target_pct;
  const targetLine =
    Math.abs(delta) < 0.05
      ? `Right on your ${overall.target_pct}% target`
      : `${Math.abs(delta).toFixed(1)} pts ${delta > 0 ? "above" : "below"} ${overall.target_pct}% target`;

  // Keep this above the JSX but below the data guard; it deliberately is not
  // a hook (the page returns early while loading, so a hook here would change
  // the hook order between renders and crash React).
  const scheduledTotal = data.subjects.reduce(
    (sum, subject) => sum + (subject.remaining_classes ?? 0),
    0,
  );
  const remainingTotal = Math.max(1, Math.min(30, scheduledTotal || 10));
  const miss = Math.min(overallMiss, remainingTotal);
  const projected =
    overall.total > 0 ? (overall.attended / (overall.total + miss)) * 100 : 0;
  const aboveTarget = projected >= overall.target_pct;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] font-semibold leading-9 tracking-[-0.02em] text-ink">
            Attendance
          </h1>
          <p className="mt-1 text-[13px] leading-5 text-muted">
            Live from PESU Academy · every subject, with your bunk budget and
            what-if simulator.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 sm:gap-3">
          <button
            type="button"
            onClick={() => void shareAttendance()}
            disabled={sharing}
            aria-busy={sharing || undefined}
            className={HEADER_BTN}
          >
            {sharing ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Share2 className="size-3.5" aria-hidden="true" />
            )}
            Share summary
            {sharing ? <span className="sr-only">Working…</span> : null}
          </button>
          <a
            href="https://www.pesuacademy.com/Academy/s/studentProfilePESU"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-[5px] rounded-md text-xs font-medium leading-4 text-lime transition hover:underline"
          >
            Open portal
            <ExternalLink className="size-3" aria-hidden="true" />
            <span className="sr-only"> (opens in new tab)</span>
          </a>
          <Link
            to="/settings"
            title="Change target in Settings"
            className={cx(HEADER_BTN, "gap-1.5")}
          >
            <Target className="size-3.5" aria-hidden="true" />
            Target {overall.target_pct}%
            <ChevronDown className="size-3 text-dim" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {data.semesters.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-dim sm:text-[11px]">
            Semester
          </span>
          {data.semesters.map((semester) => (
            <button
              key={semester.batch_class_id}
              type="button"
              onClick={() => void switchSemester(semester.batch_class_id)}
              disabled={switching !== null}
              aria-pressed={semester.selected}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition",
                semester.selected
                  ? "border-lime/40 bg-lime/10 text-success"
                  : "border-line bg-surface text-muted hover:text-ink",
              )}
            >
              {switching === semester.batch_class_id ? (
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
              ) : null}
              {semester.class_name || `Semester ${semester.order}`}
            </button>
          ))}
        </div>
      ) : null}

      <section
        aria-labelledby="attendance-overview-heading"
        className="overflow-hidden rounded-[14px] border border-line bg-surface"
      >
        <h2 id="attendance-overview-heading" className="sr-only">
          Attendance overview
        </h2>
        <div className="flex flex-col gap-4 px-4 pb-3.5 pt-4 sm:px-5 xl:flex-row xl:items-center xl:gap-6 xl:px-6 xl:pb-3.5 xl:pt-[18px]">
          <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-3.5 sm:flex-nowrap">
            <StatRing
              value={overall.percentage}
              color={tone}
              size={104}
              stroke={8}
              label="Overall attendance"
            >
              <span className="text-2xl font-bold leading-[30px] tracking-[-0.01em] text-lime">
                {overall.percentage.toFixed(1)}%
              </span>
              <span className="mt-0.5 text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                Overall
              </span>
            </StatRing>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-[13px] font-medium leading-5 text-ink">
                {Math.round(overall.attended)} of {Math.round(overall.total)}{" "}
                classes
              </p>
              <div className="flex">
                <StatusPill status={overall.status} label={statusLabel} />
              </div>
              <p className="text-xs font-normal leading-4 text-dim sm:text-[11px]">
                {targetLine}
              </p>
            </div>
          </div>

          <span
            aria-hidden="true"
            className="hidden h-16 w-px shrink-0 bg-line xl:block"
          />

          <div className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4 xl:flex xl:min-w-0 xl:flex-1 xl:items-center xl:gap-5">
            <HeroMetric
              label="Attended"
              value={`${Math.round(overall.attended)}`}
              sub={`of ${Math.round(overall.total)}`}
            />
            <HeroMetric
              label="Can bunk"
              value={
                overall.can_bunk != null ? `+${overall.can_bunk}` : "—"
              }
              sub="classes overall"
              valueClassName="text-lime"
            />
            <HeroMetric
              label="Must attend"
              value={`${overall.must_attend}`}
              sub="to reach target"
              valueClassName={overall.must_attend > 0 ? "text-amber" : "text-ink"}
            />
            <HeroMetric
              label="Below target"
              value={`${overall.at_risk_subjects}`}
              sub={`of ${overall.subjects} subjects`}
              valueClassName={
                overall.at_risk_subjects > 0 ? "text-danger" : "text-ink"
              }
            />
          </div>
        </div>

        <div className="h-px w-full bg-line" aria-hidden="true" />

        <div className="flex flex-col gap-3 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:gap-4 lg:px-6 lg:pb-3 lg:pt-2.5">
          <div className="w-auto shrink-0 lg:w-[170px]">
            <p className="text-xs font-semibold uppercase leading-4 tracking-[0.08em] text-dim sm:text-[10px] sm:leading-3">
              Attendance over time
            </p>
            <p className="mt-0.5 text-xs font-normal leading-4 text-dim sm:text-[11px]">
              Captured on each sync
            </p>
          </div>
          <div className="h-9 min-w-0 flex-1">
            <Sparkline
              values={data.trend.map((point) => point.percentage)}
              color={tone}
              height={36}
            />
          </div>
          <div className="shrink-0 self-start lg:self-center">
            <StatusPill status={overall.status} label={statusLabel} />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="attendance-subjects-heading"
        className="overflow-hidden rounded-[14px] border border-line bg-surface"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-[18px] pb-2.5 pt-3.5">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2
              id="attendance-subjects-heading"
              className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink"
            >
              Subjects
            </h2>
            <p className="text-xs font-normal leading-4 text-dim sm:text-[11px] sm:leading-[15px]">
              Sorted by risk · select a subject to open its simulator
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHowOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md text-xs font-medium leading-4 text-muted transition hover:text-ink"
          >
            <Info className="size-3" aria-hidden="true" />
            How it&apos;s calculated
          </button>
        </div>

        {data.subjects.length === 0 ? (
          <EmptyState
            title="No attendance data"
            body="Link your PESU account or run a refresh to pull subjects."
            action={
              <Button variant="secondary" onClick={() => void refetch()}>
                Refresh
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col">
            {data.subjects.map((subject, index) => {
              const hasBuffer =
                subject.can_bunk != null && subject.can_bunk > 0;
              const bunkLabel = hasBuffer
                ? `+${subject.can_bunk} bunk`
                : subject.must_attend > 0
                  ? `attend ${subject.must_attend}`
                  : "no buffer";
              const bunkClass = hasBuffer
                ? "text-success"
                : subject.must_attend > 0
                  ? "text-amber"
                  : "text-danger";
              const pctWidth = Math.max(
                0,
                Math.min(100, subject.percentage),
              );
              return (
                <div key={subject.subject_code}>
                  {index > 0 ? (
                    <div className="h-px w-full bg-line" aria-hidden="true" />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setSelected(subject)}
                    className="flex w-full flex-col gap-2.5 px-[18px] py-3 text-left transition hover:bg-elevated/50 sm:min-h-14 sm:flex-row sm:items-center sm:gap-4 sm:py-2 lg:py-0"
                  >
                    <span className="min-w-0 sm:flex-1">
                      <span className="block text-[13px] font-semibold leading-5 text-ink">
                        {subject.subject_name}
                      </span>
                      <span className="mt-0.5 block text-xs font-normal leading-4 text-dim sm:text-[11px]">
                        {subject.subject_code} ·{" "}
                        {Math.round(subject.attended)} / {subject.total}{" "}
                        classes
                      </span>
                    </span>
                    <span className="flex items-center gap-3 sm:contents">
                      <span className="flex min-w-0 flex-1 items-center gap-3 sm:w-[220px] sm:flex-none">
                        <span
                          aria-hidden="true"
                          className="h-[6px] min-w-0 flex-1 overflow-hidden rounded-full bg-stat-track sm:w-[156px] sm:flex-none"
                        >
                          <span
                            className="block h-full rounded-[3px]"
                            style={{
                              width: `${pctWidth}%`,
                              backgroundColor: RISK_COLOR[subject.status],
                            }}
                          />
                        </span>
                        <span className="w-[48px] shrink-0 text-right text-xs font-semibold leading-4 text-ink">
                          {subject.percentage.toFixed(1)}%
                        </span>
                      </span>
                      <span
                        className={cx(
                          "flex w-auto shrink-0 items-center justify-end text-xs font-semibold leading-4 sm:w-[84px]",
                          bunkClass,
                        )}
                      >
                        {bunkLabel}
                      </span>
                      <ChevronRight
                        className="hidden size-4 shrink-0 text-dim sm:block"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section
        aria-labelledby="attendance-what-if-heading"
        className="overflow-hidden rounded-[14px] border border-line bg-surface"
      >
        <div className="flex flex-col gap-0.5 px-[18px] pb-2.5 pt-3.5">
          <h2
            id="attendance-what-if-heading"
            className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink"
          >
            What-if simulator
          </h2>
          <p className="text-xs font-normal leading-4 text-dim sm:text-[11px] sm:leading-[15px]">
            Miss classes across the semester
          </p>
        </div>
        <div className="flex flex-col gap-4 px-[18px] pb-4 xl:flex-row xl:items-center xl:gap-6">
          <div className="flex w-full max-w-[440px] min-w-0 flex-col gap-2 xl:w-[440px] xl:shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div className="flex items-center gap-1.5">
                <span className="text-2xl font-bold leading-[30px] tracking-[-0.01em] text-lime">
                  {miss}
                </span>
                <span className="text-xs font-medium leading-4 text-muted">
                  class{miss === 1 ? "" : "es"} missed
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-normal leading-4 text-dim sm:text-[11px]">
                  Try
                </span>
                {[1, 2, 3, 5]
                  .filter((count) => count <= remainingTotal)
                  .map((count) => (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={miss === count}
                      onClick={() => setOverallMiss(count)}
                      className={cx(
                        "inline-flex h-6 min-w-[30px] items-center justify-center rounded-md border px-2 text-xs font-medium leading-4 transition",
                        miss === count
                          ? "border-lime/40 bg-lime/10 text-success"
                          : "border-line bg-elevated text-muted hover:text-ink",
                      )}
                    >
                      {count}
                    </button>
                  ))}
              </div>
            </div>
            <input
              type="range"
              aria-label="Overall classes to miss"
              aria-valuetext={`${miss} class${miss === 1 ? "" : "es"} missed`}
              min={0}
              max={remainingTotal}
              value={miss}
              onChange={(event) => setOverallMiss(Number(event.target.value))}
              className="attendance-range h-3.5 w-full cursor-pointer"
            />
          </div>

          <span
            aria-hidden="true"
            className="hidden h-[52px] w-px shrink-0 bg-line xl:block"
          />

          <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <p className="text-xs font-semibold uppercase leading-4 tracking-[0.08em] text-dim sm:text-[10px] sm:leading-3">
              Projected overall
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <p
                className={cx(
                  "text-2xl font-bold leading-[30px] tracking-[-0.01em]",
                  aboveTarget ? "text-lime" : "text-danger",
                )}
              >
                {projected.toFixed(1)}%
              </p>
              <p className="text-[13px] font-medium leading-5 text-muted">
                {aboveTarget ? "still above" : "below"} your{" "}
                {overall.target_pct}% target
              </p>
            </div>
            <p className="text-xs font-normal leading-4 text-dim sm:text-[11px]">
              {remainingTotal} future class{remainingTotal === 1 ? "" : "es"}{" "}
              across all subjects · use a subject for its exact bunk budget.
            </p>
          </div>
        </div>
      </section>

      <Modal
        open={howOpen}
        onClose={() => setHowOpen(false)}
        title="How it's calculated"
        subtitle="Transparent maths, your target, no guesswork"
        icon={Info}
        tone="sky"
        footer={
          <ModalButton variant="primary" onClick={() => setHowOpen(false)}>
            <Check className="size-3.5" aria-hidden="true" /> Got it
          </ModalButton>
        }
      >
        <div className="flex flex-col gap-2.5">
          <div className="rounded-[10px] border border-line bg-elevated px-3 py-2.5">
            <p className="font-mono text-[12px] font-semibold leading-4 text-ink">
              bunks = floor(attended / target − total)
            </p>
            <p className="mt-1 text-[11px] leading-[1.45] text-muted">
              The largest number of future absences that still keeps you at or
              above your target.
            </p>
          </div>
          <div className="rounded-[10px] border border-line bg-elevated px-3 py-2.5">
            <p className="font-mono text-[12px] font-semibold leading-4 text-ink">
              to recover = ceil((target × total − attended) / (1 − target))
            </p>
            <p className="mt-1 text-[11px] leading-[1.45] text-muted">
              Consecutive classes you must attend to climb back over the line.
            </p>
          </div>
          <div className="flex items-start gap-2 rounded-[10px] border border-line bg-elevated px-3 py-2.5">
            <Target className="mt-px size-3.5 shrink-0 text-sky" aria-hidden="true" />
            <p className="text-[11px] leading-[1.45] text-muted">
              Target is currently {overall.target_pct}%. Change it in{" "}
              <Link
                to="/settings"
                onClick={() => setHowOpen(false)}
                className="text-muted underline decoration-line underline-offset-2 transition hover:text-ink"
              >
                Settings → Attendance target
              </Link>
              .
            </p>
          </div>
        </div>
      </Modal>

      <SubjectDrawer
        subject={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
