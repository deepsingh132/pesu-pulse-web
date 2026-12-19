import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Clock3,
  GraduationCap,
  MapPin,
} from "lucide-react";
import { Link } from "react-router-dom";

import type {
  Dashboard,
  Exam,
  FlashcardSummary,
  Subject,
  TodayBrief,
} from "../lib/types";
import { RISK_COLOR, clockTime, pct, shortDate } from "../lib/format";
import {
  NextExamContent,
  PeekSwitch,
  useNextExamPeek,
} from "./NextExamPeek";
import { ProgressBar, Skeleton, cx } from "./ui";

function formatTime12(value: string | null | undefined): string {
  if (!value) return "Time TBA";
  const [rawHour, rawMinute] = value.split(":");
  const hour = Number(rawHour);
  const minute = Number(rawMinute);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return value;
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function timeRange(start: string | null | undefined, end: string | null | undefined): string {
  if (!start || !end) return "Time TBA";
  const startSuffix = Number(start.split(":")[0]) >= 12 ? "PM" : "AM";
  const endSuffix = Number(end.split(":")[0]) >= 12 ? "PM" : "AM";
  const endLabel = formatTime12(end);
  const startLabel = formatTime12(start);
  if (startSuffix === endSuffix) {
    return `${startLabel.replace(` ${startSuffix}`, "")}–${endLabel}`;
  }
  return `${startLabel}–${endLabel}`;
}

function relativeMinutes(minutes: number | null | undefined): string {
  if (minutes == null) return "";
  if (minutes <= 0) return "starting now";
  if (minutes < 60) return `in ${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `in ${hours}h ${rest}m` : `in ${hours}h`;
}

function heroLead(brief: TodayBrief | null | undefined, data: Dashboard) {
  if (brief?.current_class) {
    const entry = brief.current_class;
    return {
      eyebrow: `IN CLASS NOW · ${timeRange(entry.start_time, entry.end_time)}`,
      title: entry.subject_name,
      detail: [entry.room || "Room TBA", "ends " + formatTime12(entry.end_time)]
        .filter(Boolean)
        .join(" · "),
      href: "/timetable",
      tone: "lime" as const,
    };
  }
  if (brief?.next_class) {
    const entry = brief.next_class;
    const relative = relativeMinutes(entry.minutes_until);
    return {
      eyebrow: `NEXT CLASS · ${timeRange(entry.start_time, entry.end_time)}`,
      title: entry.subject_name,
      detail: [
        entry.room || "Room TBA",
        relative ? relative.replace(/^in /, "Starts in ").replace(/^starting now$/, "Starting now") : "",
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/timetable",
      tone: "lime" as const,
    };
  }
  const upcoming = data.today.classes.find((entry) => entry.status !== "attended");
  if (upcoming) {
    return {
      eyebrow: `NEXT CLASS · ${timeRange(upcoming.start_time, upcoming.end_time)}`,
      title: upcoming.subject_name,
      detail: upcoming.room || "Room TBA",
      href: "/timetable",
      tone: "lime" as const,
    };
  }
  return {
    eyebrow: data.today.is_holiday ? "TODAY" : "NEXT CLASS",
    title: data.today.is_holiday
      ? data.today.holiday?.name ?? "No classes today"
      : "No classes left today",
    detail: data.today.is_holiday
      ? "Enjoy the day off"
      : "Check your timetable for the rest of the week",
    href: "/timetable",
    tone: "lime" as const,
  };
}

function HeroStat({
  value,
  label,
  shortLabel,
  href,
  tone = "ink",
}: {
  value: number;
  label: string;
  shortLabel: string;
  href: string;
  tone?: "ink" | "lime";
}) {
  return (
    <Link to={href} className="group min-w-0 text-left">
      <span
        className={cx(
          "block font-mono text-[20px] font-semibold leading-6 transition group-hover:opacity-80 sm:text-[22px]",
          tone === "lime" ? "text-lime" : "text-ink",
        )}
      >
        {value}
      </span>
      <span className="mt-0.5 hidden text-[10px] leading-[14px] text-muted sm:block">
        {label}
      </span>
      <span className="mt-0.5 block text-[10px] leading-[14px] text-muted sm:hidden">
        {shortLabel}
      </span>
    </Link>
  );
}

export function HomeHero({
  data,
  brief,
  cardsDue,
  assignmentsDue,
  unreadChat,
  noticesToday,
}: {
  data: Dashboard;
  brief: TodayBrief | null | undefined;
  cardsDue: number;
  assignmentsDue: number;
  unreadChat: number;
  noticesToday: number;
}) {
  const { nextExam, showExam, select, holdHandlers } = useNextExamPeek(
    data.exams,
  );
  const lead = heroLead(brief, data);
  const LeadIcon =
    lead.eyebrow.startsWith("IN CLASS") || lead.eyebrow.startsWith("NEXT")
      ? Clock3
      : CalendarDays;

  return (
    <section
      aria-label="Next class and today at a glance"
      className="relative rounded-[14px] border border-line bg-surface"
    >
      <div
        className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:gap-7 sm:px-7 sm:py-5"
        {...holdHandlers}
      >
        <div className="grid min-w-0 flex-1">
          <div
            className={cx(
              "col-start-1 row-start-1 min-w-0 transition-[opacity,translate] duration-700 ease-in-out motion-reduce:transition-none",
              showExam
                ? "pointer-events-none -translate-y-1 opacity-0 select-none"
                : "translate-y-0 opacity-100",
            )}
            aria-hidden={showExam}
            inert={showExam}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase leading-4 tracking-[0.08em] text-lime">
                <span className="size-1.5 rounded-full bg-lime" aria-hidden="true" />
                {lead.eyebrow}
              </p>
              {nextExam ? (
                <PeekSwitch showExam={showExam} onSelect={select} className="sm:hidden" />
              ) : null}
            </div>
            <div className="mt-2 flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lime/10 text-lime">
                <LeadIcon className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <Link
                  to={lead.href}
                  className="block truncate text-[20px] font-semibold leading-7 tracking-[-0.01em] text-ink hover:text-lime sm:text-[25px] sm:leading-8"
                >
                  {lead.title}
                </Link>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] leading-4 text-muted">
                  <MapPin className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{lead.detail}</span>
                </p>
              </div>
            </div>
          </div>
          {nextExam ? (
            <div
              className={cx(
                "col-start-1 row-start-1 min-w-0 transition-[opacity,translate] duration-700 ease-in-out motion-reduce:transition-none",
                showExam
                  ? "translate-y-0 opacity-100"
                  : "pointer-events-none translate-y-1 opacity-0 select-none",
              )}
              aria-hidden={!showExam}
              inert={!showExam}
            >
              <NextExamContent exam={nextExam} examCount={data.exams.length} />
            </div>
          ) : null}
        </div>

        <div className="grid shrink-0 grid-cols-4 gap-4 border-t border-line/70 pt-3 sm:min-w-[360px] sm:gap-7 sm:border-l sm:border-t-0 sm:pl-7 sm:pt-0">
          <HeroStat
            value={assignmentsDue}
            label="Assignments due"
            shortLabel="Assignments"
            href="/assignments"
          />
          <HeroStat
            value={cardsDue}
            label="Cards due"
            shortLabel="Cards due"
            href="/study/review"
            tone="lime"
          />
          <HeroStat
            value={unreadChat}
            label="Unread messages"
            shortLabel="Unread"
            href="/chat"
          />
          <HeroStat
            value={noticesToday}
            label="Notices today"
            shortLabel="Notices"
            href="/section"
          />
        </div>
      </div>
      {nextExam ? (
        <div className="absolute right-4 top-3 hidden sm:block">
          <PeekSwitch showExam={showExam} onSelect={select} />
        </div>
      ) : null}
    </section>
  );
}

export function HomeScheduleCard({
  data,
  brief,
}: {
  data: Dashboard;
  brief: TodayBrief | null | undefined;
}) {
  const plan = brief?.bunk_plan ?? [];
  const classes = data.today.classes;
  const safeCount = plan.filter((item) => item.safe_to_miss).length;
  const must = plan.find((item) => !item.safe_to_miss);
  const headline = plan.length
    ? `${safeCount} of ${plan.length} classes today are safe to skip.${
        must
          ? ` ${must.subject_name} needs attendance to stay above ${Math.round(must.target_pct)}%.`
          : ""
      }`
    : null;

  return (
    <section className="flex h-full flex-col overflow-hidden rounded-[14px] border border-line bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-2 px-4 pb-3 pt-4 sm:px-5">
        <div>
          <h2 className="text-[15px] font-semibold leading-5 text-ink">
            Today&apos;s schedule
          </h2>
          <p className="mt-0.5 text-[10px] leading-[14px] text-dim">
            Classes &amp; bunk plan
          </p>
        </div>
        <Link
          to="/timetable"
          className="inline-flex items-center gap-1 text-[11px] font-semibold leading-4 text-lime hover:underline"
        >
          Timetable <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>
      {headline ? (
        <p className="border-t border-line/70 px-4 py-2.5 text-[11px] leading-4 text-muted sm:px-5">
          {headline}
        </p>
      ) : null}
      {plan.length ? (
        <div className="divide-y divide-line/60 border-t border-line/70">
          {plan.map((entry) => (
            <div
              key={`${entry.subject_code}-${entry.start_time}`}
              className="flex items-center gap-3 px-4 py-2.5 sm:px-5"
            >
              <div className="w-11 shrink-0 font-mono text-[11px] leading-4 text-ink">
                <p>{String(entry.start_time).slice(0, 5)}</p>
                <p className="text-dim">{String(entry.end_time).slice(0, 5)}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold leading-4 text-ink">
                  {entry.subject_name}
                </p>
                <p className="truncate text-[10px] leading-[14px] text-dim">
                  {entry.room || "Room TBA"}
                  {entry.projected_if_missed != null
                    ? ` · miss → ${pct(entry.projected_if_missed)}`
                    : ""}
                </p>
              </div>
              <span
                className={cx(
                  "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium leading-[14px]",
                  entry.safe_to_miss
                    ? "bg-lime/10 text-lime"
                    : "bg-amber/15 text-amber",
                )}
              >
                {entry.safe_to_miss ? "Can skip" : "Must attend"}
              </span>
            </div>
          ))}
        </div>
      ) : classes.length ? (
        <div className="divide-y divide-line/60 border-t border-line/70">
          {classes.map((entry) => (
            <div
              key={`${entry.subject_code}-${entry.start_time}`}
              className="flex items-center gap-3 px-4 py-2.5 sm:px-5"
            >
              <div className="w-11 shrink-0 font-mono text-[11px] leading-4 text-ink">
                <p>{entry.start_time}</p>
                <p className="text-dim">{entry.end_time}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold leading-4 text-ink">
                  {entry.subject_name}
                </p>
                <p className="truncate text-[10px] leading-[14px] text-dim">
                  {entry.room || "Room TBA"}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 border-t border-line/70 px-4 py-7 text-center">
          <CalendarDays className="size-4 text-dim" aria-hidden="true" />
          <p className="text-[12px] font-medium text-ink">
            {data.today.is_holiday
              ? data.today.holiday?.name ?? "Holiday"
              : "No classes today"}
          </p>
          <p className="text-[10px] text-dim">
            {data.today.is_holiday
              ? "Enjoy the day off."
              : "Your timetable has nothing scheduled."}
          </p>
        </div>
      )}
    </section>
  );
}

export function HomeAttendanceCard({
  data,
  onSelect,
  showOverview,
  showBunk,
  showBanner,
}: {
  data: Dashboard;
  onSelect: (subject: Subject) => void;
  showOverview: boolean;
  showBunk: boolean;
  showBanner: boolean;
}) {
  const overall = data.overall;
  const tone = RISK_COLOR[overall.status];
  const risk = data.subjects.filter(
    (subject) => subject.percentage < subject.target_pct,
  );
  const canMiss = overall.can_bunk != null && overall.can_bunk > 0;
  return (
    <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-2 px-4 pb-3 pt-4 sm:px-5">
        <div>
          <h2 className="text-[15px] font-semibold leading-5 text-ink">
            Attendance
          </h2>
          <p className="mt-0.5 text-[10px] leading-[14px] text-dim">
            Overall attendance and bunk budget by subject
          </p>
        </div>
        <Link
          to="/attendance"
          className="inline-flex items-center gap-1 text-[11px] font-semibold leading-4 text-lime hover:underline"
        >
          Details <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid gap-4 px-4 pb-4 pt-2 sm:px-5 lg:grid-cols-[minmax(240px,1fr)_minmax(0,1.55fr)] lg:gap-8">
        {showOverview ? (
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase leading-4 tracking-[0.08em] text-dim">
              Overall attendance
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span
                className="font-mono text-[30px] font-semibold leading-9"
                style={{ color: tone }}
              >
                {pct(overall.percentage)}
              </span>
              <span className="rounded-full border border-lime/25 bg-lime/10 px-2 py-0.5 text-[10px] font-medium leading-[14px] text-lime">
                Target {overall.target_pct}%
              </span>
            </div>
            <ProgressBar
              value={overall.percentage}
              target={overall.target_pct}
              color={tone}
              label="Overall attendance"
              className="mt-2 h-2"
            />
            <p className="mt-2 text-[11px] leading-4 text-muted">
              {canMiss
                ? `You can miss ${overall.can_bunk} classes overall`
                : overall.must_attend
                  ? `Attend the next ${overall.must_attend} classes to reach target`
                  : "Right at the target line"}
            </p>
            {showBanner && risk.length ? (
              <Link
                to="/attendance"
                className="mt-3 flex items-start gap-2 rounded-[10px] border border-amber/30 bg-amber/10 px-2.5 py-2 transition hover:bg-amber/15"
              >
                <AlertTriangle
                  className="mt-0.5 size-3.5 shrink-0 text-amber"
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold leading-4 text-amber">
                    {risk.length} subject{risk.length === 1 ? "" : "s"} below
                    your {overall.target_pct}% target
                  </span>
                  <span className="block truncate text-[10px] leading-[14px] text-amber/85">
                    {risk[0].subject_name} · {pct(risk[0].percentage)}
                  </span>
                </span>
              </Link>
            ) : null}
          </div>
        ) : null}

        {showBunk ? (
          <div className="min-w-0">
            {data.subjects.map((subject, index) => {
              const subjectTone = RISK_COLOR[subject.status];
              const below = subject.percentage < subject.target_pct;
              const statusText = below
                ? `Below ${Math.round(subject.target_pct)}% target`
                : subject.can_bunk && subject.can_bunk > 0
                  ? `Can miss ${subject.can_bunk}`
                  : "No buffer";
              return (
                <button
                  key={subject.subject_code}
                  type="button"
                  onClick={() => onSelect(subject)}
                  className={cx(
                    "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 text-left transition hover:bg-elevated/30",
                    index > 0 && "border-t border-line/60",
                  )}
                >
                  <span className="truncate text-[12px] font-semibold leading-4 text-ink sm:col-start-1">
                    {subject.subject_name}
                  </span>
                  <span
                    className="col-start-2 row-start-1 text-right font-mono text-[12px] font-semibold leading-4 sm:col-start-3"
                    style={{ color: subjectTone }}
                  >
                    {pct(subject.percentage)}
                  </span>
                  <span
                    className="col-start-2 row-start-2 text-right text-[10px] leading-[14px] sm:col-start-4 sm:row-start-1"
                    style={{ color: subjectTone }}
                  >
                    {statusText}
                  </span>
                  <span className="col-span-2 row-start-3 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                    <ProgressBar
                      value={subject.percentage}
                      target={subject.target_pct}
                      color={subjectTone}
                      label={`${subject.subject_name} attendance`}
                      className="mt-1 hidden h-1 sm:flex"
                    />
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function HomeStudyCard({
  brief,
  summary,
  streak,
  showStreak,
}: {
  brief: TodayBrief | null | undefined;
  summary: FlashcardSummary | null | undefined;
  streak: number;
  showStreak: boolean;
}) {
  const due = brief?.counts.flashcards_due ?? summary?.due ?? 0;
  const dots = 5;
  return (
    <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
      <div className="flex items-start justify-between gap-2 px-4 pb-2.5 pt-4">
        <div>
          <h2 className="text-[15px] font-semibold leading-5 text-ink">Study</h2>
          <p className="mt-0.5 text-[10px] leading-[14px] text-dim">
            Streak &amp; due cards
          </p>
        </div>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] font-semibold leading-4 text-lime hover:underline"
        >
          Open study <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4 px-4 pb-4 pt-2">
        <div className="min-w-0">
          <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
            Study streak
          </p>
          <p className="mt-1 flex items-baseline gap-1">
            <span className="text-[20px] font-semibold leading-6 text-lime">
              {showStreak ? streak : 0}
            </span>
            <span className="text-[10px] leading-[14px] text-muted">days</span>
          </p>
          <span className="mt-1.5 flex items-center gap-1" aria-hidden="true">
            {Array.from({ length: dots }).map((_, index) => (
              <span
                key={index}
                className={cx(
                  "size-1.5 rounded-full",
                  index < Math.min(showStreak ? streak : 0, dots)
                    ? "bg-lime"
                    : "bg-line",
                )}
              />
            ))}
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
            Flashcards due
          </p>
          <p className="mt-1 flex items-baseline gap-1">
            <span className="text-[20px] font-semibold leading-6 text-ink">
              {due}
            </span>
            <span className="text-[10px] leading-[14px] text-muted">cards</span>
          </p>
          <Link
            to={due > 0 ? "/study/review" : "/study"}
            className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold leading-[14px] text-lime hover:underline"
          >
            {due > 0 ? "Review due" : "Open decks"}{" "}
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function HomeExamsCard({
  exams,
  loading,
}: {
  exams: Exam[];
  loading?: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
      <div className="flex items-start justify-between gap-2 px-4 pb-2.5 pt-4">
        <div>
          <h2 className="text-[15px] font-semibold leading-5 text-ink">
            Upcoming exams
          </h2>
          <p className="mt-0.5 text-[10px] leading-[14px] text-dim">
            Next 3 exams
          </p>
        </div>
        <Link
          to="/exam"
          className="inline-flex items-center gap-1 text-[11px] font-semibold leading-4 text-lime hover:underline"
        >
          All exams <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>
      {loading && !exams.length ? (
        <div className="space-y-2 px-4 pb-4 pt-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : exams.length ? (
        <div>
          {exams.slice(0, 3).map((exam, index) => (
            <Link
              key={`${exam.subject_code}-${index}`}
              to="/exam"
              className={cx(
                "flex items-center gap-3 px-4 py-2.5 transition hover:bg-elevated/40",
                index > 0 && "border-t border-line/60",
              )}
            >
              <span className="flex size-9 shrink-0 flex-col items-center justify-center rounded-lg border border-line bg-elevated/50">
                <span className="text-[8px] font-medium uppercase leading-3 text-dim">
                  {exam.starts_at ? shortDate(exam.starts_at).split(" ")[1] : "—"}
                </span>
                <span className="font-mono text-[13px] font-semibold leading-4 text-ink">
                  {exam.starts_at ? shortDate(exam.starts_at).split(" ")[0] : "—"}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold leading-4 text-ink">
                  {exam.subject_name}
                </span>
                <span className="mt-0.5 block truncate text-[10px] leading-[14px] text-dim">
                  {exam.assessment}
                  {exam.starts_at
                    ? ` · ${clockTime(exam.starts_at)}${exam.ends_at ? `–${clockTime(exam.ends_at)}` : ""}`
                    : ""}
                </span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 px-4 pb-5 pt-2 text-[11px] text-dim">
          <GraduationCap className="size-4" aria-hidden="true" />
          No upcoming exams yet.
        </div>
      )}
    </section>
  );
}
