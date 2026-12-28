import {
  ArrowLeft,
  CalendarClock,
  ChevronRight,
  Flame,
  Play,
  RotateCcw,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  cx,
} from "../components/ui";
import type { FlashcardAnalytics } from "../lib/types";
import { useApi } from "../lib/useApi";

function AnalyticsHeader({
  icon,
  title,
  subtitle,
  action,
}: {
  icon?: ReactNode;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line/70 px-4 py-4 sm:px-5">
      <div className="flex min-w-0 items-start gap-3">
        {icon ? (
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-muted">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-tight text-ink">
            {title}
          </h2>
          <p className="mt-1 break-words text-xs leading-relaxed text-muted">
            {subtitle}
          </p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

function dayLabel(label: string): string {
  const parts = label.split("-");
  return parts.length === 3 ? parts[2] : label.slice(5);
}

function localTodayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function Bars({
  values,
  labels,
  tone,
  activeTone,
  ariaLabel,
}: {
  values: number[];
  labels: string[];
  tone: string;
  activeTone: string;
  ariaLabel: string;
}) {
  const max = Math.max(1, ...values);
  const today = localTodayIso();
  return (
    <div
      className="flex items-end gap-1 sm:gap-1.5"
      role="img"
      aria-label={ariaLabel}
    >
      {values.map((value, index) => {
        const active = labels[index] === today;
        return (
          <div
            key={`${labels[index]}-${index}`}
            className="group flex min-w-0 flex-1 flex-col items-center gap-1.5"
            data-tooltip={`${labels[index]}: ${value}`}
          >
            <div className="relative flex h-32 w-full items-end justify-center sm:h-36">
              <div
                className={cx(
                  "w-full max-w-7 rounded-t-md transition",
                  active ? activeTone : tone,
                  active ? "opacity-100" : "opacity-80 group-hover:opacity-100",
                )}
                style={{
                  height: `${Math.max(4, (value / max) * 100)}%`,
                }}
              />
            </div>
            <span
              className={cx(
                "w-full truncate text-center font-mono text-[9px] sm:text-[10px]",
                active ? "font-semibold text-lime" : "text-dim",
              )}
            >
              {dayLabel(labels[index])}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function StateLegendItem({
  label,
  value,
  dotClass,
  valueClass,
}: {
  label: string;
  value: number;
  dotClass: string;
  valueClass: string;
}) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-[11px] text-dim">
        <span
          aria-hidden="true"
          className={cx("size-2 rounded-full", dotClass)}
        />
        {label}
      </p>
      <p className={cx("mt-1 font-mono text-xl font-semibold", valueClass)}>
        {value}
      </p>
    </div>
  );
}

export function StudyAnalyticsPage() {
  const { data, loading, error, refetch } =
    useApi<FlashcardAnalytics>("/flashcards/analytics");

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-14" />
          <Skeleton className="h-9 w-56 max-w-full" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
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

  const totals = data.totals ?? {
    cards: 0,
    active: 0,
    due: 0,
    new: 0,
    learning: 0,
    review: 0,
    suspended: 0,
  };
  const retentionInfo = data.retention_30d ?? {
    reviews: 0,
    again: 0,
    rate: null,
  };
  const reviews14 = Array.isArray(data.reviews_14d) ? data.reviews_14d : [];
  const forecast = Array.isArray(data.forecast) ? data.forecast : [];
  const leeches = Array.isArray(data.leeches) ? data.leeches : [];
  const retention = retentionInfo.rate;
  const retentionValue =
    retention === null ? "—" : `${Math.round(retention * 100)}%`;
  const reviewsTotal = reviews14.reduce(
    (sum, item) => sum + item.count,
    0,
  );
  const reviewsPeak = reviews14.reduce(
    (peak, item) => Math.max(peak, item.count),
    0,
  );
  const restDays = reviews14.filter((item) => item.count === 0).length;
  const forecastTotal = forecast.reduce((sum, item) => sum + item.due, 0);
  const newPct =
    totals.cards > 0 ? Math.round((totals.new / totals.cards) * 100) : 0;

  const tiles = [
    {
      label: "Due now",
      value: totals.due,
      unit: "cards",
      sub: `${totals.active} active cards`,
      tone: "text-lime",
    },
    {
      label: "30-day retention",
      value: retentionValue,
      unit: "",
      sub: retentionInfo.reviews
        ? `${retentionInfo.reviews} reviews · ${retentionInfo.again} again`
        : "No reviews recorded yet",
      tone: "text-lime",
    },
    {
      label: "Reviews · 14 days",
      value: reviewsTotal,
      unit: "",
      sub: `Peak ${reviewsPeak} · ${restDays} rest ${restDays === 1 ? "day" : "days"}`,
      tone: "text-ink",
    },
    {
      label: "Total cards",
      value: totals.cards,
      unit: "",
      sub: `${totals.active} active · ${totals.suspended} suspended`,
      tone: "text-ink",
    },
  ] as const;

  const stateWidth = (count: number) =>
    totals.cards > 0 ? `${(count / totals.cards) * 100}%` : "0%";

  return (
    <div className="space-y-4">
      <header>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" aria-hidden="true" /> Study
        </Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0">
            <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[30px]">
              Study analytics
            </h1>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
              Due forecast, review load, retention and cards that need
              attention.
            </p>
          </div>
          <Link
            to="/study/review"
            className="hidden shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent bg-lime px-4 py-2.5 text-xs font-semibold text-on-primary transition hover:bg-primary-hover sm:inline-flex"
          >
            <Play className="size-3.5 fill-current" aria-hidden="true" />
            Review {totals.due} due
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {tiles.map((tile) => (
          <Card key={tile.label} className="p-4">
            <p className="text-[10px] font-medium uppercase tracking-wider text-dim">
              {tile.label}
            </p>
            <p
              className={cx(
                "mt-1.5 flex items-baseline gap-1.5 font-mono text-2xl font-semibold leading-none",
                tile.tone,
              )}
            >
              {tile.value}
              {tile.unit ? (
                <span className="text-[11px] font-normal text-dim">
                  {tile.unit}
                </span>
              ) : null}
            </p>
            <p className="mt-1.5 text-[11px] leading-snug text-muted">
              {tile.sub}
            </p>
          </Card>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <AnalyticsHeader
            title="Due forecast"
            subtitle="Next 14 days, including overdue cards"
            icon={<CalendarClock className="size-4 text-lime" />}
            action={<Badge tone="muted">{forecastTotal} due</Badge>}
          />
          <div className="p-4">
            <Bars
              values={forecast.map((item) => item.due)}
              labels={forecast.map((item) => item.date)}
              tone="bg-lime/40"
              activeTone="bg-lime"
              ariaLabel="Due forecast for the next 14 days"
            />
          </div>
        </Card>
        <Card>
          <AnalyticsHeader
            title="Reviews completed"
            subtitle="Cards reviewed per day · last 14 days"
            icon={<RotateCcw className="size-4 text-sky" />}
            action={<Badge tone="muted">{reviewsTotal} total</Badge>}
          />
          <div className="p-4">
            <Bars
              values={reviews14.map((item) => item.count)}
              labels={reviews14.map((item) => item.date)}
              tone="bg-sky/30"
              activeTone="bg-sky"
              ariaLabel="Cards reviewed per day over the last 14 days"
            />
          </div>
        </Card>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <Card>
          <AnalyticsHeader
            title="Card states"
            subtitle={`Where your ${totals.cards} cards sit today`}
            action={<Badge tone="lime">{totals.active} active</Badge>}
          />
          <div className="p-4">
            <div
              className="flex h-2 w-full overflow-hidden rounded-full bg-elevated"
              role="img"
              aria-label={`New ${totals.new}, Learning ${totals.learning}, Review ${totals.review}, Suspended ${totals.suspended}`}
            >
              <span
                className="h-full bg-lime"
                style={{ width: stateWidth(totals.new) }}
              />
              <span
                className="h-full bg-sky"
                style={{ width: stateWidth(totals.learning) }}
              />
              <span
                className="h-full bg-amber"
                style={{ width: stateWidth(totals.review) }}
              />
              <span
                className="h-full bg-dim/50"
                style={{ width: stateWidth(totals.suspended) }}
              />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
              <StateLegendItem
                label="New"
                value={totals.new}
                dotClass="bg-lime"
                valueClass="text-lime"
              />
              <StateLegendItem
                label="Learning"
                value={totals.learning}
                dotClass="bg-sky"
                valueClass="text-sky"
              />
              <StateLegendItem
                label="Review"
                value={totals.review}
                dotClass="bg-amber"
                valueClass="text-amber"
              />
              <StateLegendItem
                label="Suspended"
                value={totals.suspended}
                dotClass="bg-dim/60"
                valueClass="text-muted"
              />
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-dim">
              {totals.cards > 0
                ? `New cards make up ${newPct}% of your library. ${
                    newPct >= 50
                      ? "Keep reviews steady before adding more."
                      : "Keep reviews steady to move cards into Review."
                  }`
                : "No cards yet — add a deck in Study to start tracking card states."}
            </p>
          </div>
        </Card>

        <Card>
          <AnalyticsHeader
            title="Leeches"
            subtitle="Cards with 4+ lapses"
            icon={<Flame className="size-4 text-amber" />}
            action={
              <Badge tone="amber">
                {leeches.length} card{leeches.length === 1 ? "" : "s"}
              </Badge>
            }
          />
          {leeches.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No leeches"
                body="Cards with repeated lapses will appear here so you can edit or suspend them."
              />
            </div>
          ) : (
            <div className="divide-y divide-line/60">
              {leeches.map((card) => (
                <Link
                  key={card.id}
                  to={`/study/${card.deck_id}`}
                  className="group flex items-start gap-3 px-4 py-3 text-xs transition hover:bg-elevated/50"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-xs font-medium leading-relaxed text-ink">
                      {card.front}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-dim">
                      {card.deck_title}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-full border border-amber/30 bg-amber/10 px-2 py-0.5 font-mono text-[10px] font-medium text-amber">
                      {card.lapses} lapses
                    </span>
                    <ChevronRight
                      className="size-3.5 text-dim transition group-hover:text-ink"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      <p className="text-[11px] leading-relaxed text-dim">
        Retention counts reviews rated Good or Easy over the last 30 days.
        Forecast uses your current FSRS schedule.
      </p>
    </div>
  );
}
