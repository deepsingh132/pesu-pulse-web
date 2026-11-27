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

