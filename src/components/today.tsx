import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Flame,
  GraduationCap,
  Layers,
  MapPin,
  MessageCircle,
  Sparkles,
  Swords,
  Target,
  Trash2,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { api } from "../lib/api";
import { assessmentLabel } from "../lib/exams";
import { useToast } from "../context/Toast";
import { Badge, Card, cx } from "./ui";
import {
  NextExamContent,
  PeekSwitch,
  useNextExamPeek,
} from "./NextExamPeek";
import { SwipeToDelete } from "./SwipeToDelete";
import {
  RISK_TEXT,
  clockTime,
  longDate,
  pct,
  relativeTime,
  shortDate,
} from "../lib/format";
import type {
  AttendanceMarked,
  Exam,
  TodayBrief,
  TodayItem,
  TodayTone,
  UpdateItem,
  UpdatesPayload,
} from "../lib/types";

const TONE_TEXT: Record<TodayTone, string> = {
  lime: "text-lime",
  amber: "text-amber",
  danger: "text-danger",
  sky: "text-sky",
  muted: "text-muted",
};

function iconFor(kind: string, tone?: string) {
  if (kind === "story") return Sparkles;
  if (kind === "class") return Clock3;
  if (kind === "assignment") return ClipboardList;
  if (kind === "exam") return CalendarCheck2;
  if (kind === "study_streak") return Flame;
  if (kind === "study_goal") return Target;
  if (kind === "study_gap") return Clock3;
  if (kind === "study_exam") return GraduationCap;
  if (kind === "study_social") return Trophy;
  if (kind === "weekly_recap") return Sparkles;
  if (kind === "flashcards" || kind === "study_hard" || kind === "study_preview")
    return Layers;
  if (kind === "drafts") return BookOpen;
  if (kind === "notice") return Bell;
  if (kind === "chat") return MessageCircle;
  if (kind === "attendance") return tone === "danger" ? XCircle : CheckCircle2;
  if (kind === "threshold") return AlertTriangle;
  if (kind === "marks") return ClipboardList;
  if (kind === "timetable") return CalendarDays;
  if (kind === "result") return CalendarCheck2;
  if (kind === "seating") return MapPin;
  if (kind === "auth") return Bell;
  if (kind === "duel") return Swords;
  return CalendarDays;
}

function whenLabel(item: TodayItem): string {
  if (!item.when) return "";
  const date = new Date(item.when);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return clockTime(item.when);
  return `${shortDate(item.when)} · ${clockTime(item.when)}`;
}

function classLead(brief: TodayBrief): {
  eyebrow: string;
  title: string;
  detail: string;
  tone: TodayTone;
  href: string;
} {
  if (brief.exam_day) {
    const label = assessmentLabel(brief.exam_period?.assessment ?? "Exam");
    return {
      eyebrow: `${label} exam day`,
      title: "No classes today",
      detail: brief.exams_today?.length
        ? `${brief.exams_today.length} exam${brief.exams_today.length === 1 ? "" : "s"} today · view exam mode for details`
        : "Classes are suspended for exams.",
      tone: "amber",
      href: "/exam",
    };
  }
  if (brief.current_class) {
    const entry = brief.current_class;
    return {
      eyebrow: "In class now",
      title: entry.subject_name,
      detail: [entry.room || "Room TBA", `${entry.start_time}–${entry.end_time}`]
        .filter(Boolean)
        .join(" · "),
      tone: "lime",
      href: "/timetable",
    };
  }
  if (brief.next_class) {
    const entry = brief.next_class;
    const minutes = entry.minutes_until;
    const when =
      minutes == null
        ? entry.start_time
        : minutes <= 0
          ? "starting now"
          : `in ${minutes} min`;
    return {
      eyebrow: `Next · ${when}`,
      title: entry.subject_name,
      detail: [entry.room || "Room TBA", `${entry.start_time}–${entry.end_time}`]
        .filter(Boolean)
        .join(" · "),
      tone: "sky",
      href: "/timetable",
    };
  }
  if (brief.is_holiday) {
    return {
      eyebrow: "Today",
      title: brief.holiday?.name ?? "No classes",
      detail: brief.holiday?.type === "weekend" ? "Enjoy the weekend." : "Institute holiday.",
      tone: "amber",
      href: "/timetable",
    };
  }
  return {
    eyebrow: "Today",
    title: "No more classes",
    detail: "Your timetable is clear for the rest of the day.",
    tone: "muted",
    href: "/timetable",
  };
}

function Stat({
  icon,
  value,
  label,
  href,
  tone,
}: {
  icon: ReactNode;
  value: number;
  label: string;
  href: string;
  tone: TodayTone;
}) {
  return (
    <Link
      to={href}
      className="flex items-center gap-2.5 rounded-xl border border-line/60 bg-elevated/30 px-3 py-2 transition hover:bg-elevated"
    >
      <span className={cx("flex size-7 items-center justify-center rounded-lg bg-surface", TONE_TEXT[tone])}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight text-ink">{value}</span>
        <span className="block truncate text-[10px] text-dim">{label}</span>
      </span>
    </Link>
  );
}

function AttendanceMarkedCard({
  marked,
  onDismiss,
}: {
  marked: AttendanceMarked;
  onDismiss: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(true);
  const present = marked.status === "present";

  useEffect(() => {
    const markedAt = marked.marked_at
      ? new Date(marked.marked_at).getTime()
      : Date.now();
    const remaining = markedAt + 24 * 60 * 60_000 - Date.now();
    if (remaining <= 0) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(false), remaining);
    return () => window.clearTimeout(timer);
  }, [marked.lecture_id, marked.marked_at]);

  async function dismiss() {
    setBusy(true);
    try {
      await api.post(`/attendance/marked/${marked.lecture_id}/dismiss`);
      setVisible(false);
      onDismiss();
    } catch {
      toast.push("Could not dismiss this update", "error");
    } finally {
      setBusy(false);
    }
  }

  if (!visible) return null;

  return (
    <Card
      className={
        present
          ? "sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-30 border-success-border-strong bg-present-surface shadow-[0_16px_36px_-22px_rgba(0,0,0,0.95)] lg:top-2"
          : "sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-30 border-warning-border-strong bg-absent-surface shadow-[0_16px_36px_-22px_rgba(0,0,0,0.95)] lg:top-2"
      }
    >
      <div className="flex flex-wrap items-start gap-3 px-4 py-3.5">
        <span
          className={
            present
              ? "flex size-9 shrink-0 items-center justify-center rounded-xl border border-lime/30 bg-lime/15 text-lime shadow-[0_0_20px_-8px_var(--color-brand-glow)]"
              : "flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber/30 bg-amber/15 text-amber"
          }
        >
          {present ? (
            <CheckCircle2 className="size-5" />
          ) : (
            <AlertTriangle className="size-5" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">
            {present ? "Marked present" : "Marked absent"}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {marked.subject_name}
            {marked.start_time
              ? ` · ${marked.start_time}${marked.end_time ? `–${marked.end_time}` : ""}`
              : ""}
            {marked.room ? ` · ${marked.room}` : ""}
          </p>
          <p className="mt-1 text-[10px] text-dim">
            {marked.marked_at
              ? `Detected ${relativeTime(marked.marked_at)} · `
              : ""}
            auto-hides after 24 hours.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            to={marked.href}
            className={
              present
                ? "rounded-lg border border-lime/30 bg-lime/10 px-2.5 py-1.5 text-[11px] font-medium text-lime transition hover:bg-lime/20"
                : "rounded-lg border border-amber/30 bg-amber/10 px-2.5 py-1.5 text-[11px] font-medium text-amber transition hover:bg-amber/20"
            }
          >
            View
          </Link>
          <button
            type="button"
            onClick={() => void dismiss()}
            disabled={busy}
            aria-label="Dismiss attendance update"
            className="rounded-lg border border-line bg-surface p-1.5 text-muted transition hover:text-ink disabled:opacity-50"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>
    </Card>
  );
}

function UpdatesCard({
  updates,
  onDismiss,
  onChanged,
}: {
  updates: UpdatesPayload;
  onDismiss: () => void;
  onChanged?: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<Set<string>>(new Set());
  const items = updates.items.filter((item) => !removed.has(item.id));

  async function dismiss() {
    setBusy(true);
    try {
      await api.post("/updates/seen");
      onDismiss();
    } catch {
      toast.push("Could not clear updates", "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: UpdateItem) {
    if (deleting.has(item.id)) return;
    setRemoved((current) => new Set(current).add(item.id));
    setDeleting((current) => new Set(current).add(item.id));
    try {
      await api.del(`/updates/items/${encodeURIComponent(item.id)}`);
      window.dispatchEvent(new Event("pesu:updates-seen"));
      toast.push("Notification deleted", "success");
      onChanged?.();
    } catch {
      setRemoved((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
      toast.push("Could not delete notification", "error");
    } finally {
      setDeleting((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  }

  if (!items.length) return null;

  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <p className="text-sm font-semibold text-ink">Since your last visit</p>
          <Badge tone="sky">{items.length}</Badge>
        </div>
        <div className="flex items-center gap-2">
          {updates.since ? (
            <span className="hidden text-[10px] text-dim sm:inline">
              since {relativeTime(updates.since)}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => void dismiss()}
            disabled={busy}
            className="rounded-lg border border-line bg-surface px-2 py-1 text-[10px] text-muted transition hover:text-ink disabled:opacity-50"
          >
            Done
          </button>
        </div>
      </div>
      <div className="max-h-64 divide-y divide-line/60 overflow-y-auto">
        {items.map((item) => {
          const Icon = iconFor(item.kind, item.tone);
          return (
            <SwipeToDelete
              key={item.id}
              onDelete={() => void remove(item)}
            >
              <div className="flex items-stretch transition hover:bg-elevated/50">
                <Link
                  to={item.href}
                  className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 pr-2"
                >
                  <span
                    className={cx(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg bg-chip",
                      TONE_TEXT[item.tone],
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">
                      {item.title}
                    </span>
                    <span className="block truncate text-[11px] text-dim">
                      {item.subtitle}
                    </span>
                  </span>
                  <span className="shrink-0 text-[9px] text-dim">
                    {item.when ? relativeTime(item.when) : ""}
                  </span>
                </Link>
                <button
                  type="button"
                  aria-label={`Delete notification: ${item.title}`}
                  data-tooltip="Delete notification"
                  onClick={() => void remove(item)}
                  disabled={deleting.has(item.id)}
                  className="tap-target my-1 mr-1 flex shrink-0 items-center justify-center rounded-lg px-2 text-dim transition hover:bg-danger/10 hover:text-danger focus-visible:text-danger disabled:opacity-40"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </SwipeToDelete>
          );
        })}
      </div>
      <p className="border-t border-line/60 px-4 py-2 text-[9px] leading-relaxed text-dim">
        General items are kept for 7 days; assignment alerts stay until 7 days
        after their deadline. Swipe left or use the trash icon to clear one now.
      </p>
    </Card>
  );
}

function BunkPlanCard({
  plan,
  headline,
}: {
  plan: TodayBrief["bunk_plan"];
  headline: string | null;
}) {
  if (!plan.length) return null;
  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-ink">Today’s bunk plan</p>
          <p className="text-[11px] text-dim">
            What today’s remaining classes do to your target
          </p>
        </div>
        <Link to="/attendance" className="text-[11px] text-lime hover:underline">
          Simulate
        </Link>
      </div>
      {headline ? (
        <p className="border-b border-line/50 bg-elevated/30 px-4 py-2.5 text-xs leading-relaxed text-muted">
          {headline}
        </p>
      ) : null}
      <div className="divide-y divide-line/60">
        {plan.map((item) => (
          <div
            key={`${item.subject_code}-${item.start_time}`}
            className="flex items-center gap-3 px-4 py-2.5"
          >
            <span className="w-11 shrink-0 font-mono text-[10px] text-dim">
              {item.start_time}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-ink">
                {item.subject_name}
              </p>
              <p className="truncate text-[10px] text-dim">
                {item.room || "Room TBA"} · miss →{" "}
                <span
                  className={
                    item.safe_to_miss ? "text-lime" : "text-danger"
                  }
                >
                  {item.projected_if_missed.toFixed(1)}%
                </span>
              </p>
            </div>
            <Badge tone={item.safe_to_miss ? "lime" : "danger"}>
              {item.safe_to_miss ? "can miss" : "must attend"}
            </Badge>
          </div>
        ))}
      </div>
    </Card>
  );
}

function AttendanceCheckCard({
  checks,
}: {
  checks: TodayBrief["attendance_check"];
}) {
  if (!checks.length) return null;
  return (
    <Card className="attendance-check-card border-amber/30 bg-amber/[0.05]">
      <div className="flex items-start gap-3 px-4 py-3.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber/30 bg-amber/10 text-amber">
          <AlertTriangle className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">
            Check today’s attendance
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {checks.length} finished class{checks.length === 1 ? "" : "es"} still
            need a portal mark.
          </p>
          <div className="mt-2 space-y-1">
            {checks.map((check) => (
              <Link
                key={`${check.subject_code}-${check.start_time}`}
                to={check.href}
                className="flex items-center justify-between gap-2 rounded-lg border border-line/60 bg-surface/60 px-2.5 py-1.5 text-[11px] transition hover:bg-elevated"
              >
                <span className="min-w-0 truncate text-ink">
                  {check.title}
                  <span className="text-dim">
                    {" "}
                    · ended {check.minutes_since_end} min ago
                  </span>
                </span>
                <span className="shrink-0 text-lime">Check</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

export function TodayPanel({
  brief,
  exams,
  onRefresh,
}: {
  brief: TodayBrief;
  exams?: Exam[];
  onRefresh?: () => void;
}) {
  const lead = classLead(brief);
  const LeadIcon = lead.tone === "lime" ? Clock3 : CalendarDays;
  const overall = brief.attendance.overall;
  const counts = brief.counts;
  const assignments = counts.assignments_today + counts.assignments_overdue;
  const { nextExam, showExam, select, holdHandlers } =
    useNextExamPeek(exams);

  return (
    <div className="space-y-3">
      {brief.attendance_marked ? (
        <AttendanceMarkedCard
          marked={brief.attendance_marked}
          onDismiss={() => {
            window.dispatchEvent(new Event("pesu:updates-seen"));
            onRefresh?.();
          }}
        />
      ) : null}

      <Card className="overflow-hidden">
        <div
          className="today-hero relative border-b border-line/70 bg-gradient-to-br from-lime/[0.08] via-transparent to-sky/[0.06] px-4 py-4 sm:px-5 sm:py-5"
          {...holdHandlers}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <div className="order-2 grid min-w-0 flex-1 sm:order-1">
              <div
                className={cx(
                  "col-start-1 row-start-1 flex min-w-0 items-start gap-3 transition-[opacity,translate] duration-700 ease-in-out motion-reduce:transition-none",
                  showExam
                    ? "pointer-events-none -translate-y-1 opacity-0 select-none"
                    : "translate-y-0 opacity-100",
                )}
                aria-hidden={showExam}
                inert={showExam}
              >
                <span className={cx("mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface sm:size-10", TONE_TEXT[lead.tone])}>
                  <LeadIcon className="size-4.5 sm:size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-dim">{lead.eyebrow}</p>
                  <Link to={lead.href} className="mt-0.5 line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-ink hover:text-lime sm:line-clamp-1 sm:text-xl">
                    {lead.title}
                  </Link>
                  <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
                    <MapPin className="mt-0.5 size-3 shrink-0" />
                    <span className="min-w-0">{lead.detail}</span>
                  </p>
                </div>
              </div>
              {nextExam ? (
                <div
                  className={cx(
                    "col-start-1 row-start-1 flex min-w-0 items-start gap-3 transition-[opacity,translate] duration-700 ease-in-out motion-reduce:transition-none",
                    showExam
                      ? "translate-y-0 opacity-100"
                      : "pointer-events-none translate-y-1 opacity-0 select-none",
                  )}
                  aria-hidden={!showExam}
                  inert={!showExam}
                >
                  <NextExamContent exam={nextExam} examCount={exams?.length} />
                </div>
              ) : null}
            </div>
            <div className="order-1 flex w-full items-center justify-between gap-2 sm:order-2 sm:w-auto sm:shrink-0 sm:flex-col sm:items-end sm:gap-2 sm:text-right">
              <p className="text-[10px] uppercase tracking-[0.16em] text-dim">
                {longDate(brief.date)}
              </p>
              {nextExam ? (
                <PeekSwitch showExam={showExam} onSelect={select} />
              ) : null}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-[1.1fr_1fr]">
          <div className="min-w-0">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-dim">Attendance</p>
                <p className={cx("mt-1 font-mono text-3xl font-semibold leading-none", RISK_TEXT[overall.status])}>
                  {pct(overall.percentage)}
                </p>
              </div>
              <Link to="/attendance" className="inline-flex items-center gap-1 text-[11px] text-lime hover:underline">
                Details <ArrowRight className="size-3" />
              </Link>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">{brief.attendance.message}</p>
            {brief.attendance.risk_subjects.length ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {brief.attendance.risk_subjects.map((subject) => (
                  <Link
                    key={subject.subject_code}
                    to="/attendance"
                    className="rounded-full border border-amber/30 bg-amber/10 px-2 py-0.5 text-[10px] text-amber"
                  >
                    {subject.subject_code} · {pct(subject.percentage)}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
            <Stat icon={<ClipboardList className="size-3.5" />} value={assignments} label="assignments due" href="/assignments" tone={assignments ? "amber" : "muted"} />
            <Stat icon={<Layers className="size-3.5" />} value={counts.flashcards_due} label="cards due" href="/study/review" tone={counts.flashcards_due ? "lime" : "muted"} />
            <Stat icon={<MessageCircle className="size-3.5" />} value={counts.unread_chat} label="unread messages" href="/chat" tone={counts.unread_chat ? "sky" : "muted"} />
            <Stat icon={<Bell className="size-3.5" />} value={counts.notices_today} label="notices today" href="/section" tone={counts.notices_today ? "sky" : "muted"} />
          </div>
        </div>
      </Card>

      {brief.updates?.count > 0 ? (
        <UpdatesCard
          updates={brief.updates}
          onDismiss={() => {
            window.dispatchEvent(new Event("pesu:updates-seen"));
            onRefresh?.();
          }}
          onChanged={onRefresh}
        />
      ) : null}

      <AttendanceCheckCard checks={brief.attendance_check ?? []} />
      <BunkPlanCard
        plan={brief.bunk_plan ?? []}
        headline={brief.bunk_headline ?? null}
      />


      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card className={brief.pulse.length === 0 ? "lg:col-span-2" : undefined}>
          <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">Today’s timeline</p>
              <p className="text-[11px] text-dim">Classes, deadlines and exams</p>
            </div>
            <Link to="/timetable" className="text-[11px] text-lime hover:underline">
              Timetable
            </Link>
          </div>
          {brief.agenda.length === 0 ? (
            <div className="flex items-center gap-2 px-4 py-6 text-xs text-muted">
              <CheckCircle2 className="size-4 text-lime" />
              Nothing scheduled. Enjoy the breathing room.
            </div>
          ) : (
            <div className="divide-y divide-line/60">
              {brief.agenda.map((item) => {
                const Icon = iconFor(item.kind, item.tone);
                return (
                  <Link
                    key={`${item.kind}-${item.title}-${item.when}`}
                    to={item.href}
                    className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-elevated/50"
                  >
                    <span className={cx("flex size-8 shrink-0 items-center justify-center rounded-lg bg-chip", TONE_TEXT[item.tone])}>
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink">{item.title}</span>
                      <span className="block truncate text-[11px] text-dim">{item.subtitle}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[10px] text-dim">{whenLabel(item)}</span>
                      <span className={cx("block text-[9px] uppercase tracking-wide", TONE_TEXT[item.tone])}>
                        {item.kind}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        {brief.pulse.length > 0 ? (
          <Card>
            <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">Also waiting</p>
              <p className="text-[11px] text-dim">Cards, notices and messages</p>
            </div>
            {brief.nothing_urgent ? <Badge tone="lime">All clear</Badge> : <Badge tone="amber">Action</Badge>}
          </div>
          {brief.pulse.length === 0 ? (
            <div className="flex items-center gap-2 px-4 py-6 text-xs text-muted">
              <Sparkles className="size-4 text-lime" />
              Nothing urgent. You are ahead of the day.
            </div>
          ) : (
            <div className="divide-y divide-line/60">
              {brief.pulse.map((item) => {
                const Icon = iconFor(item.kind, item.tone);
                return (
                  <Link
                    key={`${item.kind}-${item.title}`}
                    to={item.href}
                    className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-elevated/50"
                  >
                    <span className={cx("flex size-8 shrink-0 items-center justify-center rounded-lg bg-chip", TONE_TEXT[item.tone])}>
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink">{item.title}</span>
                      <span className="block truncate text-[11px] text-dim">{item.subtitle}</span>
                    </span>
                    <ArrowRight className="size-3.5 shrink-0 text-dim" />
                  </Link>
                );
              })}
            </div>
          )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
