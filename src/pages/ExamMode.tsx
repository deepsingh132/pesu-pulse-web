import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckSquare,
  ChevronRight,
  ExternalLink,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  countdownParts,
  ExamCountdownValue,
} from "../components/NextExamPeek";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
  cx,
} from "../components/ui";
import { Select } from "../components/controls";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { ICS_EXPORT_HREF, googleCalendarUrl } from "../lib/calendar";
import { assessmentLabel } from "../lib/exams";
import { clockTime, longDate, pct, shortDate } from "../lib/format";
import type { Dashboard, Exam, FlashcardSummary } from "../lib/types";
import { useApi } from "../lib/useApi";

interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

const SECONDARY_LINK =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/50";
const PRIMARY_LINK =
  "inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent bg-lime px-3 py-1.5 text-xs font-semibold text-on-primary transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/50";

function examWhen(value: string | null): string {
  if (!value) return "Time TBA";
  return `${shortDate(value)} · ${clockTime(value)}`;
}

function examBlockLabel(exam: Exam): string {
  return exam.room ? `Block - ${exam.room}` : "Block TBA";
}

function examTerminalLabel(exam: Exam, pendingWhenUnknown = false): string {
  if (exam.terminal) return `Terminal ${exam.terminal}`;
  return pendingWhenUnknown && exam.source === "timetable"
    ? "Seating notice pending"
    : "Terminal TBA";
}

function examHeroMeta(exam: Exam): string {
  const parts: string[] = [assessmentLabel(exam.assessment)];
  if (exam.starts_at) {
    const start = clockTime(exam.starts_at);
    const end = exam.ends_at ? clockTime(exam.ends_at) : null;
    parts.push(longDate(exam.starts_at));
    parts.push(end && end !== start ? `${start}–${end}` : start);
  } else {
    parts.push("Time TBA");
  }
  parts.push(examBlockLabel(exam));
  parts.push(examTerminalLabel(exam));
  return parts.join(" · ");
}

export function ExamModePage() {
  const { user } = useAuth();
  const toast = useToast();
  const [now, setNow] = useState(Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [refreshingSeating, setRefreshingSeating] = useState(false);
  const [nearExam, setNearExam] = useState(false);
  const { data, loading, error, refetch } = useApi<Dashboard>("/dashboard", {
    pollMs: nearExam ? 15_000 : 60_000,
  });
  const { data: cards } = useApi<FlashcardSummary>("/flashcards/summary", {
    pollMs: 60_000,
  });

  useEffect(() => {
    const check = () => {
      const current = Date.now();
      setNearExam(
        (data?.exams ?? []).some((exam) => {
          if (!exam.starts_at) return false;
          const start = new Date(exam.starts_at).getTime();
          return (
            Number.isFinite(start) &&
            current >= start - 60 * 60_000 &&
            current <= start + 15 * 60_000
          );
        }),
      );
    };
    check();
    const timer = window.setInterval(check, 30_000);
    return () => window.clearInterval(timer);
  }, [data?.exams]);

  async function refreshSeating() {
    setRefreshingSeating(true);
    try {
      const result = await api.post<{
        ok: boolean;
        throttled: boolean;
        updated: boolean;
        fetched: number;
        retry_after_seconds: number;
      }>("/seating/refresh");
      if (result.throttled) {
        toast.push(
          `Seating was just checked. Try again in ${result.retry_after_seconds}s.`,
          "info",
        );
      } else if (result.updated) {
        toast.push("Seating info updated from PESU Academy.", "success");
      } else {
        toast.push("Seating info is already up to date.", "info");
      }
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not refresh seating.",
        "error",
      );
    } finally {
      setRefreshingSeating(false);
    }
  }

  async function refreshTimetable() {
    setRefreshing(true);
    try {
      const result = await api.post<{
        ok: boolean;
        matched_exams: number;
        message: string;
      }>("/exams/refresh");
      toast.push(
        result.message || "Exam timetable refreshed.",
        result.matched_exams ? "success" : "info",
      );
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not refresh the exam timetable.",
        "error",
      );
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const exams = useMemo(
    () =>
      (data?.exams ?? []).slice().sort((a, b) => {
        const left = a.starts_at ? new Date(a.starts_at).getTime() : Infinity;
        const right = b.starts_at ? new Date(b.starts_at).getTime() : Infinity;
        return left - right;
      }),
    [data],
  );
  const next = exams.find((exam) => {
    if (!exam.starts_at) return false;
    const start = new Date(exam.starts_at).getTime();
    const end = exam.ends_at ? new Date(exam.ends_at).getTime() : start;
    return end >= now;
  });
  const weakSubjects = (data?.subjects ?? [])
    .filter((subject) => subject.percentage < subject.target_pct)
    .sort((a, b) => a.percentage - b.percentage)
    .slice(0, 4);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <Skeleton className="h-60 w-full rounded-2xl" />
          <Skeleton className="h-60 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <ErrorState
          title="Could not load exam mode"
          body={error}
          onRetry={() => void refetch()}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink sm:text-[30px]">
            Exam mode
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted sm:text-sm">
            Countdown, seating, question banks and a short study plan in one
            place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refreshTimetable()}
            loading={refreshing}
            className="gap-1.5"
          >
            <RefreshCw className="size-3.5" />
            Refresh timetable
          </Button>
          <a href={ICS_EXPORT_HREF} download className={SECONDARY_LINK}>
            <CalendarPlus className="size-3.5" aria-hidden="true" />
            Add to calendar
          </a>
          <a
            href="https://www.pesuacademy.com/Academy/s/studentProfilePESU"
            target="_blank"
            rel="noreferrer"
            aria-label="Hall ticket / portal"
            className={SECONDARY_LINK}
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Hall ticket / portal</span>
          </a>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card className="overflow-hidden">
          <div className="relative bg-gradient-to-br from-amber/[0.14] via-transparent to-lime/[0.05] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber">
                {next ? "Next exam" : "No upcoming exam"}
              </p>
              {next ? (
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber">
                  {assessmentLabel(next.assessment)}
                </span>
              ) : null}
            </div>
            <h2 className="mt-1 text-base font-bold leading-tight tracking-tight text-ink sm:text-2xl">
              {next ? next.subject_name : "Nothing scheduled"}
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted sm:text-xs">
              {next
                ? examHeroMeta(next)
                : data?.link.linked
                  ? "ISA timetables load automatically from PESU announcements."
                  : "Link PESU Academy to load your ISA timetable and countdown."}
            </p>
            {next ? (
              <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-x-2 gap-y-1">
                  <ExamCountdownValue
                    startsAt={next.starts_at}
                    now={now}
                    className="text-[28px] font-bold leading-none text-lime sm:text-[34px]"
                    secondsClassName="text-sm font-semibold text-lime sm:text-base"
                  />
                  <span className="pb-0.5 text-[10px] uppercase tracking-wider text-dim">
                    {countdownParts(next.starts_at, now).caption || "to start"}
                  </span>
                </div>
                <a
                  href={googleCalendarUrl({
                    title: `${next.subject_name} · ${assessmentLabel(
                      next.assessment,
                    )}`,
                    start: next.starts_at ?? new Date().toISOString(),
                    end: next.ends_at,
                    details: `${assessmentLabel(
                      next.assessment,
                    )} · ${examBlockLabel(next)} · ${examTerminalLabel(next)}`,
                    location: next.room
                      ? `${examBlockLabel(next)}${
                          next.terminal
                            ? `, ${examTerminalLabel(next)}`
                            : ""
                        }`
                      : "",
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className={SECONDARY_LINK}
                >
                  Google Calendar
                </a>
              </div>
            ) : null}
          </div>
          <div className="grid grid-cols-4 divide-x divide-line/70 border-t border-line/70">
            <ExamStat
              label="Scheduled exams"
              shortLabel="Exams"
              value={`${exams.length}`}
            />
            <ExamStat
              label="Cards due"
              shortLabel="Cards"
              value={`${cards?.due ?? 0}`}
              tone="lime"
            />
            <ExamStat
              label="At-risk subjects"
              shortLabel="At risk"
              value={`${weakSubjects.length}`}
              tone="danger"
            />
            <ExamStat
              label="Decks"
              shortLabel="Decks"
              value={`${cards?.decks ?? 0}`}
            />
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader
            title="Study plan"
            subtitle="Short, targeted and based on what is already due"
            icon={<BookOpen className="size-4 text-lime" />}
          />
          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-lime/25 bg-lime/[0.06] p-3 sm:p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">
                  {cards?.due
                    ? `Review ${Math.min(cards.due, 20)} cards`
                    : "No cards due right now"}
                </p>
                <p className="mt-0.5 text-[11px] text-dim">
                  {cards?.due
                    ? "A 10–15 minute session is enough."
                    : "New reviews will appear when they are due."}
                </p>
              </div>
              {cards?.due ? (
                <Link
                  to="/study/review"
                  aria-label="Start review"
                  className={PRIMARY_LINK}
                >
                  <Play className="size-3.5 fill-current" aria-hidden="true" />
                  <span className="sm:hidden">Start</span>
                  <span className="hidden sm:inline">Start review</span>
                </Link>
              ) : (
                <Button
                  size="sm"
                  disabled
                  aria-label="Start review"
                  className="shrink-0 gap-1.5"
                >
                  <Play className="size-3.5 fill-current" />
                  <span className="sm:hidden">Start</span>
                  <span className="hidden sm:inline">Start review</span>
                </Button>
              )}
            </div>

            <div className="flex-1">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
                  Weak subjects
                </p>
                {weakSubjects.length > 0 ? (
                  <span className="rounded-full border border-danger/30 bg-danger/10 px-2 py-0.5 text-[10px] font-medium text-danger">
                    {weakSubjects.length} below target
                  </span>
                ) : null}
              </div>
              {weakSubjects.length ? (
                <div className="space-y-1.5">
                  {weakSubjects.map((subject) => (
                    <Link
                      key={subject.subject_code}
                      to={`/attendance?subject=${subject.subject_code}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-elevated/40 px-3 py-2.5 text-[13px] transition hover:border-danger/30 hover:bg-elevated"
                    >
                      <span className="min-w-0 truncate text-ink">
                        {subject.subject_name}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-danger">
                        {pct(subject.percentage)}
                        <ChevronRight
                          className="size-3.5 text-dim"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-line bg-elevated/40 px-3 py-2.5 text-[11px] text-muted">
                  Every subject is at or above your target. Keep the buffer.
                </p>
              )}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 px-4 py-4 sm:px-5">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-amber">
              <CalendarClock className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold leading-tight text-ink">
                Exam schedule &amp; seating
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                ISA timetables and seating info update on every sync — still
                confirm your block and terminal on the official portal or hall
                ticket.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshSeating()}
              loading={refreshingSeating}
              className="gap-1.5"
            >
              <RefreshCw className="size-3.5" />
              Refresh seating
            </Button>
            {exams.length > 0 ? (
              <Badge tone="muted" className="shrink-0">
                {exams.length}
                <span className="hidden sm:inline">
                  &nbsp;{exams.length === 1 ? "exam" : "exams"}
                </span>
              </Badge>
            ) : null}
          </div>
        </div>
        {exams.length === 0 ? (
          <EmptyState
            title="No upcoming exams"
            body={
              data?.link.linked
                ? "ISA timetables load automatically from PESU Academy announcements. Use Refresh timetable to check now."
                : "Link PESU Academy to load your ISA timetable and seating notices."
            }
            action={
              data?.link.linked ? (
                <Button
                  variant="secondary"
                  onClick={() => void refreshTimetable()}
                  loading={refreshing}
                >
                  <RefreshCw className="size-3.5" /> Refresh timetable
                </Button>
              ) : (
                <Link to="/settings" className={SECONDARY_LINK}>
                  Link PESU Academy
                </Link>
              )
            }
          />
        ) : (
          <div className="divide-y divide-line/60">
            {exams.map((exam) => {
              const block = examBlockLabel(exam);
              const terminal = examTerminalLabel(exam, true);
              const sourceNote =
                exam.source === "timetable" && exam.source_title
                  ? `From PESU announcement: ${exam.source_title}${
                      exam.source_date ? ` · ${exam.source_date}` : ""
                    }`
                  : undefined;
              return (
                <div
                  key={`${exam.subject_code}-${exam.assessment}-${exam.starts_at}`}
                  className="flex items-start gap-3 px-4 py-3.5 sm:items-center sm:px-5"
                  data-tooltip={sourceNote} data-tooltip-variant="rich"
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber/25 bg-amber/10 text-amber sm:mt-0">
                    <CalendarClock className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold leading-snug text-ink sm:truncate sm:text-sm">
                      {exam.subject_name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-dim">
                      {exam.subject_code} · {assessmentLabel(exam.assessment)} ·{" "}
                      {examWhen(exam.starts_at)}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted sm:hidden">
                      {block} · {terminal}
                    </p>
                    {sourceNote ? (
                      <span className="sr-only">{sourceNote}</span>
                    ) : null}
                  </div>
                  <div className="hidden shrink-0 text-right sm:block">
                    <p className="font-mono text-xs font-medium text-ink">
                      {block}
                    </p>
                    <p className="mt-0.5 text-[11px] text-dim">{terminal}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <SyllabusChecklist
          userId={user?.id ?? "anon"}
          subjects={(data?.subjects ?? []).map((subject) => ({
            code: subject.subject_code,
            name: subject.subject_name,
          }))}
        />

        <Card className="flex flex-col">
          <CardHeader
            title="Previous papers"
            subtitle="Question banks, Q&A and MCQs live in materials"
            icon={<BookOpen className="size-4 text-sky" />}
          />
          <div className="flex flex-1 flex-col justify-between gap-4 p-4">
            <p className="text-xs leading-relaxed text-muted">
              Open a subject, then a unit and class. Use{" "}
              <b className="font-semibold text-ink">QB</b> for question banks,{" "}
              <b className="font-semibold text-ink">Q&amp;A</b> for worked
              answers and <b className="font-semibold text-ink">MCQs</b> for a
              quick self-test.
            </p>
            <div className="flex sm:justify-end">
              <Link to="/materials" className={SECONDARY_LINK}>
                Open materials <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Card>
      </div>

      <p className="pb-1 text-[11px] leading-relaxed text-dim">
        Seating info is refreshed from PESU Academy on every sync. Always
        confirm your block and terminal on the official portal or hall ticket
        before the exam.
      </p>
    </div>
  );
}

function ExamStat({
  label,
  shortLabel,
  value,
  tone = "default",
}: {
  label: string;
  shortLabel?: string;
  value: string;
  tone?: "default" | "lime" | "danger";
}) {
  const valueTone =
    tone === "lime"
      ? "text-lime"
      : tone === "danger"
        ? "text-danger"
        : "text-ink";
  return (
    <div className="min-w-0 bg-surface px-3 py-3 sm:px-4">
      <p className="text-[9px] font-medium uppercase tracking-[0.12em] text-dim sm:text-[10px]">
        <span className="sm:hidden">{shortLabel ?? label}</span>
        <span className="hidden sm:inline">{label}</span>
      </p>
      <p
        className={cx(
          "mt-1 font-mono text-lg font-semibold leading-none sm:text-xl",
          valueTone,
        )}
      >
        {value}
      </p>
    </div>
  );
}

function SyllabusChecklist({
  userId,
  subjects,
}: {
  userId: number | string;
  subjects: { code: string; name: string }[];
}) {
  const [subject, setSubject] = useState(subjects[0]?.code ?? "");
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [text, setText] = useState("");

  const storageKey = (code: string) =>
    `pesu-pulse-syllabus:${userId}:${code}`;

  useEffect(() => {
    if (!subject && subjects[0]) setSubject(subjects[0].code);
  }, [subject, subjects]);

  useEffect(() => {
    if (!subject) {
      setItems([]);
      return;
    }
    try {
      const raw = window.localStorage.getItem(storageKey(subject));
      setItems(raw ? (JSON.parse(raw) as ChecklistItem[]) : []);
    } catch {
      setItems([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, userId]);

  function persist(next: ChecklistItem[]) {
    setItems(next);
    try {
      window.localStorage.setItem(storageKey(subject), JSON.stringify(next));
    } catch {
      /* private mode */
    }
  }

  function add() {
    const value = text.trim();
    if (!value || !subject) return;
    persist([
      ...items,
      {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        text: value,
        done: false,
      },
    ]);
    setText("");
  }

  const done = items.filter((item) => item.done).length;
  const selected = subjects.find((item) => item.code === subject);

  return (
    <Card className="flex flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-line/70 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-lime">
            <CheckSquare className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold leading-tight text-ink">
              Syllabus checklist
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              A private checklist stored on this device
            </p>
          </div>
        </div>
        <Badge
          tone={items.length > 0 ? "lime" : "muted"}
          className="shrink-0"
        >
          {done}/{items.length}
        </Badge>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {subjects.length === 0 ? (
          <p className="text-xs text-muted">Link your PESU account first.</p>
        ) : (
          <>
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <Select
                ariaLabel="Syllabus subject"
                hideLabel
                dense
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                sheetTitle="Syllabus subject"
                sheetSubtitle="Choose a subject for the exam checklist"
                className="w-full min-w-0 sm:max-w-xs"
              >
                {subjects.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </Select>
              {selected ? (
                <p className="text-[11px] text-dim">
                  {done}/{items.length} topics checked for {selected.name}
                </p>
              ) : null}
            </div>

            {items.length === 0 ? (
              <p className="rounded-xl border border-line bg-elevated/40 px-3 py-3 text-xs text-muted">
                Add the units or topics you need to revise. This checklist is
                local to this device.
              </p>
            ) : (
              <div className="flex-1 space-y-1.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2.5 rounded-xl border border-line/60 bg-elevated/40 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        persist(
                          items.map((row) =>
                            row.id === item.id
                              ? { ...row, done: !row.done }
                              : row,
                          ),
                        )
                      }
                      className={cx(
                        "grid size-4 shrink-0 place-items-center rounded-full border transition",
                        item.done
                          ? "border-lime/60 bg-lime/15 text-lime"
                          : "border-line text-transparent hover:border-lime/40",
                      )}
                      aria-label={
                        item.done ? "Mark incomplete" : "Mark complete"
                      }
                    >
                      <Check className="size-2.5" />
                    </button>
                    <span
                      className={cx(
                        "min-w-0 flex-1 text-xs leading-snug",
                        item.done ? "text-dim line-through" : "text-ink",
                      )}
                    >
                      {item.text}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        persist(items.filter((row) => row.id !== item.id))
                      }
                      className="rounded p-1 text-dim transition hover:bg-elevated hover:text-danger"
                      aria-label="Remove item"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                aria-label="Add a syllabus topic"
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    add();
                  }
                }}
                placeholder="Add a topic, unit or syllabus item…"
                className="min-w-0 flex-1 rounded-xl border border-line bg-elevated px-3 py-2.5 text-xs text-ink placeholder:text-dim outline-none focus:border-lime/60"
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={add}
                disabled={!text.trim()}
                className="shrink-0 gap-1.5"
              >
                <Plus className="size-3.5" />
                Add
              </Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
