import {
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  BookOpen,
  CalendarDays,
  CalendarCheck2,
  Calculator,
  Clock,
  Gauge,
  GraduationCap,
  MapPin,
  Table2,
  ClipboardList,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import type {
  Alert,
  CalendarItem,
  Dashboard,
  Exam,
  IsaGroup,
  ResultsPayload,
  Subject,
  Today,
} from "../lib/types";
import {
  CLASS_STATUS,
  RISK_COLOR,
  RISK_LABEL,
  clockTime,
  isStale,
  longDate,
  monthDay,
  pct,
  relativeTime,
  shortDate,
} from "../lib/format";
import { Sparkline, StatRing } from "./charts";
import {
  NextExamContent,
  PeekSwitch,
  useNextExamPeek,
} from "./NextExamPeek";
import { SubjectRow } from "./subject";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ProgressBar,
  cx,
} from "./ui";

export function LowAttendanceBanner({
  subjects,
  threshold,
}: {
  subjects: Subject[];
  threshold: number;
}) {
  const risky = subjects.filter((subject) => subject.percentage < threshold);
  if (!risky.length) return null;

  return (
    <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-danger/15 text-danger">
          <AlertTriangle className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-danger">
            {risky.length} subject{risky.length === 1 ? "" : "s"} below your{" "}
            {threshold}% line
          </p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-danger">
            {risky.slice(0, 4).map((subject) => (
              <span key={subject.subject_code}>
                {subject.subject_name} · {pct(subject.percentage)} · attend{" "}
                <span className="font-semibold text-ink">
                  {subject.must_attend}
                </span>
              </span>
            ))}
          </div>
        </div>
        <Link
          to="/attendance"
          className="hidden shrink-0 items-center gap-1 text-xs font-medium text-danger hover:text-ink sm:flex"
        >
          Plan <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}

export function OverviewCard({ data, wide }: { data: Dashboard; wide?: boolean }) {
  const overall = data.overall;
  const tone = RISK_COLOR[overall.status];
  const trend = data.trend.map((point) => point.percentage);

  return (
    <Card className={wide ? "lg:col-span-3" : "lg:col-span-2"}>
      <CardHeader
        title="Attendance overview"
        subtitle="Weighted across subjects · ~90s checks around class time"
        icon={<Gauge className="size-4" />}
        action={<Badge tone={overall.status === "critical" ? "danger" : overall.status === "at_risk" ? "amber" : "lime"}>{RISK_LABEL[overall.status]}</Badge>}
      />
      <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-center">
        <StatRing value={overall.percentage} color={tone}>
          <span className="font-mono text-[30px] font-semibold leading-none text-ink">
            {overall.percentage.toFixed(1)}
            <span className="text-base text-muted">%</span>
          </span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.16em] text-dim">
            overall
          </span>
        </StatRing>

        <div className="min-w-0 flex-1">
          <div className="grid grid-cols-3 gap-2">
            <Metric
              label="Present"
              value={`${Math.round(overall.attended)}`}
              sub={`of ${overall.total} classes`}
            />
            <Metric
              label="Can bunk"
              value={
                overall.can_bunk != null && overall.can_bunk > 0
                  ? `+${overall.can_bunk}`
                  : "0"
              }
              sub="overall"
              color="var(--color-lime)"
            />
            <Metric
              label="Below target"
              value={`${overall.at_risk_subjects}`}
              sub={`of ${overall.subjects} subjects`}
              color={
                overall.at_risk_subjects ? "var(--color-danger)" : "var(--color-lime)"
              }
            />
          </div>

          <div className="mt-5">
            <div className="mb-1 flex items-center justify-between text-[11px] text-dim">
              <span>Last 30 days</span>
              <span>
                target {overall.target_pct}% ·{" "}
                {trend.length ? `${trend.length} active days` : "no history"}
              </span>
            </div>
            <Sparkline values={trend} color={tone} height={52} />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 px-5 py-3 text-xs text-dim">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={cx(
              "size-1.5 rounded-full",
              isStale(data.link.last_sync_at, 30) ? "bg-amber" : "bg-lime live-dot",
            )}
          />
          {data.link.last_sync_at
            ? `Synced ${relativeTime(data.link.last_sync_at)}`
            : "Waiting for first sync"}
        </span>
        <span>
          {overall.status === "critical"
            ? `Attend the next ${overall.must_attend} classes to recover`
            : overall.can_bunk
              ? `You can miss ${overall.can_bunk} classes and stay above ${overall.target_pct}%`
              : "Right at the edge — don't skip the next class"}
        </span>
      </div>
    </Card>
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

