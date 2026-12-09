import {
  ArrowLeft,
  CalendarDays,
  Check,
  Crown,
  Frame,
  Gift,
  Lock,
  Palette,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { JagoFullBody } from "../components/JagoFullBody";
import { ProfileFrame } from "../components/ProfileFrame";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ProgressBar,
  Skeleton,
} from "../components/ui";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ACCENTS, setAccent, type AccentKey } from "../lib/accent";
import { ApiError, api } from "../lib/api";
import { initials } from "../lib/format";
import type { ProfileFrameKey } from "../lib/profileFrame";
import type {
  RewardChestReward,
  RewardKind,
  RewardsClaimPayload,
  RewardsPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";

function shortDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function rewardLine(reward: RewardChestReward): string {
  const parts = [`+${reward.xp} XP`];
  if (reward.freeze_tokens > 0) {
    parts.push(
      `${reward.freeze_tokens} streak freeze${reward.freeze_tokens === 1 ? "" : "s"}`,
    );
  }
  if (reward.token_overflow_xp) {
    parts.push("freeze wallet full");
  }
  return parts.join(" · ");
}

function RewardChip({
  kind,
  label,
  source,
}: {
  kind: RewardKind;
  label: string;
  source: string;
}) {
  const Icon =
    kind === "frame"
      ? Frame
      : kind === "theme"
        ? Palette
        : kind === "jago"
          ? Sparkles
          : Crown;
  return (
    <span
      title={source}
      className="inline-flex items-center gap-1.5 rounded-full border border-amber/25 bg-amber/[0.07] px-2.5 py-1 text-[10px] font-medium text-amber"
    >
      <Icon className="size-3" />
      {label}
    </span>
  );
}

