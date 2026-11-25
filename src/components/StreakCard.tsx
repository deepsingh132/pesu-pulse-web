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

