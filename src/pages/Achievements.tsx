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

function BadgeCard({
  badge,
  showTitleReward,
}: {
  badge: AchievementBadge;
  showTitleReward: boolean;
}) {
  const pct = Math.min(
    100,
    badge.progress.target > 0
      ? (badge.progress.current / badge.progress.target) * 100
      : 0,
  );
  return (
    <Card
      className={`p-4 ${
        badge.earned
          ? TIER_RING[badge.tier]
          : "border-line/60 bg-elevated/[0.18] opacity-80"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-28 min-w-0 flex-1 items-center">
          <BadgeMedal
            badgeKey={badge.key}
            tier={badge.tier}
            earned={badge.earned}
            size={badge.tier === "epic" ? 112 : 136}
            className="shrink-0"
          />
        </div>
        <Badge tone={badge.earned ? TIER_TONE[badge.tier] : "muted"}>
          {badge.earned ? "Earned" : badge.tier}
        </Badge>
      </div>
      <p className="mt-3 text-sm font-semibold text-ink">{badge.title}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">
        {badge.description}
      </p>
      {badge.earned ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-dim">
          <span className="inline-flex items-center gap-1 text-lime">
            <CheckCircle2 className="size-3" /> +{badge.xp} XP
          </span>
          {showTitleReward && badge.title_reward ? (
            <span className="inline-flex items-center gap-1 text-amber">
              <Sparkles className="size-3" /> {badge.title_reward}
            </span>
          ) : null}
        </div>
      ) : (
        <div className="mt-3">
          <ProgressBar
            value={pct}
            label={`${badge.title} progress`}
            className="h-1"
          />
          <p className="mt-1.5 text-[10px] text-dim">
            {progressText(badge.progress.current, badge.progress.target)}
            {badge.target > 1 ? "" : " to unlock"}
          </p>
        </div>
      )}
    </Card>
  );
}

function ChallengeCard({
  challenge,
  busy,
  onClaim,
}: {
  challenge: AchievementChallenge;
  busy: boolean;
  onClaim: (challenge: AchievementChallenge) => void;
}) {
  const pct = Math.min(
    100,
    challenge.target > 0
      ? (challenge.progress / challenge.target) * 100
      : 0,
  );
  const tone = challenge.claimable
    ? "lime"
    : challenge.expired
      ? "danger"
      : challenge.completed
        ? "sky"
        : "muted";
  return (
    <Card className={`p-4 ${challenge.claimable ? "border-lime/30" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
            {periodLabel(challenge.period)}
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {challenge.title}
          </p>
        </div>
        <Badge tone={tone}>
          {challenge.claimed
            ? "Claimed"
            : challenge.claimable
              ? "Ready"
              : challenge.expired
                ? "Expired"
                : challenge.completed
                  ? "Complete"
                  : "Active"}
        </Badge>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">
        {challenge.description}
      </p>
      <div className="mt-3">
        <div className="flex items-center justify-between gap-2 text-[10px] text-dim">
          <span>{progressText(challenge.progress, challenge.target)}</span>
          <span className="inline-flex items-center gap-1 text-amber">
            <Zap className="size-3" /> +{challenge.xp} XP
          </span>
        </div>
        <ProgressBar
          value={pct}
          label={`${challenge.title} progress`}
          className="mt-1.5"
          color={
            challenge.claimable
              ? "var(--color-lime)"
              : challenge.expired
                ? "var(--color-danger)"
                : undefined
          }
        />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/60 pt-2.5">
        <span className="flex items-center gap-1 text-[10px] text-dim">
          <Clock3 className="size-3" />
          {challenge.claimable
            ? `Claim by ${claimDeadline(challenge.claim_by)}`
            : challenge.expired
              ? "Claim window closed"
              : `Ends ${claimDeadline(challenge.expires_at)}`}
        </span>
        {challenge.claimable ? (
          <Button
            size="sm"
            onClick={() => onClaim(challenge)}
            loading={busy}
            disabled={busy}
          >
            <Gift className="size-3.5" /> Claim
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

export function AchievementsPage() {
  const toast = useToast();
  const { user } = useAuth();
  const { data, loading, error, refetch } = useApi<AchievementsPayload>(
    "/achievements",
  );
  const [claiming, setClaiming] = useState<number | null>(null);
  const claim = async (challenge: AchievementChallenge) => {
    setClaiming(challenge.id);
    try {
      const result = await api.post<{ awarded_xp: number }>(
        `/achievements/challenges/${challenge.id}/claim`,
      );
      toast.push(
        result.awarded_xp > 0
          ? `Challenge claimed: +${result.awarded_xp} XP`
          : "Challenge claimed.",
        "success",
      );
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof Error ? err.message : "Could not claim this challenge.",
        "error",
      );
    } finally {
      setClaiming(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-52" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="p-6">
        <p className="text-sm font-semibold text-ink">
          Could not load achievements
        </p>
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
        <p className="text-sm font-semibold text-ink">
          Achievements are disabled
        </p>
        <p className="mt-1 text-[11px] text-muted">
          Badges and challenges are not enabled for this deployment yet.
        </p>
        <Link to="/study" className="mt-3 inline-block">
          <Button size="sm" variant="secondary">
            <ArrowLeft className="size-3.5" /> Back to Study
          </Button>
        </Link>
      </Card>
    );
  }

  const claimable = data.challenges.filter((item) => item.claimable);
  const active = data.challenges.filter((item) => !item.claimed);
  const exclusiveTitles = new Set(data.exclusive_titles ?? []);
  const platform = user?.platform_features ?? {};
  const rewardsOn =
    (user?.gamification_enabled ?? true) && (platform.rewards ?? false);
  const leaderboardsOn =
    (user?.gamification_enabled ?? true) && (platform.leaderboards ?? false);

  return (
    <div className="space-y-5">
      <header>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Study
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <Trophy className="size-3.5" /> Your progress
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Achievements
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Badges and challenges for studying, keeping streaks alive and using
          the ISA simulator. No leaderboards — this is your own shelf.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {user?.id ? (
            <Link
              to={`/pulse/${user.id}`}
              className="inline-flex items-center gap-1 text-[11px] text-sky hover:underline"
            >
              View public profile →
            </Link>
          ) : null}
          {leaderboardsOn ? (
            <Link
              to="/leaderboards"
              className="inline-flex items-center gap-1 text-[11px] text-amber hover:underline"
            >
              <Trophy className="size-3" /> Opt-in leaderboards →
            </Link>
          ) : null}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
            Badges
          </p>
          <p className="mt-1 text-2xl font-semibold text-lime">
            {data.summary.badges_earned}
            <span className="text-sm font-normal text-dim">
              /{data.summary.badges_total}
            </span>
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
            Level
          </p>
          <p className="mt-1 text-2xl font-semibold text-sky">
            {data.summary.level}
          </p>
          <p className="mt-0.5 text-[10px] text-dim">
            {data.summary.total_xp.toLocaleString()} XP
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
            Study streak
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-semibold text-amber">
            <Flame className="size-4" /> {data.summary.current_streak}
          </p>
          <p className="mt-0.5 text-[10px] text-dim">
            Best {data.summary.best_streak} days
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
            Ready to claim
          </p>
          <p className="mt-1 text-2xl font-semibold text-lime">
            {data.summary.claimable_challenges}
          </p>
          <p className="mt-0.5 text-[10px] text-dim">
            {data.summary.total_reviews.toLocaleString()} cards reviewed
          </p>
        </Card>
      </div>

      {rewardsOn && data.titles.length ? (
        <Card className="border-amber/25 bg-amber/[0.04] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="size-4 text-amber" />
            <span className="text-xs font-semibold text-ink">Titles</span>
            {data.titles.map((title) => {
              const exclusive = exclusiveTitles.has(title);
              return (
                <Badge
                  key={title}
                  tone={exclusive ? "lime" : "amber"}
                  className={
                    exclusive
                      ? "founder-title"
                      : data.active_title === title
                        ? "ring-1 ring-lime/60"
                        : undefined
                  }
                >
                  {exclusive ? <Crown className="size-3" /> : null}
                  {title}
                  {data.active_title === title ? " · equipped" : ""}
                </Badge>
              );
            })}
          </div>
        </Card>
      ) : null}

      {rewardsOn ? (
        <Card className="border-lime/25 bg-lime/[0.04] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl border border-lime/25 bg-lime/10 text-lime">
              <Gift className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Your rewards shelf</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                Open the weekly chest, protect a missed day with a freeze token,
                and equip frames, accents, Jago outfits and cosmetic titles.
              </p>
            </div>
            <Link to="/rewards">
              <Button size="sm">
                <Gift className="size-3.5" /> Open Rewards
              </Button>
            </Link>
          </div>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Challenges"
          subtitle="Progress resets daily, weekly, or after a one-off window."
          icon={<Target className="size-4" />}
          action={
            claimable.length ? (
              <Badge tone="lime">{claimable.length} ready</Badge>
            ) : null
          }
        />
        <div className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3">
          {active.length ? (
            active.map((challenge) => (
              <ChallengeCard
                key={challenge.id}
                challenge={challenge}
                busy={claiming === challenge.id}
                onClaim={(item) => void claim(item)}
              />
            ))
          ) : (
            <p className="text-[11px] text-muted">
              No active challenges right now. Come back after your next study
              session.
            </p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Badge shelf"
          subtitle="Earned badges stay forever. Locked badges show their next step."
          icon={<Award className="size-4" />}
          action={
            <Badge tone="muted">
              {data.summary.badges_earned}/{data.summary.badges_total}
            </Badge>
          }
        />
        <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">
          {data.badges.map((badge) => (
            <BadgeCard
              key={badge.key}
              badge={badge}
              showTitleReward={rewardsOn}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}
