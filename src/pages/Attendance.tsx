import {
  ArrowUpRight,
  ExternalLink,
  Loader2,
  Share2,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { SubjectDrawer, SubjectRow } from "../components/subject";
import { Sparkline, StatRing } from "../components/charts";
import { Badge, Button, Card, CardHeader, EmptyState, Skeleton, cx } from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { shareSummaryCard } from "../lib/shareCard";
import { RISK_COLOR, RISK_LABEL } from "../lib/format";
import type { Overall, Semester, Subject, TrendPoint } from "../lib/types";
import { useApi } from "../lib/useApi";

interface AttendancePayload {
  overall: Overall;
  subjects: Subject[];
  trend: TrendPoint[];
  semesters: Semester[];
  selected_batch_class_id: number | null;
}

export function AttendancePage() {
  const toast = useToast();
  const [selected, setSelected] = useState<Subject | null>(null);
  const [switching, setSwitching] = useState<number | null>(null);
  const [sharing, setSharing] = useState(false);
  const [overallMiss, setOverallMiss] = useState(0);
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
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-56 w-full" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <EmptyState
          title="Could not load attendance"
          body={error}
          action={<Button onClick={() => void refetch()}>Retry</Button>}
        />
      </Card>
    );
  }

  if (!data) return null;

  const overall = data.overall;
  const tone = RISK_COLOR[overall.status];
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

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Attendance</h1>
          <p className="mt-1 text-sm text-muted">
            Every subject, straight from the portal. Click a subject for the
            simulator.
          </p>
          <p className="mt-1 text-[11px] text-dim">
            ~90s attendance checks around your timetable classes; normal sync
            otherwise.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void shareAttendance()}
            loading={sharing}
          >
            <Share2 className="size-3.5" />
            Share summary
          </Button>
          <a
            href="https://www.pesuacademy.com/Academy/s/studentProfilePESU"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-sky hover:underline"
          >
            Open in portal
            <ExternalLink className="size-3" />
          </a>
          <Link to="/settings">
            <Button variant="secondary" size="sm">
              <SlidersHorizontal className="size-3.5" />
              Target {data.overall.target_pct}%
            </Button>
          </Link>
        </div>
      </header>

      <Card>
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
          <StatRing value={overall.percentage} color={tone} size={124} stroke={9}>
            <span className="font-mono text-2xl font-semibold">
              {overall.percentage.toFixed(1)}
              <span className="text-sm text-muted">%</span>
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-dim">
              overall
            </span>
          </StatRing>

          <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
            <Metric label="Attended" value={`${Math.round(overall.attended)}`} sub={`of ${overall.total}`} />
            <Metric
              label="Can bunk"
              value={overall.can_bunk != null ? `+${overall.can_bunk}` : "—"}
              sub="classes overall"
              color="var(--color-lime)"
            />
            <Metric
              label="Must attend"
              value={`${overall.must_attend}`}
              sub="to reach target"
              color={overall.must_attend ? "var(--color-amber)" : undefined}
            />
            <Metric
              label="Below target"
              value={`${overall.at_risk_subjects}`}
              sub={`of ${overall.subjects}`}
              color={overall.at_risk_subjects ? "var(--color-danger)" : "var(--color-lime)"}
            />
          </div>
        </div>
        <div className="flex items-end gap-4 border-t border-line/70 px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-[11px] text-dim">Attendance over time · captured on each sync</p>
            <Sparkline
              values={data.trend.map((point) => point.percentage)}
              color={tone}
              height={48}
            />
          </div>
          <Badge tone={overall.status === "critical" ? "danger" : "lime"}>
            <Target className="size-3" />
            {RISK_LABEL[overall.status]}
          </Badge>
        </div>
      </Card>

      {data.semesters.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider text-dim">Semester</span>
          {data.semesters.map((semester) => (
            <button
              key={semester.batch_class_id}
              type="button"
              onClick={() => void switchSemester(semester.batch_class_id)}
              disabled={switching !== null}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition",
                semester.selected
                  ? "border-lime/40 bg-lime/10 text-lime"
                  : "border-line bg-surface text-muted hover:text-ink",
              )}
            >
              {switching === semester.batch_class_id ? (
                <Loader2 className="size-3 animate-spin" />
              ) : null}
              {semester.class_name || `Semester ${semester.order}`}
            </button>
          ))}
        </div>
      ) : null}

      <Card>
        <CardHeader
          title="Subjects"
          subtitle="Sorted by risk. The number on the right is your bunk budget."
        />
        <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2">
          {data.subjects.map((subject) => (
            <SubjectRow
              key={subject.subject_code}
              subject={subject}
              onClick={() => setSelected(subject)}
            />
          ))}
          {!data.subjects.length ? (
            <div className="sm:col-span-2">
              <EmptyState
                title="No attendance data"
                body="Link your PESU account or run a refresh to pull subjects."
                action={
                  <Button variant="secondary" onClick={() => void refetch()}>
                    Refresh
                  </Button>
                }
              />
            </div>
          ) : null}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Overall what-if"
            subtitle="Miss classes across the semester"
          />
          <div className="p-4">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold text-ink">
                {miss}
              </span>
              <span className="text-xs text-dim">
                class{miss === 1 ? "" : "es"} missed
              </span>
            </div>
            <input
              type="range"
              aria-label="Overall classes to miss"
              min={0}
              max={remainingTotal}
              value={miss}
              onChange={(event) => setOverallMiss(Number(event.target.value))}
              className="mt-3 w-full accent-[var(--color-lime)]"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {[1, 2, 3, 5].filter((count) => count <= remainingTotal).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setOverallMiss(count)}
                  className={cx(
                    "rounded-md border px-2 py-0.5 text-[10px] transition",
                    miss === count
                      ? "border-lime/50 bg-lime/10 text-lime"
                      : "border-line text-dim hover:text-ink",
                  )}
                >
                  {count}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              Overall attendance would fall to{" "}
              <span
                className={projected >= overall.target_pct ? "text-lime" : "text-danger"}
                style={{ fontWeight: 600 }}
              >
                {projected.toFixed(1)}%
              </span>{" "}
              — {projected >= overall.target_pct ? "still above" : "below"} your{" "}
              {overall.target_pct}% target.
            </p>
            <p className="mt-1 text-[10px] text-dim">
              {remainingTotal} future class{remainingTotal === 1 ? "" : "es"} across
              all subjects. Use a subject for its exact bunk budget.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Bunk overview"
            subtitle="What each subject can absorb right now"
          />
          <div className="space-y-2 p-4">
            {data.subjects
              .slice()
              .sort((a, b) => (b.can_bunk ?? 0) - (a.can_bunk ?? 0))
              .map((subject) => (
                <div
                  key={subject.subject_code}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line/60 px-3 py-2"
                >
                  <span className="min-w-0 truncate text-xs text-muted">
                    {subject.subject_name}
                  </span>
                  <span
                    className="shrink-0 font-mono text-xs font-semibold"
                    style={{ color: RISK_COLOR[subject.status] }}
                  >
                    {subject.can_bunk && subject.can_bunk > 0
                      ? `+${subject.can_bunk} bunk`
                      : subject.must_attend > 0
                        ? `attend ${subject.must_attend}`
                        : "no buffer"}
                  </span>
                </div>
              ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="How it is calculated"
            subtitle="Transparent maths, your target, no guesswork"
          />
          <div className="space-y-3 p-5 text-xs leading-relaxed text-muted">
            <p>
              <span className="font-mono text-ink">bunks = floor(attended / target − total)</span>
              <br />
              The largest number of future absences that still keeps you at or above
              your target.
            </p>
            <p>
              <span className="font-mono text-ink">to recover = ceil((target × total − attended) / (1 − target))</span>
              <br />
              Consecutive classes you must attend to climb back over the line.
            </p>
            <p className="flex items-center gap-1 text-[11px] text-dim">
              Target is currently {overall.target_pct}% — change it in Settings
              <Link to="/settings" className="inline-flex items-center gap-0.5 text-lime hover:underline">
                <ArrowUpRight className="size-3" /> adjust
              </Link>
            </p>
          </div>
        </Card>
      </div>

      <SubjectDrawer
        subject={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function Metric({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-elevated/50 px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-wider text-dim">{label}</p>
      <p
        className="mt-0.5 font-mono text-lg font-semibold leading-tight"
        style={{ color: color ?? "var(--color-ink)" }}
      >
        {value}
      </p>
      <p className="text-[10px] text-dim">{sub}</p>
    </div>
  );
}

