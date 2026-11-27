import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  CheckSquare,
  ExternalLink,
  GraduationCap,
  MapPin,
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
  Skeleton,
} from "../components/ui";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { ICS_EXPORT_HREF, googleCalendarUrl } from "../lib/calendar";
import { clockTime, pct, shortDate } from "../lib/format";
import type { Dashboard, FlashcardSummary } from "../lib/types";
import { useApi } from "../lib/useApi";

interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

function examWhen(value: string | null): string {
  if (!value) return "Time TBA";
  return `${shortDate(value)} · ${clockTime(value)}`;
}

export function ExamModePage() {
  const { user } = useAuth();
  const toast = useToast();
  const [now, setNow] = useState(Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const { data, loading, refetch } = useApi<Dashboard>("/dashboard", {
    pollMs: 60_000,
  });
  const { data: cards } = useApi<FlashcardSummary>("/flashcards/summary", {
    pollMs: 60_000,
  });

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
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-dim">
            Exam mode
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <GraduationCap className="size-6 text-lime" />
            Exam mode
          </h1>
          <p className="mt-1 text-sm text-muted">
            Countdown, seating, hall ticket, question banks and a short study plan
            in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refreshTimetable()}
            loading={refreshing}
          >
            <RefreshCw className="size-3.5" />
            Refresh timetable
          </Button>
          <a href={ICS_EXPORT_HREF} download>
            <Button variant="secondary" size="sm">
              Add to calendar
            </Button>
          </a>
          <a
            href="https://www.pesuacademy.com/Academy/s/studentProfilePESU"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-sky hover:underline"
          >
            Hall ticket / portal
            <ExternalLink className="size-3" />
          </a>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Card className="overflow-hidden">
          <div className="relative bg-gradient-to-br from-amber/[0.12] via-transparent to-lime/[0.06] p-5">
            <p className="text-[10px] uppercase tracking-[0.18em] text-amber">
              {next ? "Next exam" : "No upcoming exam"}
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-ink">
              {next ? next.subject_name : "Nothing scheduled"}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {next
                ? `${next.assessment || "Assessment"} · ${examWhen(next.starts_at)}`
                : data?.link.linked
                  ? "ISA timetables load automatically from PESU announcements."
                  : "Link PESU Academy to load your ISA timetable and countdown."}
            </p>
            {next ? (
              <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                <div className="flex items-end gap-3">
                  <ExamCountdownValue
                    startsAt={next.starts_at}
                    now={now}
                    className="text-3xl font-semibold text-lime"
                    secondsClassName="text-sm text-lime"
                  />
                  <span className="pb-1 text-[10px] uppercase tracking-wider text-dim">
                    {countdownParts(next.starts_at, now).caption || "to start"}
                  </span>
                </div>
                <a
                  href={googleCalendarUrl({
                    title: `${next.subject_name} · ${next.assessment || "Exam"}`,
                    start: next.starts_at ?? new Date().toISOString(),
                    end: next.ends_at,
                    details: `${next.assessment || "Assessment"} · ${
                      next.room
                        ? `${next.room}${next.terminal ? ` · ${next.terminal}` : ""}`
                        : "Room and terminal TBA"
                    }`,
                    location: next.room || "",
                  })}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button size="sm" variant="secondary">
                    Google Calendar
                  </Button>
                </a>
              </div>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-px bg-line/60 sm:grid-cols-4">
            <ExamStat
              label="Scheduled exams"
              value={`${exams.length}`}
              icon={<MapPin className="size-3.5" />}
            />
            <ExamStat
              label="Cards due"
              value={`${cards?.due ?? 0}`}
              icon={<BookOpen className="size-3.5" />}
            />
            <ExamStat
              label="At-risk subjects"
              value={`${weakSubjects.length}`}
              icon={<CheckSquare className="size-3.5" />}
            />
            <ExamStat
              label="Decks"
              value={`${cards?.decks ?? 0}`}
              icon={<GraduationCap className="size-3.5" />}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Study plan"
            subtitle="Short, targeted and based on what is already due"
            icon={<BookOpen className="size-4" />}
          />
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-lime/25 bg-lime/[0.06] p-3">
              <div>
                <p className="text-sm font-medium text-ink">
                  {cards?.due
                    ? `Review ${Math.min(cards.due, 20)} cards`
                    : "No cards due right now"}
                </p>
                <p className="text-[11px] text-dim">
                  {cards?.due
                    ? "A 10–15 minute session is enough."
                    : "New reviews will appear when they are due."}
                </p>
              </div>
              {cards?.due ? (
                <Link to="/study/review">
                  <Button size="sm">
                    Start review <ArrowRight className="size-3.5" />
                  </Button>
                </Link>
              ) : (
                <Button size="sm" disabled>
                  Start review <ArrowRight className="size-3.5" />
                </Button>
              )}
            </div>

            <div>
              <p className="mb-2 text-[10px] uppercase tracking-wider text-dim">
                Weak subjects
              </p>
              {weakSubjects.length ? (
                <div className="space-y-1.5">
                  {weakSubjects.map((subject) => (
                    <Link
                      key={subject.subject_code}
                      to={`/attendance?subject=${subject.subject_code}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-line/60 px-3 py-2 text-xs transition hover:bg-elevated"
                    >
                      <span className="min-w-0 truncate text-ink">
                        {subject.subject_name}
                      </span>
                      <span className="shrink-0 text-danger">
                        {pct(subject.percentage)}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-line bg-elevated/40 px-3 py-2 text-[11px] text-muted">
                  Every subject is at or above your target. Keep the buffer.
                </p>
              )}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Exam schedule and seating"
          subtitle="ISA timetables from PESU announcements, plus published rooms and terminals"
          icon={<MapPin className="size-4" />}
        />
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
                <Link to="/settings">
                  <Button variant="secondary">Link PESU Academy</Button>
                </Link>
              )
            }
          />
        ) : (
          <div className="divide-y divide-line/60">
            {exams.map((exam) => (
              <div
                key={`${exam.subject_code}-${exam.assessment}-${exam.starts_at}`}
                className="flex flex-wrap items-center gap-3 px-5 py-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber/25 bg-amber/10 text-amber">
                  <CalendarClock className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {exam.subject_name}
                  </p>
                  <p className="truncate text-[11px] text-dim">
                    {exam.subject_code} · {exam.assessment || "Assessment"} ·{" "}
                    {examWhen(exam.starts_at)}
                  </p>
                  {exam.source === "timetable" && exam.source_title ? (
                    <p className="mt-0.5 truncate text-[10px] text-dim">
                      From PESU announcement: {exam.source_title}
                      {exam.source_date ? ` · ${exam.source_date}` : ""}
                    </p>
                  ) : null}
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs text-ink">
                    {exam.room || "Room TBA"}
                  </p>
                  <p className="text-[10px] text-dim">
                    {exam.terminal ||
                      (exam.source === "timetable"
                        ? "Seating notice pending"
                        : "Terminal TBA")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <SyllabusChecklist
        userId={user?.id ?? "anon"}
        subjects={(data?.subjects ?? []).map((subject) => ({
          code: subject.subject_code,
          name: subject.subject_name,
        }))}
      />

      <Card>
        <CardHeader
          title="Previous papers"
          subtitle="Question banks, Q&A tabs and MCQs live in course materials"
          icon={<BookOpen className="size-4" />}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="max-w-lg text-xs leading-relaxed text-muted">
            Open a subject, then a unit and class. Use <b>QB</b> for question
            banks, <b>Q&amp;A</b> for worked answers and <b>MCQs</b> for a quick
            self-test.
          </p>
          <Link to="/materials">
            <Button variant="secondary">
              Open materials <ArrowRight className="size-3.5" />
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

function ExamStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-surface px-3 py-3">
      <span className="flex items-center gap-1 text-dim">{icon}</span>
      <p className="mt-1 font-mono text-sm font-semibold text-ink">{value}</p>
      <p className="text-[9px] uppercase tracking-wider text-dim">{label}</p>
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
    <Card>
      <CardHeader
        title="Syllabus checklist"
        subtitle="A private checklist stored on this device"
        icon={<CheckSquare className="size-4" />}
        action={
          <Badge tone={items.length && done === items.length ? "lime" : "muted"}>
            {done}/{items.length}
          </Badge>
        }
      />
      <div className="space-y-3 p-4">
        {subjects.length === 0 ? (
          <p className="text-xs text-muted">Link your PESU account first.</p>
        ) : (
          <>
            <select
              aria-label="Syllabus subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none"
            >
              {subjects.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>

            {selected ? (
              <p className="text-[11px] text-dim">
                {selected.name} · {done}/{items.length} topics checked
              </p>
            ) : null}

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
                className="min-w-0 flex-1 rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink placeholder:text-dim outline-none focus:border-lime/60"
              />
              <Button size="sm" onClick={add} disabled={!text.trim()}>
                <Plus className="size-3.5" />
                Add
              </Button>
            </div>

            {items.length === 0 ? (
              <p className="rounded-lg border border-line bg-elevated/40 px-3 py-3 text-xs text-muted">
                Add the units or topics you need to revise. This checklist is
                local to this device.
              </p>
            ) : (
              <div className="space-y-1">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-lg border border-line/60 bg-elevated/30 px-2.5 py-1.5"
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
                      className={`grid size-5 shrink-0 place-items-center rounded border ${
                        item.done
                          ? "border-lime/50 bg-lime/15 text-lime"
                          : "border-line text-transparent"
                      }`}
                      aria-label={item.done ? "Mark incomplete" : "Mark complete"}
                    >
                      <Check className="size-3" />
                    </button>
                    <span
                      className={`min-w-0 flex-1 text-xs ${
                        item.done ? "text-dim line-through" : "text-ink"
                      }`}
                    >
                      {item.text}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        persist(items.filter((row) => row.id !== item.id))
                      }
                      className="rounded p-1 text-dim hover:text-danger"
                      aria-label="Remove item"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
