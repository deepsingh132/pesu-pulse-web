import { ArrowLeft, BarChart3, CalendarClock, Flame, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";

import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
} from "../components/ui";
import type { FlashcardAnalytics } from "../lib/types";
import { useApi } from "../lib/useApi";

function Bars({
  values,
  labels,
  tone,
}: {
  values: number[];
  labels: string[];
  tone: string;
}) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-40 items-end gap-1">
      {values.map((value, index) => (
        <div
          key={`${labels[index]}-${index}`}
          className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
          title={`${labels[index]}: ${value}`}
        >
          <span className="text-[9px] text-dim opacity-0 transition group-hover:opacity-100">
            {value}
          </span>
          <div
            className={`w-full rounded-t ${tone}`}
            style={{ height: `${Math.max(3, (value / max) * 100)}%` }}
          />
          <span className="w-full truncate text-center text-[8px] text-dim">
            {labels[index].slice(5)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function StudyAnalyticsPage() {
  const { data, loading, error, refetch } =
    useApi<FlashcardAnalytics>("/flashcards/analytics");

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <Card>
        <ErrorState
          title="Could not load study analytics"
          body={error ?? "Try again in a moment."}
          onRetry={() => void refetch()}
        />
      </Card>
    );
  }

  const stats = [
    ["Due now", data.totals.due],
    ["New", data.totals.new],
    ["Learning", data.totals.learning],
    ["Review", data.totals.review],
    ["Suspended", data.totals.suspended],
    ["Cards", data.totals.cards],
  ] as const;
  const retention = data.retention_30d.rate;

  return (
    <div className="space-y-4">
      <header>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Study
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <BarChart3 className="size-3.5" /> Study analytics
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Your review health
        </h1>
        <p className="mt-1 text-sm text-muted">
          Due forecast, review load, retention and cards that need attention.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map(([label, value]) => (
          <Card key={label} className="p-3">
            <p className="text-[10px] uppercase tracking-wider text-dim">{label}</p>
            <p className="mt-1 font-mono text-xl font-semibold text-ink">{value}</p>
          </Card>
        ))}
      </div>

