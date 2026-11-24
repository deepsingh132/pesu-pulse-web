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

