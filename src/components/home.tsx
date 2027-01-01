import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Bot,
  Briefcase,
  CalendarDays,
  Clock3,
  Download,
  FileText,
  GraduationCap,
  MapPin,
  Sparkles,
  Swords,
} from "lucide-react";
import { Link } from "react-router-dom";

import type {
  Dashboard,
  Exam,
  FlashcardSummary,
  HomeDiscoverySuggestion,
  Subject,
  TodayBrief,
} from "../lib/types";
import { assessmentLabel } from "../lib/exams";
import {
  discoveryCardKey,
  type HomeDiscoveryFeatureKey,
} from "../lib/featureUsage";
import { RISK_COLOR, clockTime, pct, shortDate } from "../lib/format";
import {
  NextExamContent,
  PeekSwitch,
  useNextExamPeek,
} from "./NextExamPeek";
import { ProgressBar, cx } from "./ui";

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

type HeroTone = "lime" | "amber";
type HeroIcon = "class" | "exam" | "day";

interface HeroLead {
  eyebrow: string;
  title: string;
  detail: string;
  href: string;
  tone: HeroTone;
  icon: HeroIcon;
}

function examRoomTerminal(exam: Exam): string {
  return [
    exam.room ? `Block - ${exam.room}` : "Block TBA",
    exam.terminal
      ? `Terminal ${exam.terminal}`
      : exam.source === "timetable"
        ? "Seating pending"
        : "Terminal TBA",
  ].join(" · ");
}

function examTimeRange(exam: Exam): string {
  if (!exam.starts_at) return "Time TBA";
  const start = clockTime(exam.starts_at);
  const end = exam.ends_at ? clockTime(exam.ends_at) : "";
  return end && end !== start ? `${start}–${end}` : start;
}

function examStatus(exam: Exam, now: number): "upcoming" | "ongoing" | "ended" {
  if (!exam.starts_at) return "upcoming";
  const start = new Date(exam.starts_at).getTime();
  if (!Number.isFinite(start)) return "upcoming";
  const end = exam.ends_at ? new Date(exam.ends_at).getTime() : start;
  if (Number.isFinite(end) && now > end) return "ended";
  if (now >= start) return "ongoing";
  return "upcoming";
}

function examDayLead(data: Dashboard): HeroLead | null {
  const today = data.today;
  if (!today.exam_day) return null;
  const periodLabel = assessmentLabel(today.exam_period?.assessment ?? "Exam");
  const examsToday = today.exams_today ?? [];
  const now = Date.now();
  const current = examsToday.find(
    (exam) => examStatus(exam, now) === "ongoing",
  );
  const upcoming = examsToday.find(
    (exam) => examStatus(exam, now) === "upcoming",
  );
  if (current) {
    return {
      eyebrow: `EXAM IN PROGRESS · ${examTimeRange(current)}`,
      title: current.subject_name,
      detail: [
        examRoomTerminal(current),
        current.ends_at ? `ends ${clockTime(current.ends_at)}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/exam",
      tone: "amber",
      icon: "exam",
    };
  }
  if (upcoming) {
    const start = upcoming.starts_at
      ? new Date(upcoming.starts_at).getTime()
      : NaN;
    const minutes = Number.isFinite(start)
      ? Math.max(0, Math.ceil((start - now) / 60_000))
      : null;
    const relative = relativeMinutes(minutes);
    return {
      eyebrow: `EXAM TODAY · ${examTimeRange(upcoming)}`,
      title: upcoming.subject_name,
      detail: [
        examRoomTerminal(upcoming),
        relative
          ? relative
              .replace(/^in /, "Starts in ")
              .replace(/^starting now$/, "Starting now")
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/exam",
      tone: "amber",
      icon: "exam",
    };
  }
  const next = data.exams[0];
  return {
    eyebrow: `${periodLabel} EXAM DAY`,
    title: "No classes today",
    detail: next?.starts_at
      ? `Classes suspended · Next: ${next.subject_name} · ${shortDate(next.starts_at)} · ${clockTime(next.starts_at)}`
      : "Classes are suspended for exams today",
    href: "/exam",
    tone: "amber",
    icon: "exam",
  };
}

function heroLead(
  brief: TodayBrief | null | undefined,
  data: Dashboard,
): HeroLead {
  const examLead = examDayLead(data);
  if (examLead) return examLead;
  if (brief?.current_class) {
    const entry = brief.current_class;
    return {
      eyebrow: `IN CLASS NOW · ${timeRange(entry.start_time, entry.end_time)}`,
      title: entry.subject_name,
      detail: [entry.room || "Room TBA", "ends " + formatTime12(entry.end_time)]
        .filter(Boolean)
        .join(" · "),
      href: "/timetable",
      tone: "lime",
      icon: "class",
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
      tone: "lime",
      icon: "class",
    };
  }
  if (data.today.is_holiday) {
    return {
      eyebrow: "TODAY",
      title: data.today.holiday?.name ?? "No classes today",
      detail: "Enjoy the day off",
      href: "/timetable",
      tone: "lime",
      icon: "day",
    };
  }
  const current = data.today.classes.find((entry) => entry.status === "ongoing");
  if (current) {
    return {
      eyebrow: `IN CLASS NOW · ${timeRange(current.start_time, current.end_time)}`,
      title: current.subject_name,
      detail: [current.room || "Room TBA", "ends " + formatTime12(current.end_time)].join(" · "),
      href: "/timetable",
      tone: "lime",
      icon: "class",
    };
  }
  const upcoming = data.today.classes.find((entry) => entry.status === "upcoming");
  if (upcoming) {
    return {
      eyebrow: `NEXT CLASS · ${timeRange(upcoming.start_time, upcoming.end_time)}`,
      title: upcoming.subject_name,
      detail: upcoming.room || "Room TBA",
      href: "/timetable",
      tone: "lime",
      icon: "class",
    };
  }
  return {
    eyebrow: "TODAY",
    title: "No classes left today",
    detail: "Check your timetable for the rest of the week",
    href: "/timetable",
    tone: "lime",
    icon: "day",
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
    lead.icon === "exam"
      ? GraduationCap
      : lead.icon === "class"
        ? Clock3
        : CalendarDays;
  const accentText = lead.tone === "amber" ? "text-amber" : "text-lime";
  const accentDot = lead.tone === "amber" ? "bg-amber" : "bg-lime";
  const accentBadge =
    lead.tone === "amber"
      ? "bg-amber/10 text-amber"
      : "bg-lime/10 text-lime";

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
              <p
                className={cx(
                  "flex items-center gap-1.5 text-[10px] font-semibold uppercase leading-4 tracking-[0.08em]",
                  accentText,
                )}
              >
                <span
                  className={cx("size-1.5 rounded-full", accentDot)}
                  aria-hidden="true"
                />
                {lead.eyebrow}
              </p>
              {nextExam ? (
                <PeekSwitch showExam={showExam} onSelect={select} className="sm:hidden" />
              ) : null}
            </div>
            <div className="mt-2 flex items-start gap-3">
              <span
                className={cx(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  accentBadge,
                )}
              >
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
  const examDay = Boolean(data.today.exam_day);
  const examPeriodLabel = assessmentLabel(
    data.today.exam_period?.assessment ?? "Exam",
  );
  const examsToday = data.today.exams_today ?? [];
  const now = Date.now();
  const nextExam = data.exams[0];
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
            {examDay
              ? `${examPeriodLabel} exam day · classes suspended`
              : "Classes & bunk plan"}
          </p>
        </div>
        <Link
          to={examDay ? "/exam" : "/timetable"}
          className="inline-flex items-center gap-1 text-[11px] font-semibold leading-4 text-lime hover:underline"
        >
          {examDay ? "Exam mode" : "Timetable"}{" "}
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>
      {!examDay && headline ? (
        <p className="border-t border-line/70 px-4 py-2.5 text-[11px] leading-4 text-muted sm:px-5">
          {headline}
        </p>
      ) : null}
      {examDay ? (
        examsToday.length ? (
          <div className="flex flex-1 flex-col border-t border-line/70">
            <div className="divide-y divide-line/60">
              {examsToday.map((exam, index) => {
                const status = examStatus(exam, now);
                return (
                  <Link
                    key={`${exam.subject_code}-${exam.starts_at ?? index}`}
                    to="/exam"
                    className="flex items-center gap-3 px-4 py-3 transition hover:bg-elevated/40 sm:px-5"
                  >
                    <div className="w-11 shrink-0 font-mono text-[11px] leading-4 text-ink">
                      <p>{exam.starts_at ? clockTime(exam.starts_at) : "TBA"}</p>
                      <p className="text-dim">
                        {exam.ends_at ? clockTime(exam.ends_at) : ""}
                      </p>
                    </div>
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-amber/25 bg-amber/10 text-amber">
                      <GraduationCap className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-semibold leading-4 text-ink">
                        {exam.subject_name}
                      </p>
                      <p className="truncate text-[10px] leading-[14px] text-dim">
                        {assessmentLabel(exam.assessment)} ·{" "}
                        {examRoomTerminal(exam)}
                      </p>
                    </div>
                    <span
                      className={cx(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium leading-[14px]",
                        status === "ended"
                          ? "bg-elevated text-dim"
                          : status === "ongoing"
                            ? "bg-amber/15 text-amber"
                            : "bg-lime/10 text-lime",
                      )}
                    >
                      {status === "ended"
                        ? "Done"
                        : status === "ongoing"
                          ? "Now"
                          : "Next"}
                    </span>
                  </Link>
                );
              })}
            </div>
            <p className="mt-auto border-t border-line/70 px-4 py-2.5 text-[10px] leading-4 text-dim sm:px-5">
              No classes today — {examPeriodLabel} exams are on. Tap an exam
              for full details.
            </p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 border-t border-line/70 px-4 py-7 text-center">
            <GraduationCap className="size-4 text-amber" aria-hidden="true" />
            <p className="text-[12px] font-medium text-ink">
              No classes today
            </p>
            <p className="max-w-sm text-[10px] leading-4 text-dim">
              Classes are suspended for {examPeriodLabel} exams.
              {nextExam?.starts_at
                ? ` Next: ${nextExam.subject_name} · ${shortDate(nextExam.starts_at)} · ${clockTime(nextExam.starts_at)}.`
                : ""}
            </p>
          </div>
        )
      ) : plan.length ? (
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

export function HomeExamsCard({ exams }: { exams: Exam[] }) {
  if (!exams.length) return null;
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
    </section>
  );
}

const HOME_DISCOVERY_CARDS: Record<
  HomeDiscoveryFeatureKey,
  {
    title: string;
    body: string;
    href: string;
    cta: string;
    icon: LucideIcon;
  }
> = {
  study_buddy: {
    title: "Sit a full ISA before the real one",
    body: "A 40-mark mock paper from your decks, with instant scoring and model answers.",
    href: "/study-buddy",
    cta: "Open Study Buddy",
    icon: GraduationCap,
  },
  pulse_duel: {
    title: "Turn flashcards into a quick duel",
    body: "Challenge a friend or play Solo-dolo with timed rounds from your decks.",
    href: "/duels",
    cta: "Open Pulse Duel",
    icon: Swords,
  },
  ai_tutor: {
    title: "Ask AI about your own pages",
    body: "Cited answers from your PDFs and decks — optional and off by default.",
    href: "/ai-tutor",
    cta: "Open AI Tutor",
    icon: Bot,
  },
  syllabus: {
    title: "Turn the syllabus into a checklist",
    body: "Break each subject into topics you can tick off before the exam.",
    href: "/exam",
    cta: "Open Exam Mode",
    icon: BookOpenCheck,
  },
  material_downloads: {
    title: "Take your slides offline",
    body: "Download slides, notes and question banks for low-signal study sessions.",
    href: "/materials",
    cta: "Open materials",
    icon: Download,
  },
  placement_tales: {
    title: "See how seniors actually got placed",
    body: "Real interview rounds, roles and tips from the PESU Placement Tales archive.",
    href: "/placements",
    cta: "Read stories",
    icon: Briefcase,
  },
  esa_papers: {
    title: "Practise with real ESA papers",
    body: "Previous end-semester papers by subject and year from the PES-ESA archive.",
    href: "/study/esa-papers",
    cta: "Browse papers",
    icon: FileText,
  },
};

function discoveryReason(card: HomeDiscoverySuggestion): string {
  if (card.reason_code === "stale" && card.days_since_used != null) {
    return card.days_since_used === 1
      ? "Last opened yesterday"
      : `Last opened ${card.days_since_used} days ago`;
  }
  return "You haven't tried this yet";
}

export function HomeDiscoveryCard({
  card,
}: {
  card: HomeDiscoverySuggestion | null | undefined;
}) {
  const key = discoveryCardKey(card);
  if (!card || !key) return null;
  const meta = HOME_DISCOVERY_CARDS[key];
  const Icon = meta.icon;
  return (
    <section
      className="overflow-hidden rounded-[14px] border border-line bg-surface"
      aria-label="Suggested feature"
      data-discovery-feature={key}
    >
      <div className="flex items-start gap-2.5 px-4 pb-2.5 pt-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-lime/20 bg-lime/10 text-lime">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
            Suggested for you
          </p>
          <h2 className="mt-1 text-[14px] font-semibold leading-[18px] text-ink">
            {meta.title}
          </h2>
        </div>
      </div>
      <div className="px-4 pb-4">
        <p className="text-[11px] leading-4 text-muted">{meta.body}</p>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <p className="flex min-w-0 items-center gap-1.5 text-[10px] leading-[14px] text-dim">
            <Sparkles className="size-3 shrink-0 text-lime" aria-hidden="true" />
            <span className="truncate">{discoveryReason(card)}</span>
          </p>
          <Link
            to={meta.href}
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold leading-4 text-lime hover:underline"
          >
            {meta.cta} <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
