import { useState } from "react";

import { longDate, shortDate } from "../lib/format";
import type { AdminAnalyticsPoint } from "../lib/types";
import { cx } from "./ui";

export type AnalyticsRange = 7 | 30;

function niceAxisMax(value: number): number {
  const peak = Math.max(1, value);
  if (peak <= 5) return 5;
  return Math.ceil(peak / 5) * 5;
}

export function RangeToggle({
  value,
  onChange,
  label = "Range",
}: {
  value: AnalyticsRange;
  onChange: (value: AnalyticsRange) => void;
  label?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-lg border border-line bg-elevated/60 p-0.5"
    >
      {([7, 30] as const).map((days) => (
        <button
          key={days}
          type="button"
          aria-pressed={value === days}
          onClick={() => onChange(days)}
          className={cx(
            "rounded-md px-2 py-0.5 text-[10px] font-semibold leading-4 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-lime",
            value === days
              ? "bg-lime text-on-primary"
              : "text-muted hover:text-ink",
          )}
        >
          {days}d
        </button>
      ))}
    </div>
  );
}

function ChartGridlines() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex flex-col justify-between"
    >
      <span className="border-t border-dashed border-line/45" />
      <span className="border-t border-dashed border-line/45" />
      <span className="border-t border-dashed border-line/45" />
    </div>
  );
}

function AxisTicks({ axisMax }: { axisMax: number }) {
  return (
    <div className="flex h-40 w-7 shrink-0 flex-col justify-between text-right font-mono text-[9px] leading-none text-dim">
      <span>{axisMax}</span>
      <span>{Math.round(axisMax / 2)}</span>
      <span>0</span>
    </div>
  );
}

function DateLabels({
  points,
  selectedDate,
}: {
  points: AdminAnalyticsPoint[];
  selectedDate: string;
}) {
  const step = Math.max(1, Math.ceil(points.length / 6));
  return (
    <div className="mt-1.5 flex gap-1 px-1">
      {points.map((point, index) => {
        const show =
          points.length <= 7 ||
          index === 0 ||
          index === points.length - 1 ||
          index % step === 0;
        return (
          <span
            key={point.date}
            className={cx(
              "min-w-0 flex-1 truncate text-center font-mono text-[8px]",
              point.date === selectedDate ? "text-ink" : "text-dim",
            )}
          >
            {show ? shortDate(point.date) : ""}
          </span>
        );
      })}
    </div>
  );
}

export function DauBarChart({ points }: { points: AdminAnalyticsPoint[] }) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  if (!points.length) {
    return (
      <p className="py-8 text-center text-xs text-muted">
        No daily activity recorded in this window yet.
      </p>
    );
  }
  const peak = Math.max(...points.map((point) => point.dau));
  const axisMax = niceAxisMax(peak);
  const average =
    points.reduce((total, point) => total + point.dau, 0) / points.length;
  const selected =
    points.find((point) => point.date === selectedDate) ??
    points[points.length - 1];
  const valueStep = Math.max(1, Math.ceil(points.length / 6));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-dim">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-lime" aria-hidden="true" />
          Daily active students
        </span>
        <span>
          Peak <strong className="font-mono text-ink">{peak}</strong> · Avg{" "}
          <strong className="font-mono text-ink">{average.toFixed(1)}</strong>
        </span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[520px]">
          <div className="flex gap-2 pt-4">
            <AxisTicks axisMax={axisMax} />
            <div className="min-w-0 flex-1">
              <div className="relative h-40 border-b border-line/70">
                <ChartGridlines />
                <div className="absolute inset-0 flex items-end gap-1 px-1">
                  {points.map((point, index) => {
                    const height = Math.max(
                      point.dau > 0 ? 4 : 1,
                      (point.dau / axisMax) * 100,
                    );
                    const active = point.date === selected.date;
                    const showValue =
                      points.length <= 14 ||
                      index === 0 ||
                      index === points.length - 1 ||
                      index % valueStep === 0 ||
                      active ||
                      point.dau === peak;
                    return (
                      <button
                        key={point.date}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${shortDate(point.date)}: ${point.dau} active, ${point.reviews} reviews, ${point.goals_met} goals met`}
                        onClick={() => setSelectedDate(point.date)}
                        className="group flex h-full min-w-0 flex-1 items-end justify-center rounded-t focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
                      >
                        <span
                          className="relative flex w-full max-w-8 items-end justify-center"
                          style={{ height: `${height}%` }}
                        >
                          {showValue ? (
                            <span
                              className={cx(
                                "absolute -top-4 left-1/2 -translate-x-1/2 font-mono text-[8px] leading-none",
                                active ? "text-lime" : "text-muted",
                              )}
                            >
                              {point.dau}
                            </span>
                          ) : null}
                          <span
                            className={cx(
                              "block h-full w-full rounded-t transition",
                              active
                                ? "bg-lime"
                                : "bg-lime/45 group-hover:bg-lime/75",
                            )}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <DateLabels points={points} selectedDate={selected.date} />
            </div>
          </div>
        </div>
      </div>
      <div
        role="status"
        aria-live="polite"
        aria-label={`Selected day details for ${longDate(selected.date)}`}
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-elevated/50 px-3 py-2 text-[11px] text-muted"
      >
        <span className="font-medium text-ink">{longDate(selected.date)}</span>
        <span>
          <strong className="font-mono text-lime">{selected.dau}</strong> active
        </span>
        <span>
          <strong className="font-mono text-sky">{selected.reviews}</strong>{" "}
          reviews
        </span>
        <span>
          <strong className="font-mono text-amber">{selected.goals_met}</strong>{" "}
          goals met
        </span>
      </div>
    </div>
  );
}

export function StudyActivityChart({
  points,
}: {
  points: AdminAnalyticsPoint[];
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  if (!points.length) {
    return (
      <p className="py-8 text-center text-xs text-muted">
        No study activity recorded in this window yet.
      </p>
    );
  }
  const peak = Math.max(
    1,
    ...points.map((point) => Math.max(point.reviews, point.goals_met)),
  );
  const axisMax = niceAxisMax(peak);
  const selected =
    points.find((point) => point.date === selectedDate) ??
    points[points.length - 1];
  const totalReviews = points.reduce(
    (total, point) => total + point.reviews,
    0,
  );
  const totalGoals = points.reduce(
    (total, point) => total + point.goals_met,
    0,
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-dim">
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-sky" aria-hidden="true" />
            Reviews
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-amber" aria-hidden="true" />
            Goals met
          </span>
        </span>
        <span>
          Total <strong className="font-mono text-sky">{totalReviews}</strong>{" "}
          reviews ·{" "}
          <strong className="font-mono text-amber">{totalGoals}</strong> goals
        </span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[520px]">
          <div className="flex gap-2 pt-4">
            <AxisTicks axisMax={axisMax} />
            <div className="min-w-0 flex-1">
              <div className="relative h-40 border-b border-line/70">
                <ChartGridlines />
                <div className="absolute inset-0 flex items-end gap-1 px-1">
                  {points.map((point) => {
                    const active = point.date === selected.date;
                    const reviewHeight = Math.max(
                      point.reviews > 0 ? 4 : 1,
                      (point.reviews / axisMax) * 100,
                    );
                    const goalHeight = Math.max(
                      point.goals_met > 0 ? 4 : 1,
                      (point.goals_met / axisMax) * 100,
                    );
                    return (
                      <button
                        key={point.date}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${shortDate(point.date)}: ${point.reviews} reviews, ${point.goals_met} goals met`}
                        onClick={() => setSelectedDate(point.date)}
                        className="group flex h-full min-w-0 flex-1 items-end justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
                      >
                        <span className="flex h-full w-full max-w-8 items-end justify-center gap-[2px]">
                          <span
                            className={cx(
                              "block w-1/2 rounded-t transition",
                              active
                                ? "bg-sky"
                                : "bg-sky/45 group-hover:bg-sky/75",
                            )}
                            style={{ height: `${reviewHeight}%` }}
                          />
                          <span
                            className={cx(
                              "block w-1/2 rounded-t transition",
                              active
                                ? "bg-amber"
                                : "bg-amber/45 group-hover:bg-amber/75",
                            )}
                            style={{ height: `${goalHeight}%` }}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <DateLabels points={points} selectedDate={selected.date} />
            </div>
          </div>
        </div>
      </div>
      <div
        role="status"
        aria-live="polite"
        aria-label={`Selected study day details for ${longDate(selected.date)}`}
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-elevated/50 px-3 py-2 text-[11px] text-muted"
      >
        <span className="font-medium text-ink">{longDate(selected.date)}</span>
        <span>
          <strong className="font-mono text-sky">{selected.reviews}</strong>{" "}
          reviews
        </span>
        <span>
          <strong className="font-mono text-amber">{selected.goals_met}</strong>{" "}
          goals met
        </span>
        <span>
          <strong className="font-mono text-lime">{selected.dau}</strong> active
        </span>
      </div>
    </div>
  );
}

export function ProgressRing({
  value,
  label,
  detail,
  color = "var(--color-lime)",
}: {
  value: number;
  label: string;
  detail: string;
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <div className="relative size-20">
        <svg
          viewBox="0 0 72 72"
          className="size-full -rotate-90"
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(clamped)}
          aria-valuetext={`${clamped.toFixed(1)}%`}
        >
          <circle
            cx="36"
            cy="36"
            r={radius}
            fill="none"
            stroke="var(--color-chart-track)"
            strokeWidth="6"
          />
          <circle
            cx="36"
            cy="36"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-mono text-[15px] font-semibold text-ink">
          {Math.round(clamped)}%
        </span>
      </div>
      <p className="mt-2 text-[11px] font-semibold text-ink">{label}</p>
      <p className="mt-0.5 text-[10px] leading-snug text-dim">{detail}</p>
    </div>
  );
}
