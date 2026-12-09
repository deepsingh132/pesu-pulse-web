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

export function RewardsPage() {
  const { user, refresh: refreshUser } = useAuth();
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<RewardsPayload>("/rewards");
  const [claiming, setClaiming] = useState(false);
  const [equipping, setEquipping] = useState<string | null>(null);
  const [photoBroken, setPhotoBroken] = useState(false);

  async function claim() {
    if (claiming || !data) return;
    setClaiming(true);
    try {
      const result = await api.post<RewardsClaimPayload>(
        "/rewards/weekly/claim",
      );
      await refetch(true);
      if (result.already_claimed) {
        toast.push("This week's chest is already claimed.", "success");
      } else {
        const cosmetics = result.reward.cosmetics
          .map((item) => item.label)
          .join(", ");
        toast.push(
          `Weekly chest: ${rewardLine(result.reward)}${
            cosmetics ? ` · ${cosmetics}` : ""
          }`,
          "success",
        );
      }
      await refreshUser();
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not open the chest.",
        "error",
      );
    } finally {
      setClaiming(false);
    }
  }

  async function equip(kind: RewardKind, key: string) {
    if (equipping) return;
    setEquipping(`${kind}:${key}`);
    try {
      await api.post("/rewards/equip", { kind, key });
      if (kind === "theme") setAccent(key as AccentKey);
      await refetch(true);
      await refreshUser();
      toast.push("Cosmetic equipped.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not equip that cosmetic.",
        "error",
      );
    } finally {
      setEquipping(null);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="p-6">
        <p className="text-sm font-semibold text-ink">Could not load rewards</p>
        <p className="mt-1 text-[11px] text-danger">{error}</p>
        <Button
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={() => void refetch()}
        >
          <RotateCcw className="size-3.5" /> Try again
        </Button>
      </Card>
    );
  }

  if (!data) return null;
  if (!data.enabled) {
    return (
      <Card className="p-6">
        <p className="text-sm font-semibold text-ink">Rewards are disabled</p>
        <p className="mt-1 text-[11px] text-muted">
          Weekly chests and cosmetics are disabled for this demo profile.
        </p>
        <Link to="/study" className="mt-3 inline-block">
          <Button size="sm" variant="secondary">
            <ArrowLeft className="size-3.5" /> Back to Study
          </Button>
        </Link>
      </Card>
    );
  }

  const chestReward = data.weekly.claimed
    ? data.weekly.reward
    : data.weekly.next_reward;
  const dayProgress = Math.min(
    100,
    (data.weekly.active_days / Math.max(1, data.weekly.active_days_target)) * 100,
  );
  const reviewProgress = Math.min(
    100,
    (data.weekly.reviews / Math.max(1, data.weekly.reviews_target)) * 100,
  );
  const currentFrame = (data.equipped.frame || "none") as ProfileFrameKey;
  const frameMeta = data.frames.find((frame) => frame.key === currentFrame);
  const themeMeta = data.themes.find((theme) => theme.key === data.equipped.theme);
  const jagoMeta = data.jago.find((item) => item.key === data.equipped.jago);

