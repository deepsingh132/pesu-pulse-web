import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flame,
  Heart,
  LogIn,
  RotateCcw,
  Snowflake,
  Trophy,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { Button, Card, Skeleton } from "./ui";
import { useAuth } from "../context/Auth";
import { Tooltip } from "./Tooltip";
import { ApiError, api } from "../lib/api";
import type { StreakPayload } from "../lib/types";

const REPAIR_TIP =
  "Repair your streaks. Earn 1 repair per 5-day streak (max of 3 repairs). Use on any missed day after you joined.";
const FREEZE_TIP =
  "Streak freeze tokens come from the weekly chest. Use one on any missed day after you joined; the protected day counts toward your streak.";

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(year, number - 1, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

function shiftMonth(month: string, delta: number): string {
  const [year, number] = month.split("-").map(Number);
  const shifted = new Date(year, number - 1 + delta, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(
    2,
    "0",
  )}`;
}

function countdown(value: string | null, now: number): string | null {
  if (!value) return null;
  const due = Date.parse(value);
  if (!Number.isFinite(due)) return null;
  const seconds = Math.max(0, Math.floor((due - now) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
    2,
    "0",
  )}:${String(remainder).padStart(2, "0")} left`;
}

function shortDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

export function StreakCard({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const showRewards =
    (user?.gamification_enabled ?? true) &&
    (user?.platform_features.rewards ?? false);
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<StreakPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [repairDate, setRepairDate] = useState<string | null>(null);
  const [repairBusy, setRepairBusy] = useState(false);
  const [freezeBusy, setFreezeBusy] = useState(false);
  const [repairError, setRepairError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async (silent = false) => {
    const currentRequest = ++requestId.current;
    if (!silent) setLoading(true);
    try {
      const result = await api.get<StreakPayload>("/gamification/streak");
      if (currentRequest !== requestId.current) return;
      setData(result);
      setError(null);
    } catch (err) {
      if (currentRequest !== requestId.current) return;
      if (err instanceof ApiError && err.status === 401) {
        window.location.assign("/login");
        return;
      }
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load your study streak.",
      );
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // The API returns the full calendar once; month navigation is local.
    void load();
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!data?.next_rollover) return;
    const delay = Date.parse(data.next_rollover) - Date.now();
    if (!Number.isFinite(delay) || delay <= 0) return;
    const timer = window.setTimeout(() => void load(true), delay + 1000);
    return () => window.clearTimeout(timer);
  }, [data?.next_rollover, load]);

  async function repair() {
    if (!repairDate || repairBusy) return;
    setRepairBusy(true);
    setRepairError(null);
    try {
      const result = await api.post<StreakPayload>(
        "/gamification/streak/repair",
        { date: repairDate },
      );
      setData(result);
      setRepairDate(null);
    } catch (err) {
      setRepairError(
        err instanceof ApiError ? err.message : "Could not repair that day.",
      );
    } finally {
      setRepairBusy(false);
    }
  }

  async function freeze() {
    if (!repairDate || freezeBusy) return;
    setFreezeBusy(true);
    setRepairError(null);
    try {
      const result = await api.post<StreakPayload>(
        "/gamification/streak/freeze",
        { date: repairDate },
      );
      setData(result);
      setRepairDate(null);
    } catch (err) {
      setRepairError(
        err instanceof ApiError ? err.message : "Could not freeze that day.",
      );
    } finally {
      setFreezeBusy(false);
    }
  }

  if (data && !data.enabled) return null;

  if (loading && !data) {
    return (
      <Card className={`p-4 ${className}`}>
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-4 h-44 w-full" />
        <Skeleton className="mt-3 h-16 w-full" />
      </Card>
    );
  }

  if (error && !data) {
    return (
      <Card className={`p-4 ${className}`}>
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Flame className="size-4 text-amber" /> Study streak
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-danger">{error}</p>
        <Button
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={() => void load()}
        >
          <RotateCcw className="size-3.5" /> Try again
        </Button>
      </Card>
    );
  }

  if (!data) return null;

  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const firstWeekday = new Date(year, monthNumber - 1, 1).getDay();
  const byDate = new Map(data.days.map((day) => [day.date, day]));
  const goal = Math.max(1, data.goal.cards);
  const progress = Math.min(1, data.goal.reviewed_today / goal);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const secured = data.study.today_secured;
  const remaining = countdown(data.next_rollover, nowMs);
  const joinedMonth = data.joined.slice(0, 7);
  const todayMonth = data.today.slice(0, 7);
  const canGoBack = month > joinedMonth;
  const canGoForward = month < todayMonth;
  const dayNumber = Number(data.today.slice(-2));

  return (
    <Card className={`overflow-visible p-4 ${className}`}>
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-xl border border-amber/25 bg-amber/10 text-amber">
          <Flame className="size-4" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-ink">Study streak</h2>
          <p className="text-[10px] text-dim">One review a day keeps it alive</p>
        </div>
        {showRewards ? (
          <Link
            to="/rewards"
            className="ml-auto text-[10px] font-medium text-amber hover:underline"
          >
            Rewards →
          </Link>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <Tooltip
          label={canGoBack ? "Previous month" : "You joined this month"}
          side="bottom"
        >
          <button
            type="button"
            aria-label="Previous month"
            disabled={!canGoBack}
            onClick={() => setMonth((value) => shiftMonth(value, -1))}
            className="rounded-lg p-1.5 text-dim transition hover:bg-elevated hover:text-ink disabled:cursor-default disabled:opacity-30"
          >
            <ChevronLeft className="size-4" />
          </button>
        </Tooltip>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <CalendarDays className="size-3.5 text-dim" />
          {monthLabel(month)}
        </div>
        <Tooltip
          label={canGoForward ? "Next month" : "This is the current month"}
          side="bottom"
        >
          <button
            type="button"
            aria-label="Next month"
            disabled={!canGoForward}
            onClick={() => setMonth((value) => shiftMonth(value, 1))}
            className="rounded-lg p-1.5 text-dim transition hover:bg-elevated hover:text-ink disabled:cursor-default disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </Tooltip>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <Tooltip label="Today's day of the month" side="bottom">
          <span className="text-xs font-semibold text-ink">Day {dayNumber}</span>
        </Tooltip>
        {remaining ? (
          <Tooltip
            label="Time until the streak resets at local midnight"
            side="bottom"
          >
            <span className="flex shrink-0 items-center gap-1 whitespace-nowrap font-mono text-[9px] font-medium text-amber">
              <Clock3 className="size-2.5" />
              {remaining}
            </span>
          </Tooltip>
        ) : null}
      </div>

      <div className="mt-2 grid grid-cols-7 gap-y-1 text-center">
        {"SMTWTFS".split("").map((day, index) => (
          <span key={`${day}-${index}`} className="text-[9px] font-medium text-dim">
            {day}
          </span>
        ))}
        {Array.from({ length: firstWeekday }).map((_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, index) => {
          const dayNumberInMonth = index + 1;
          const day = `${month}-${String(dayNumberInMonth).padStart(2, "0")}`;
          const row = byDate.get(day);
          const active = Boolean(row?.has_activity);
          const repaired = Boolean(row?.repaired);
          const frozen = Boolean(row?.frozen);
          const today = day === data.today;
          const missed =
            day >= data.joined &&
            day < data.today &&
            !active &&
            !repaired &&
            !frozen;
          const canRepair = missed && data.repairs.available > 0;
          const canFreeze = missed && data.freezes.available > 0;
          const title = active
            ? frozen
              ? "Streak frozen"
              : `${row?.reviews ?? 0} review${row?.reviews === 1 ? "" : "s"}${
                  repaired ? " · repaired" : ""
                }`
            : missed
              ? canRepair || canFreeze
                ? "Missed day. Repair it or use a streak freeze."
                : "Missed day. No repairs or freezes available."
              : today
                ? "Today"
                : "";
          return (
            <Tooltip
              key={day}
              label={title}
              side="top"
              className="flex justify-center"
            >
              <button
                type="button"
                disabled={!canRepair && !canFreeze}
                aria-label={title}
                onClick={() => {
                  setRepairDate(day);
                  setRepairError(null);
                }}
                className="streak-day relative grid size-10 place-items-center rounded-full p-0 transition"
              >
                <span
                  className={`relative grid size-7 place-items-center rounded-full text-[10px] ${
                    active
                      ? frozen
                        ? "bg-sky/15 font-semibold text-sky ring-1 ring-sky/40"
                        : "bg-day-active-bg font-semibold text-lime ring-1 ring-day-active-ring"
                      : today
                        ? "border border-amber/70 text-amber ring-1 ring-amber/70"
                        : missed
                          ? "border border-dashed border-danger/50 text-dim"
                          : "text-dim"
                  }`}
                >
                  <span className="relative z-10 leading-none">
                    {dayNumberInMonth}
                  </span>
                  {active ? (
                    frozen ? (
                      <Snowflake className="absolute bottom-0.5 left-1/2 size-2 -translate-x-1/2 text-sky" />
                    ) : repaired ? (
                      <Heart className="absolute bottom-0.5 left-1/2 size-2 -translate-x-1/2 fill-lime text-lime" />
                    ) : (
                      <Check className="absolute bottom-0.5 left-1/2 size-2 -translate-x-1/2 text-lime" />
                    )
                  ) : missed ? (
                    <X className="absolute bottom-0.5 left-1/2 size-2 -translate-x-1/2 text-danger/70" />
                  ) : null}
                </span>
              </button>
            </Tooltip>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Tooltip
          label="Consecutive active days with at least one flashcard review, including repaired and frozen days."
          side="top"
          className="flex w-full"
        >
          <div className="w-full rounded-xl border border-line/70 bg-elevated/35 px-3 py-2.5">
          <p className="flex items-center gap-1 text-[9px] uppercase tracking-[0.14em] text-dim">
            <Flame className="size-3 text-amber" /> Current
          </p>
          <p className="mt-1 text-xl font-semibold leading-none text-amber">
            {data.study.current}{" "}
            <span className="text-[10px] font-normal text-dim">
              {data.study.current === 1 ? "day" : "days"}
            </span>
          </p>
          </div>
        </Tooltip>
        <Tooltip
          label="Your longest study streak."
          side="top"
          className="flex w-full"
        >
          <div className="w-full rounded-xl border border-line/70 bg-elevated/35 px-3 py-2.5">
          <p className="flex items-center gap-1 text-[9px] uppercase tracking-[0.14em] text-dim">
            <Trophy className="size-3 text-sky" /> Best
          </p>
          <p className="mt-1 text-xl font-semibold leading-none text-sky">
            {data.study.best}{" "}
            <span className="text-[10px] font-normal text-dim">
              {data.study.best === 1 ? "day" : "days"}
            </span>
          </p>
          </div>
        </Tooltip>
      </div>

      <Tooltip
        label={REPAIR_TIP}
        side="bottom"
        className="mt-3 flex w-full"
        focusable
      >
        <div className="flex w-full items-center justify-between gap-3 rounded-lg border border-line/60 bg-elevated/40 px-3 py-2.5">
          <div className="flex items-center gap-1.5">
            <Heart className="size-4 fill-danger text-danger" />
            <span className="text-sm font-semibold text-ink">
              {data.repairs.available}
            </span>
          </div>
          {data.repairs.available >= data.repairs.max ? (
            <span className="text-[10px] font-semibold text-danger">Max</span>
          ) : (
            <div className="flex flex-col items-end gap-1">
              <span className="text-[10px] text-dim">
                {data.repairs.progress}/{data.repairs.per_streak} to next
              </span>
              <span className="h-1 w-[50px] overflow-hidden rounded-full bg-chart-track">
                <span
                  className="block h-full rounded-full bg-danger transition-[width]"
                  style={{
                    width: `${Math.min(
                      100,
                      (data.repairs.progress / data.repairs.per_streak) * 100,
                    )}%`,
                  }}
                />
              </span>
            </div>
          )}
        </div>
      </Tooltip>

      <Tooltip
        label={FREEZE_TIP}
        side="bottom"
        className="mt-2 flex w-full"
        focusable
      >
        <div className="flex w-full items-center justify-between gap-3 rounded-lg border border-sky/25 bg-sky/[0.06] px-3 py-2.5">
          <div className="flex items-center gap-1.5">
            <Snowflake className="size-4 text-sky" />
            <span className="text-sm font-semibold text-ink">
              {data.freezes.available}
            </span>
            <span className="text-[10px] text-dim">
              / {data.freezes.max} freeze
              {data.freezes.max === 1 ? "" : "s"}
            </span>
          </div>
          <span className="text-[10px] text-dim">
            {data.freezes.used} used · weekly chest
          </span>
        </div>
      </Tooltip>

      {repairDate ? (
        <div className="mt-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5">
          <p className="text-[10px] leading-relaxed text-danger">
            Protect {shortDate(repairDate)} with a repair or a freeze token?
          </p>
          {repairError ? (
            <p className="mt-1 text-[10px] text-danger">{repairError}</p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {data.repairs.available > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void repair()}
                loading={repairBusy}
                disabled={repairBusy || freezeBusy}
              >
                <Heart className="size-3 fill-danger text-danger" /> Repair
              </Button>
            ) : null}
            {data.freezes.available > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void freeze()}
                loading={freezeBusy}
                disabled={repairBusy || freezeBusy}
              >
                <Snowflake className="size-3 text-sky" /> Use freeze
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setRepairDate(null)}
              disabled={repairBusy || freezeBusy}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      <Tooltip
        label="Reviews completed today against your 10-card daily goal."
        side="top"
        className="mt-3 flex w-full"
      >
        <div className="flex w-full items-center gap-3 rounded-xl border border-line/70 bg-elevated/25 p-3">
        <div className="relative size-[74px] shrink-0">
          <svg viewBox="0 0 88 88" className="size-full -rotate-90">
            <circle
              cx="44"
              cy="44"
              r={radius}
              fill="none"
              strokeWidth="6"
              className="stroke-chart-track"
            />
            <circle
              cx="44"
              cy="44"
              r={radius}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${circumference * progress} ${circumference}`}
              className={data.goal.met ? "stroke-lime" : "stroke-amber"}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
            <span className="text-[15px] font-semibold text-ink">
              {data.goal.reviewed_today}
            </span>
            <span className="mt-1 text-[8px] text-dim">
              / {data.goal.cards}
            </span>
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-dim">
            Daily goal
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {data.goal.met
              ? "Goal met. Everything after this is a bonus."
              : `${Math.max(0, data.goal.cards - data.goal.reviewed_today)} more review${
                  data.goal.cards - data.goal.reviewed_today === 1 ? "" : "s"
                } to hit today's goal.`}
          </p>
        </div>
        </div>
      </Tooltip>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/60 pt-3">
        <Tooltip
          label="Consecutive days with an authenticated visit."
          side="top"
        >
          <span className="flex items-center gap-1.5 text-[10px] text-dim">
            <LogIn className="size-3 text-sky" />
            Login streak:{" "}
            <strong className="font-semibold text-ink">
              {data.login.current}
            </strong>{" "}
            {data.login.current === 1 ? "day" : "days"}
          </span>
        </Tooltip>
        <Tooltip
          label={
            secured
              ? "Today's study activity is recorded."
              : "Review at least one card before local midnight."
          }
          side="top"
        >
          <span
            className={`text-[10px] font-medium ${
              secured ? "text-lime" : "text-amber"
            }`}
          >
            {secured ? "Secured today" : "Review today"}
          </span>
        </Tooltip>
      </div>
    </Card>
  );
}
