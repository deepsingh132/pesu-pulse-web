import { useState } from "react";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock3,
  Crown,
  Flame,
  Gift,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";

import { BadgeMedal } from "../components/BadgeArt";
import { api } from "../lib/api";
import type {
  AchievementBadge,
  AchievementChallenge,
  AchievementsPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";
import { useToast } from "../context/Toast";
import { useAuth } from "../context/Auth";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ProgressBar,
  Skeleton,
} from "../components/ui";
import { Link } from "react-router-dom";

const TIER_TONE: Record<
  AchievementBadge["tier"],
  "muted" | "sky" | "amber" | "lime"
> = {
  common: "muted",
  uncommon: "sky",
  rare: "amber",
  epic: "lime",
};

const TIER_RING: Record<AchievementBadge["tier"], string> = {
  common: "border-line bg-elevated/30",
  uncommon: "border-sky/25 bg-sky/[0.06]",
  rare: "border-amber/30 bg-amber/[0.07]",
  epic: "border-lime/30 bg-lime/[0.07]",
};

function periodLabel(period: AchievementChallenge["period"]): string {
  if (period === "daily") return "Daily";
  if (period === "weekly") return "Weekly";
  return "Challenge";
}

function progressText(value: number, target: number): string {
  return `${Math.min(value, target)} / ${target}`;
}

function claimDeadline(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

