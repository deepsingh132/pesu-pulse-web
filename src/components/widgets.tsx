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

