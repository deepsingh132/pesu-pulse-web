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

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Due forecast"
            subtitle="Next 14 days, including overdue cards"
            icon={<CalendarClock className="size-4" />}
          />
          <div className="p-4">
            <Bars
              values={data.forecast.map((item) => item.due)}
              labels={data.forecast.map((item) => item.date)}
              tone="bg-lime/60"
            />
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Reviews completed"
            subtitle="Cards reviewed per day over 14 days"
            icon={<RotateCcw className="size-4" />}
          />
          <div className="p-4">
            <Bars
              values={data.reviews_14d.map((item) => item.count)}
              labels={data.reviews_14d.map((item) => item.date)}
              tone="bg-sky/60"
            />
          </div>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-ink">30-day retention</p>
              <p className="mt-1 text-xs text-muted">
                {data.retention_30d.reviews
                  ? `${data.retention_30d.reviews} reviews · ${data.retention_30d.again} again`
                  : "No reviews recorded yet."}
              </p>
            </div>
            {retention !== null ? (
              <Badge tone={retention >= 0.9 ? "lime" : retention >= 0.8 ? "amber" : "danger"}>
                {Math.round(retention * 100)}%
              </Badge>
            ) : null}
          </div>
          {retention !== null ? (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-elevated">
              <div
                className={`h-full rounded-full ${
                  retention >= 0.9 ? "bg-lime" : retention >= 0.8 ? "bg-amber" : "bg-danger"
                }`}
                style={{ width: `${retention * 100}%` }}
              />
            </div>
          ) : null}
        </Card>

        <Card>
          <CardHeader
            title="Leeches"
            subtitle="Cards with 4+ lapses"
            icon={<Flame className="size-4" />}
          />
          {data.leeches.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No leeches"
                body="Cards with repeated lapses will appear here so you can edit or suspend them."
              />
            </div>
          ) : (
            <div className="divide-y divide-line/60">
              {data.leeches.map((card) => (
                <Link
                  key={card.id}
                  to={`/study/${card.deck_id}`}
                  className="flex items-start justify-between gap-3 px-4 py-2.5 text-xs transition hover:bg-elevated/50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{card.front}</span>
                    <span className="text-[10px] text-dim">{card.deck_title}</span>
                  </span>
                  <span className="shrink-0 text-amber">
                    {card.lapses} lapses
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
