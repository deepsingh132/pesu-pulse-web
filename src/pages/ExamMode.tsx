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

