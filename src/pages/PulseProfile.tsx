import {
  ArrowLeft,
  Crown,
  Flame,
  Lock,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { BadgeMedal } from "../components/BadgeArt";
import { ProfileFrame } from "../components/ProfileFrame";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
} from "../components/ui";
import { useAuth } from "../context/Auth";
import { initials } from "../lib/format";
import type { PulseProfile } from "../lib/types";
import { useApi } from "../lib/useApi";
import type { ProfileFrameKey } from "../lib/profileFrame";

function joined(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

export function PulseProfilePage() {
  const { userId } = useParams();
  const id = Number(userId);
  const { user } = useAuth();
  const [photoBroken, setPhotoBroken] = useState(false);
  const { data, loading, error, refetch } = useApi<PulseProfile>(
    Number.isFinite(id) && id > 0 ? `/profile/${id}` : null,
  );

  if (!Number.isFinite(id) || id <= 0) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={<Lock className="size-4" />}
          title="Profile link not valid"
          body="Open a student from the section directory to see their Pulse profile."
        />
      </Card>
    );
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={<Lock className="size-4" />}
          title="This profile is not available"
          body="It may be private, limited to another section or course, or the student has hidden it."
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  }

  if (!data) return null;

  const frame = data.frame as ProfileFrameKey;
  const exclusiveTitles = new Set(data.exclusive_titles ?? []);
  const secondary =
    data.display_name && data.display_name !== data.name
      ? data.display_name
      : null;
  const classLine = [
    data.class_name,
    data.program,
    data.branch,
    data.section,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-5">
      <header>
        <Link
          to="/section"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Section
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <Sparkles className="size-3.5" /> Pulse profile
        </p>
      </header>

      <Card>
        <div className="flex flex-col items-center gap-5 p-6 sm:flex-row sm:items-start">
          <div className="relative flex size-32 shrink-0 items-center justify-center">
            <span className="absolute inset-[21%] flex items-center justify-center overflow-hidden rounded-full border border-line bg-elevated text-2xl font-semibold text-ink">
              {data.photo && !photoBroken ? (
                <img
                  src={data.photo}
                  alt=""
                  onError={() => setPhotoBroken(true)}
                  className="size-full rounded-full object-cover"
                />
              ) : (
                initials(data.name)
              )}
            </span>
            <ProfileFrame
              variant={frame}
              className="absolute inset-0 size-full"
              glow={data.frame_glow}
            />
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h1 className="text-2xl font-semibold tracking-tight text-ink">
                {data.name}
              </h1>
              {data.active_title ? (
                <Badge
                  tone={exclusiveTitles.has(data.active_title) ? "lime" : "amber"}
                  className={
                    exclusiveTitles.has(data.active_title)
                      ? "founder-title"
                      : undefined
                  }
                >
                  {exclusiveTitles.has(data.active_title) ? (
                    <Crown className="size-3" />
                  ) : null}
                  {data.active_title}
                </Badge>
              ) : null}
              {data.is_self ? <Badge tone="lime">You</Badge> : null}
            </div>
            {secondary ? (
              <p className="mt-0.5 text-sm text-muted">{secondary}</p>
            ) : null}
            {data.bio ? (
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted sm:mx-0">
                {data.bio}
              </p>
            ) : null}
            {classLine ? (
              <p className="mt-3 text-[11px] text-dim">{classLine}</p>
            ) : null}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-[10px] text-dim sm:justify-start">
              <span>Joined {joined(data.joined_at)}</span>
              <span className="inline-flex items-center gap-1">
                <Trophy className="size-3" /> {data.badges?.length ?? 0} badges
              </span>
            </div>
            {data.is_self ? (
              <Link to="/settings" className="mt-4 inline-block">
                <Button size="sm" variant="secondary">
                  Edit profile
                </Button>
              </Link>
            ) : null}
          </div>
        </div>
      </Card>

      {data.stats ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
              Level
            </p>
            <p className="mt-1 text-2xl font-semibold text-sky">
              {data.stats.level}
            </p>
            <p className="mt-0.5 text-[10px] text-dim">
              {data.stats.total_xp.toLocaleString()} XP
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
              Study streak
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-2xl font-semibold text-amber">
              <Flame className="size-4" /> {data.stats.current_streak}
            </p>
            <p className="mt-0.5 text-[10px] text-dim">
              Best {data.stats.best_streak} days
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
              Cards reviewed
            </p>
            <p className="mt-1 text-2xl font-semibold text-lime">
              {data.stats.total_reviews.toLocaleString()}
            </p>
            <p className="mt-0.5 text-[10px] text-dim">
              {data.stats.imported_decks} imported deck
              {data.stats.imported_decks === 1 ? "" : "s"}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
              ISA mocks
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-2xl font-semibold text-ink">
              <Target className="size-4 text-sky" /> {data.stats.mock_attempts}
            </p>
            <p className="mt-0.5 text-[10px] text-dim">
              {data.stats.media_decks} media deck
              {data.stats.media_decks === 1 ? "" : "s"}
            </p>
          </Card>
        </div>
      ) : null}

      {data.badges || (data.titles && data.titles.length) ? (
        <Card>
          <CardHeader
            title="Achievements"
            subtitle="Badges and titles earned on PESU Pulse"
            icon={<Trophy className="size-4" />}
            action={
              <Badge tone="amber">
                {data.badges?.length ?? 0} earned
              </Badge>
            }
          />
          {data.badges && data.badges.length ? (
            <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.badges.map((badge) => (
                <div
                  key={badge.key}
                  className="rounded-xl border border-line/70 bg-elevated/25 p-3"
                >
                  <div className="flex items-center gap-3">
                    <BadgeMedal
                      badgeKey={badge.key}
                      tier={badge.tier}
                      size={84}
                      className="shrink-0"
                      glow={
                        data.is_self &&
                        data.is_owner &&
                        badge.key === "streak_100"
                      }
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">
                        {badge.title}
                      </p>
                      <p className="mt-1 text-[10px] leading-relaxed text-muted">
                        {badge.description}
                      </p>
                      {badge.title_reward ? (
                        <p className="mt-1 text-[10px] text-amber">
                          Title: {badge.title_reward}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5 text-[11px] text-muted">
              No badges earned yet.
            </div>
          )}
          {data.titles && data.titles.length ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-line/60 px-5 py-3">
              <span className="text-[10px] uppercase tracking-[0.14em] text-dim">
                Titles
              </span>
              {data.titles.map((title) => {
                const exclusive = exclusiveTitles.has(title);
                return (
                  <Badge
                    key={title}
                    tone={exclusive ? "lime" : "amber"}
                    className={exclusive ? "founder-title" : undefined}
                  >
                    {exclusive ? <Crown className="size-3" /> : null}
                    {title}
                  </Badge>
                );
              })}
            </div>
          ) : null}
        </Card>
      ) : null}

      {data.stats === null &&
      data.badges === null &&
      !(data.titles && data.titles.length) ? (
        <Card className="p-5">
          <p className="text-xs font-medium text-ink">
            This student keeps their study details private.
          </p>
          <p className="mt-1 text-[11px] text-muted">
            Their profile is visible, but badges, titles and stats are hidden.
          </p>
        </Card>
      ) : null}

      {user?.id === data.id ? (
        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Zap className="size-4 text-lime" />
            <p className="text-xs text-muted">
              This is your public profile. Choose what is visible in Settings.
            </p>
            <Link to="/settings" className="ml-auto">
              <Button size="sm" variant="secondary">
                Profile settings
              </Button>
            </Link>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
