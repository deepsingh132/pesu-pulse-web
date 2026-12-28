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
import { assessmentLabel } from "../lib/exams";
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

export function TodayCard({
  today,
  exams,
  className,
}: {
  today: Today;
  exams?: Exam[];
  className?: string;
}) {
  const { nextExam, showExam, select, holdHandlers } =
    useNextExamPeek(exams);
  const examPeriodLabel = assessmentLabel(
    today.exam_period?.assessment ?? "Exam",
  );
  const todayBody = today.exam_day ? (
    <EmptyState
      icon={<GraduationCap className="size-4" />}
      title="No classes today"
      body={`Classes are suspended for ${examPeriodLabel} exams.`}
    />
  ) : today.is_holiday ? (
    <EmptyState
      icon={<CalendarDays className="size-4" />}
      title={today.holiday?.name ?? "No classes"}
      body={
        today.holiday?.type === "weekend"
          ? "Enjoy the weekend."
          : "Institute holiday — nothing scheduled."
      }
    />
  ) : today.classes.length === 0 ? (
    <EmptyState
      icon={<CalendarDays className="size-4" />}
      title="No classes today"
      body="Your timetable has nothing scheduled for today."
    />
  ) : (
    <>
      <div className="flex-1 divide-y divide-line/60">
        {today.classes.map((entry) => {
          const meta = CLASS_STATUS[entry.status];
          return (
            <div
              key={`${entry.subject_code}-${entry.start_time}`}
              className="flex items-center gap-3 px-4 py-2.5"
            >
              <span className="w-11 shrink-0 font-mono text-[11px] text-muted">
                {entry.start_time}
              </span>
              <span className={cx("size-1.5 shrink-0 rounded-full", meta.dot)} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink">
                  {entry.subject_name}
                </p>
                <p className="text-[11px] text-dim">
                  {entry.room || "Room TBA"} · till {entry.end_time}
                </p>
              </div>
              <span
                className={cx(
                  "flex shrink-0 items-center gap-1 text-[11px] font-medium",
                  meta.color,
                )}
              >
                <span aria-hidden="true">{meta.symbol}</span>
                {meta.label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="border-t border-line/70 px-4 py-2.5 text-[11px] leading-relaxed text-dim">
        Times come from your timetable. PESU only publishes subject totals, not
        individual lecture marks.
      </div>
    </>
  );

  return (
    <Card className={cx("flex flex-col", className)}>
      <CardHeader
        title="Today"
        subtitle={longDate(today.date)}
        icon={<CalendarCheck2 className="size-4" />}
        action={
          <div className="flex items-center gap-2">
            {nextExam ? (
              <PeekSwitch showExam={showExam} onSelect={select} />
            ) : null}
            {today.exam_day ? (
              <Badge tone="amber">Exam day</Badge>
            ) : today.is_holiday ? (
              <Badge tone="amber">Holiday</Badge>
            ) : (
              <Badge tone="muted">{today.classes.length} classes</Badge>
            )}
          </div>
        }
      />
      <div className="grid flex-1" {...holdHandlers}>
        <div
          className={cx(
            "col-start-1 row-start-1 flex flex-col transition-[opacity,translate] duration-700 ease-in-out motion-reduce:transition-none",
            showExam
              ? "pointer-events-none -translate-y-1 opacity-0 select-none"
              : "translate-y-0 opacity-100",
          )}
          aria-hidden={showExam}
          inert={showExam}
        >
          {todayBody}
        </div>
        {nextExam ? (
          <div
            className={cx(
              "col-start-1 row-start-1 transition-[opacity,translate] duration-700 ease-in-out motion-reduce:transition-none",
              showExam
                ? "translate-y-0 opacity-100"
                : "pointer-events-none translate-y-1 opacity-0 select-none",
            )}
            aria-hidden={!showExam}
            inert={!showExam}
          >
            <div className="flex items-start gap-3 p-4 sm:p-5">
              <NextExamContent exam={nextExam} examCount={exams?.length} />
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

export function BunkCard({
  subjects,
  onSelect,
  wide,
}: {
  subjects: Subject[];
  onSelect: (subject: Subject) => void;
  wide?: boolean;
}) {
  return (
    <Card className={wide ? "lg:col-span-3" : "lg:col-span-2"}>
      <CardHeader
        title="Bunk budget"
        subtitle="How many more classes you can miss and still stay on target"
        icon={<Calculator className="size-4" />}
        action={
          <Link
            to="/attendance"
            className="inline-flex items-center gap-1 text-xs font-medium text-lime hover:underline"
          >
            Details <ArrowUpRight className="size-3.5" />
          </Link>
        }
      />
      <div className="space-y-2 p-4">
        {subjects.map((subject) => (
          <SubjectRow
            key={subject.subject_code}
            subject={subject}
            compact
            onClick={() => onSelect(subject)}
          />
        ))}
        {!subjects.length ? (
          <EmptyState
            icon={<BookOpen className="size-4" />}
            title="No subjects synced yet"
            body="Once your PESU account syncs, every subject appears here."
          />
        ) : null}
      </div>
    </Card>
  );
}

export function AttendanceTableCard({
  subjects,
  onSelect,
}: {
  subjects: Subject[];
  onSelect: (subject: Subject) => void;
}) {
  return (
    <Card className="lg:col-span-3">
      <CardHeader
        title="Subject breakdown"
        subtitle="Raw counts straight from the portal, plus the resulting bunk budget"
        icon={<Table2 className="size-4" />}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <thead>
            <tr className="border-b border-line/70 text-left text-[10px] uppercase tracking-wider text-dim">
              <th className="px-5 py-2.5 font-medium">Subject</th>
              <th className="px-3 py-2.5 font-medium">Attended</th>
              <th className="px-3 py-2.5 font-medium">Classes</th>
              <th className="px-3 py-2.5 font-medium">Attendance</th>
              <th className="px-3 py-2.5 font-medium">Bunk budget</th>
              <th className="px-5 py-2.5 font-medium">Projection</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((subject) => {
              const tone = RISK_COLOR[subject.status];
              return (
                <tr
                  key={subject.subject_code}
                  onClick={() => onSelect(subject)}
                  className="cursor-pointer border-b border-line/40 transition last:border-0 hover:bg-elevated/50"
                >
                  <td className="px-5 py-3">
                    <p className="text-[13px] font-medium text-ink">
                      {subject.subject_name}
                    </p>
                    <p className="text-[11px] text-dim">{subject.subject_code}</p>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-muted">
                    {subject.attended}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-muted">
                    {subject.total}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-12 font-mono text-xs font-semibold"
                        style={{ color: tone }}
                      >
                        {pct(subject.percentage)}
                      </span>
                      <ProgressBar
                        value={subject.percentage}
                        target={subject.target_pct}
                        color={tone}
                        className="w-24"
                      />
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {subject.can_bunk && subject.can_bunk > 0 ? (
                      <Badge tone="lime">+{subject.can_bunk} classes</Badge>
                    ) : (
                      <Badge tone="danger">attend {subject.must_attend}</Badge>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-muted">
                    {subject.projected_if_perfect != null
                      ? `${pct(subject.projected_if_perfect)} if perfect`
                      : "set semester end"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function AlertsCard({ alerts }: { alerts: Alert[] }) {
  if (!alerts.length) return null;
  return (
    <Card className="lg:col-span-3">
      <CardHeader
        title="Recent alerts"
        subtitle="Sent to your inbox as soon as they were detected"
        icon={<BellRing className="size-4" />}
      />
      <div className="divide-y divide-line/60">
        {alerts.slice(0, 4).map((alert, index) => (
          <div key={index} className="flex items-start gap-3 px-5 py-3">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-chip text-muted">
              {alert.kind === "absence" ? (
                <XCircle className="size-4 text-danger" />
              ) : alert.kind === "present" ? (
                <CheckCircle2 className="size-4 text-lime" />
              ) : alert.kind === "marks" ? (
                <ClipboardList className="size-4 text-sky" />
              ) : alert.kind === "threshold" ? (
                <AlertTriangle className="size-4 text-amber" />
              ) : (
                <BellRing className="size-4 text-amber" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs leading-relaxed text-ink">{alert.message}</p>
              <p className="mt-0.5 text-[10px] text-dim">
                {relativeTime(alert.created_at)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function IsaCard({ isa, className }: { isa: IsaGroup[]; className?: string }) {
  const [active, setActive] = useState(0);
  if (!isa.length) {
    return (
      <Card className={className}>
        <CardHeader title="ISA marks" icon={<BookOpen className="size-4" />} />
        <EmptyState title="No ISA marks yet" body="They appear after the first internal assessment." />
      </Card>
    );
  }
  const group = isa[Math.min(active, isa.length - 1)];

  return (
    <Card className={className}>
      <CardHeader
        title="ISA marks"
        icon={<BookOpen className="size-4" />}
        action={
          <div className="flex gap-1">
            {isa.map((item, index) => (
              <button
                key={item.assessment}
                type="button"
                onClick={() => setActive(index)}
                className={cx(
                  "rounded-md px-2 py-1 text-[11px] transition",
                  index === active
                    ? "bg-lime text-on-primary font-semibold"
                    : "text-muted hover:bg-hover",
                )}
              >
                {item.assessment}
              </button>
            ))}
          </div>
        }
      />
      <div className="divide-y divide-line/60">
        {group.subjects.map((subject) => {
          const marks = Number(subject.marks);
          const max = subject.max_marks ?? 0;
          const ratio = max ? (marks / max) * 100 : 0;
          return (
            <div key={subject.subject_code} className="px-5 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 truncate text-[13px] text-ink">
                  {subject.subject_name}
                </p>
                <span className="shrink-0 font-mono text-xs text-muted">
                  {subject.marks ?? "—"}
                  <span className="text-dim">/{max || "—"}</span>
                </span>
              </div>
              <ProgressBar
                className="mt-1.5"
                value={Number.isFinite(ratio) ? ratio : 0}
                color={ratio >= 40 ? "var(--color-lime)" : "var(--color-danger)"}
              />
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function EsaCard({ results, className }: { results: ResultsPayload | null; className?: string }) {
  const rows = results?.esa ?? [];
  return (
    <Card className={className}>
      <CardHeader
        title="ESA results"
        subtitle="Finalised semester-end grades"
        icon={<GraduationCap className="size-4" />}
      />
      {rows.length ? (
        <div className="divide-y divide-line/60">
          {rows.map((row) => (
            <div
              key={`${row.subject_code}-${row.semester}`}
              className="flex items-center justify-between gap-3 px-5 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-[13px] text-ink">
                  {row.subject_name ?? row.subject_code}
                </p>
                <p className="text-[10px] text-dim">Semester {row.semester ?? "—"}</p>
              </div>
              <GradePill grade={row.grade} />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="No ESA grades yet" body="Published at the end of each semester." />
      )}
    </Card>
  );
}

export function GradesCard({ results, className }: { results: ResultsPayload | null; className?: string }) {
  const grades = results?.grades ?? [];
  const latest = grades[0];
  return (
    <Card className={className}>
      <CardHeader
        title="Semester grades"
        subtitle="SGPA, CGPA and subject grades"
        icon={<GraduationCap className="size-4" />}
      />
      {latest ? (
        <div className="p-5">
          <div className="mb-4 flex gap-2">
            <div className="flex-1 rounded-xl border border-line bg-elevated/50 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-dim">SGPA</p>
              <p className="font-mono text-lg font-semibold text-lime">
                {latest.sgpa ?? "—"}
              </p>
            </div>
            <div className="flex-1 rounded-xl border border-line bg-elevated/50 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-dim">CGPA</p>
              <p className="font-mono text-lg font-semibold text-ink">
                {latest.cgpa ?? "—"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {latest.subjects.map((subject) => (
              <span
                key={subject.subject_code}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated/40 px-2 py-1 text-[11px]"
                data-tooltip={subject.subject_name} data-tooltip-variant="overflow"
              >
                <span className="max-w-[110px] truncate text-muted">
                  {subject.subject_code}
                </span>
                <GradePill grade={subject.grade} small />
              </span>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-dim">
            Semester {latest.semester} · {latest.subjects.length} subjects
          </p>
        </div>
      ) : (
        <EmptyState title="No semester grades" body="Grades show up after results are announced." />
      )}
    </Card>
  );
}

export function SeatingCard({ exams, className }: { exams: Exam[]; className?: string }) {
  return (
    <Card className={cx("self-start", className)}>
      <CardHeader
        title="Upcoming exams"
        subtitle="Timetable slots, rooms and seating"
        icon={<MapPin className="size-4" />}
      />
      {exams.length ? (
        <div className="divide-y divide-line/60">
          {exams.map((exam, index) => (
            <div key={`${exam.subject_code}-${index}`} className="flex gap-3 px-5 py-3">
              <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-line bg-elevated/50 py-1">
                <span className="text-[10px] uppercase text-dim">
                  {exam.starts_at ? shortDate(exam.starts_at).split(" ")[1] : "—"}
                </span>
                <span className="font-mono text-base font-semibold text-ink">
                  {exam.starts_at ? shortDate(exam.starts_at).split(" ")[0] : "—"}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink">
                  {exam.subject_name}
                </p>
                <p className="text-[11px] text-dim">
                  {assessmentLabel(exam.assessment)}
                  {exam.terminal ? ` · Terminal ${exam.terminal}` : ""}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                  <Clock className="size-3" />
                  {clockTime(exam.starts_at)} — {clockTime(exam.ends_at)}
                  {exam.room ? ` · Block - ${exam.room}` : ""}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No upcoming exams"
          body="ISA timetables and seating info appear here once PESU publishes them."
        />
      )}
    </Card>
  );
}

export function CalendarCard({ events, className }: { events: CalendarItem[]; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader
        title="Calendar"
        subtitle="Holidays, exams and academic dates"
        icon={<CalendarDays className="size-4" />}
      />
      {events.length ? (
        <div className="divide-y divide-line/60">
          {events.slice(0, 6).map((event, index) => (
            <div key={`${event.name}-${index}`} className="flex gap-3 px-5 py-2.5">
              <span
                className={cx(
                  "mt-1 size-1.5 shrink-0 rounded-full",
                  event.is_holiday ? "bg-amber" : "bg-sky",
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-ink">{event.name}</p>
                <p className="text-[11px] text-dim">
                  {event.start ? monthDay(event.start) : "—"}
                  {event.end && event.end !== event.start
                    ? ` – ${monthDay(event.end)}`
                    : ""}
                  {event.type ? ` · ${event.type}` : ""}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="Calendar is empty" body="Holidays and exam windows appear here." />
      )}
    </Card>
  );
}

function GradePill({ grade, small }: { grade: string | null; small?: boolean }) {
  if (!grade) return <Badge tone="muted">—</Badge>;
  const tone =
    grade.startsWith("A")
      ? "lime"
      : grade.startsWith("B")
        ? "sky"
        : grade.startsWith("C")
          ? "amber"
          : "danger";
  return (
    <span
      className={cx(
        "inline-flex items-center justify-center rounded-md border font-mono font-semibold",
        small ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-xs",
        tone === "lime"
          ? "border-lime/30 bg-lime/10 text-lime"
          : tone === "sky"
            ? "border-sky/30 bg-sky/10 text-sky"
            : tone === "amber"
              ? "border-amber/30 bg-amber/10 text-amber"
              : "border-danger/30 bg-danger/10 text-danger",
      )}
    >
      {grade}
    </span>
  );
}
