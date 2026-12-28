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
      data-tooltip={source}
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
          Weekly chests and cosmetics are not enabled on this deployment yet.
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

  return (
    <div className="space-y-5">
      <header>
        <Link
          to="/achievements"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Achievements
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <Gift className="size-3.5" /> Collectibles
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Rewards</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Weekly chests, streak freeze tokens and a shelf of cosmetics. Every
          chest shows its contents before you claim it — no purchases, random
          draws, cash or real-world prizes.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
            Freeze tokens
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-semibold text-sky">
            <Snowflake className="size-5" /> {data.wallet.streak_freezes}
          </p>
          <p className="mt-0.5 text-[10px] text-dim">
            {data.wallet.max_streak_freezes} max · {data.wallet.freezes_used} used
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
            Chests opened
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-semibold text-amber">
            <Gift className="size-5" /> {data.wallet.chests_claimed}
          </p>
          <p className="mt-0.5 text-[10px] text-dim">
            Next: chest #{data.next_chest_number}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
            This week
          </p>
          <p className="mt-1 text-2xl font-semibold text-lime">
            {data.weekly.active_days}/{data.weekly.active_days_target}
          </p>
          <p className="mt-0.5 text-[10px] text-dim">
            active days · {data.weekly.reviews} reviews
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
            Active title
          </p>
          <p className="mt-1 truncate text-lg font-semibold text-ink">
            {data.active_title || "No title"}
          </p>
          <p className="mt-0.5 text-[10px] text-dim">
            {frameMeta?.label ?? "No frame"} · {themeMeta?.label ?? "Pulse Lime"}
          </p>
        </Card>
      </div>

      <Card className={data.weekly.claimed ? "" : "border-amber/25"}>
        <CardHeader
          title={`Weekly chest #${data.weekly.chest_number}`}
          subtitle={`${shortDate(data.weekly.week_start)} – ${shortDate(
            data.weekly.week_end,
          )} · study on ${data.weekly.active_days_target} days or review ${data.weekly.reviews_target} cards`}
          icon={<Gift className="size-4" />}
          action={
            <Badge
              tone={
                data.weekly.claimed
                  ? "lime"
                  : data.weekly.eligible
                    ? "amber"
                    : "muted"
              }
            >
              {data.weekly.claimed
                ? "Claimed"
                : data.weekly.eligible
                  ? "Ready"
                  : "Locked"}
            </Badge>
          }
        />
        <div className="grid gap-5 p-5 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between text-[10px] text-dim">
                  <span>Active study days</span>
                  <span>
                    {data.weekly.active_days}/{data.weekly.active_days_target}
                  </span>
                </div>
                <ProgressBar
                  value={dayProgress}
                  label="Weekly active days"
                  className="mt-1.5"
                  color={data.weekly.active_days >= data.weekly.active_days_target ? "var(--color-lime)" : "var(--color-amber)"}
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-[10px] text-dim">
                  <span>Card reviews</span>
                  <span>
                    {data.weekly.reviews}/{data.weekly.reviews_target}
                  </span>
                </div>
                <ProgressBar
                  value={reviewProgress}
                  label="Weekly reviews"
                  className="mt-1.5"
                  color={data.weekly.reviews >= data.weekly.reviews_target ? "var(--color-lime)" : "var(--color-sky)"}
                />
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Either route opens the chest. Hitting {data.weekly.reviews_target}{" "}
              reviews before you open it adds a{" "}
              <span className="font-semibold text-amber">
                +{data.weekly.goal_bonus_xp} XP
              </span>{" "}
              bonus.
            </p>

            <div className="mt-4 rounded-xl border border-line/70 bg-elevated/30 p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
                {data.weekly.claimed ? "You received" : "You will receive"}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {rewardLine(chestReward)}
              </p>
              {chestReward.cosmetics.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {chestReward.cosmetics.map((item) => (
                    <RewardChip
                      key={`${item.kind}:${item.key}`}
                      kind={item.kind}
                      label={item.label}
                      source={item.source}
                    />
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-[10px] text-dim">
                  Base XP and a freeze token this week. The next fixed cosmetic
                  is shown below.
                </p>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={() => void claim()}
                loading={claiming}
                disabled={claiming || data.weekly.claimed || !data.weekly.eligible}
              >
                <Gift className="size-3.5" />
                {data.weekly.claimed
                  ? "Claimed this week"
                  : data.weekly.eligible
                    ? "Open weekly chest"
                    : "Keep studying"}
              </Button>
              {data.weekly.claimed_at ? (
                <span className="text-[10px] text-dim">
                  Claimed {new Date(data.weekly.claimed_at).toLocaleString()}
                </span>
              ) : null}
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-sky/20 bg-sky/[0.04] p-3">
              <Snowflake className="mt-0.5 size-4 shrink-0 text-sky" />
              <p className="text-[10px] leading-relaxed text-muted">
                Freeze tokens are spent from the streak calendar when you choose
                a missed day. They do not expire, and extra tokens stop at the
                wallet cap.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-line/70 bg-elevated/20 p-3.5">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
              <CalendarDays className="size-3.5" /> Fixed chest track
            </p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted">
              Every chest includes +30 XP and 1 freeze token, plus any milestone
              below. The weekly goal adds +10 XP; a full freeze wallet turns the
              token into +10 XP.
            </p>
            <div className="mt-2 space-y-2">
              {data.upcoming.map((item) => (
                <div
                  key={item.chest_number}
                  className="flex items-start gap-2 rounded-lg border border-line/60 bg-surface/60 px-2.5 py-2"
                >
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-amber/30 bg-amber/10 text-[9px] font-bold text-amber">
                    {item.chest_number}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-ink">
                      Chest #{item.chest_number}
                    </p>
                    {item.cosmetics.length ? (
                      <p className="text-[10px] leading-relaxed text-muted">
                        {item.cosmetics.map((entry) => entry.label).join(" · ")}
                      </p>
                    ) : (
                      <p className="text-[10px] text-dim">
                        +30 XP · 1 freeze token · +10 XP if the weekly goal is met
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-dim">
              This track is identical for everyone and does not change when you
              open a chest.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Profile frames"
          subtitle="Frames from badges and the fixed weekly chest track."
          icon={<Frame className="size-4" />}
          action={<Badge tone="amber">{frameMeta?.label ?? "None"}</Badge>}
        />
        <div className="grid grid-cols-2 gap-3 p-5 lg:grid-cols-4">
          {data.frames.map((frame) => {
            const active = data.equipped.frame === frame.key;
            return (
              <div
                key={frame.key}
                className={`rounded-xl border p-3 ${
                  active
                    ? "border-lime/40 bg-lime/[0.07]"
                    : "border-line/70 bg-elevated/20"
                }`}
              >
                <span className="relative mx-auto flex size-24 items-center justify-center">
                  <span
                    className={`absolute flex items-center justify-center rounded-full border border-line bg-elevated text-sm font-semibold text-ink ${
                      frame.key === "none" ? "inset-0" : "inset-[21%]"
                    }`}
                  >
                    {user?.photo && !photoBroken ? (
                      <img
                        src={user.photo}
                        alt=""
                        onError={() => setPhotoBroken(true)}
                        className="size-full rounded-full object-cover"
                      />
                    ) : (
                      initials(user?.name ?? user?.email ?? "P")
                    )}
                  </span>
                  <ProfileFrame
                    variant={frame.key as ProfileFrameKey}
                    className={`absolute inset-0 size-full ${
                      frame.owned ? "" : "grayscale"
                    }`}
                    glow={active && Boolean(user?.is_owner)}
                  />
                </span>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">{frame.label}</p>
                  {active ? <Badge tone="lime">Equipped</Badge> : null}
                </div>
                <p className="mt-1 text-[10px] leading-relaxed text-muted">
                  {frame.description}
                </p>
                {frame.owned && !active ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-2 w-full"
                    onClick={() => void equip("frame", frame.key)}
                    loading={equipping === `frame:${frame.key}`}
                  >
                    <Check className="size-3.5" /> Equip
                  </Button>
                ) : !frame.owned ? (
                  <span className="mt-2 inline-flex items-center gap-1 text-[10px] text-dim">
                    <Lock className="size-3" /> {frame.source}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Themes & accents"
            subtitle="One primary accent across buttons, rings and highlights."
            icon={<Palette className="size-4" />}
            action={<Badge tone="amber">{themeMeta?.label ?? "Pulse Lime"}</Badge>}
          />
          <div className="grid grid-cols-2 gap-3 p-5">
            {data.themes.map((theme) => {
              const active = data.equipped.theme === theme.key;
              const meta = ACCENTS.find((accent) => accent.key === theme.key);
              return (
                <div
                  key={theme.key}
                  className={`rounded-xl border p-3 ${
                    active
                      ? "border-lime/40 bg-lime/[0.07]"
                      : "border-line/70 bg-elevated/20"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="size-9 shrink-0 rounded-full border border-white/15"
                      style={{ background: meta?.swatch ?? "#c9f56d" }}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs font-semibold text-ink">
                          {theme.label}
                        </p>
                        {active ? <Badge tone="lime">Active</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-[10px] text-muted">
                        {theme.description}
                      </p>
                    </div>
                  </div>
                  {theme.owned && !active ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-3 w-full"
                      onClick={() => void equip("theme", theme.key)}
                      loading={equipping === `theme:${theme.key}`}
                    >
                      <Check className="size-3.5" /> Apply accent
                    </Button>
                  ) : !theme.owned ? (
                    <span className="mt-3 inline-flex items-center gap-1 text-[10px] text-dim">
                      <Lock className="size-3" /> {theme.source}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Jago cosmetics"
            subtitle="Dress the companion for exam season and late-night revision."
            icon={<Sparkles className="size-4" />}
            action={<Badge tone="amber">{jagoMeta?.label ?? "Classic"}</Badge>}
          />
          <div className="grid gap-3 p-5 sm:grid-cols-2">
            {data.jago.map((item) => {
              const active = data.equipped.jago === item.key;
              return (
                <div
                  key={item.key}
                  className={`rounded-xl border p-3 ${
                    active
                      ? "border-lime/40 bg-lime/[0.07]"
                      : "border-line/70 bg-elevated/20"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <JagoFullBody
                      className={`h-[80px] w-auto shrink-0 ${item.owned ? "" : "grayscale"}`}
                      cosmetic={item.key}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs font-semibold text-ink">
                          {item.label}
                        </p>
                        {active ? <Badge tone="lime">Worn</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-muted">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  {item.owned && !active ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-2 w-full"
                      onClick={() => void equip("jago", item.key)}
                      loading={equipping === `jago:${item.key}`}
                    >
                      <Check className="size-3.5" /> Wear
                    </Button>
                  ) : !item.owned ? (
                    <span className="mt-2 inline-flex items-center gap-1 text-[10px] text-dim">
                      <Lock className="size-3" /> {item.source}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Cosmetic titles"
          subtitle="Pick one title for your public Pulse profile. Badge titles stay available."
          icon={<Crown className="size-4" />}
          action={
            <Badge tone="amber">{data.active_title ?? "No title"}</Badge>
          }
        />
        <div className="grid grid-cols-2 gap-2 p-5 lg:grid-cols-3">
          {data.titles.map((title) => {
            const active =
              (data.equipped.title || "") ===
              (title.key === "none" ? "" : title.label);
            return (
              <div
                key={title.key}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${
                  active
                    ? "border-lime/40 bg-lime/[0.07]"
                    : "border-line/70 bg-elevated/20"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-ink">
                    {title.label}
                  </p>
                  <p className="truncate text-[10px] text-muted">
                    {title.owned ? title.description : title.source}
                  </p>
                </div>
                {active ? (
                  <Badge tone="lime">Active</Badge>
                ) : title.owned ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void equip("title", title.key)}
                    loading={equipping === `title:${title.key}`}
                  >
                    Equip
                  </Button>
                ) : (
                  <Lock className="size-3.5 shrink-0 text-dim" />
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="border-sky/20 bg-sky/[0.04] p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-sky" />
          <div>
            <p className="text-xs font-semibold text-ink">Rewards, not commerce</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {data.disclosure} Streak freeze tokens protect one missed study day
              each. Cosmetics are visual only and never change your attendance,
              marks, grades or XP curve.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-dim">
              <span className="inline-flex items-center gap-1">
                <Trophy className="size-3 text-amber" /> {data.wallet.chests_claimed} chests
              </span>
              <span className="inline-flex items-center gap-1">
                <Snowflake className="size-3 text-sky" /> {data.wallet.streak_freezes} freezes
              </span>
              <span className="inline-flex items-center gap-1">
                <Zap className="size-3 text-lime" /> Fixed XP, no draw
              </span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
