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

