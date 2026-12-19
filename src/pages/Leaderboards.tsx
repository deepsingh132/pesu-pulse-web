import {
  ArrowLeft,
  Award,
  CalendarDays,
  Clock3,
  Eye,
  Globe2,
  Medal,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Skeleton,
  Toggle,
  cx,
} from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { relativeTime, shortDate } from "../lib/format";
import type {
  LeaderboardEntry,
  LeaderboardPayload,
  LeaderboardScope,
  LeaderboardWindow,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const WINDOWS: { key: LeaderboardWindow; label: string }[] = [
  { key: "weekly", label: "This week" },
  { key: "all_time", label: "All time" },
];

const RANK_TONE = [
  "border-amber/40 bg-amber/[0.07] text-amber",
  "border-sky/35 bg-sky/[0.06] text-sky",
  "border-danger/30 bg-danger/[0.05] text-danger",
];

function AnonymousBadge() {
  return <Badge tone="muted">Alias</Badge>;
}

function Podium({ entries }: { entries: LeaderboardEntry[] }) {
  if (!entries.length) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {entries.slice(0, 3).map((entry) => (
        <Card
          key={entry.rank}
          className={cx(
            "p-4",
            entry.rank === 1
              ? "border-amber/35 bg-amber/[0.04]"
              : entry.is_me
                ? "border-lime/30 bg-lime/[0.04]"
                : "",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className={cx(
                "flex size-8 items-center justify-center rounded-lg border",
                RANK_TONE[entry.rank - 1] ?? "border-line text-dim",
              )}
            >
              {entry.rank === 1 ? (
                <Trophy className="size-4" />
              ) : (
                <Medal className="size-4" />
              )}
            </span>
            <span className="font-mono text-[10px] text-dim">#{entry.rank}</span>
          </div>
          <p className="mt-3 truncate text-sm font-semibold text-ink">
            {entry.display}
            {entry.is_me ? (
              <span className="ml-1.5 rounded bg-lime/15 px-1 py-0.5 text-[9px] uppercase tracking-wider text-lime">
                you
              </span>
            ) : null}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-dim">
            {entry.anonymous ? <AnonymousBadge /> : null}
            <span>{entry.active_days} active days</span>
            <span>·</span>
            <span>{entry.reviews} reviews</span>
          </p>
          <p className="mt-3 flex items-baseline gap-1 text-2xl font-semibold text-lime">
            {entry.points.toLocaleString()}
            <span className="text-[11px] font-normal text-dim">XP</span>
          </p>
        </Card>
      ))}
    </div>
  );
}

function RankRow({ entry }: { entry: LeaderboardEntry }) {
  return (
    <div
      className={cx(
        "grid grid-cols-[2rem_1fr_auto] items-center gap-3 px-5 py-3 sm:grid-cols-[2rem_1fr_4rem_4rem_4rem_5.5rem]",
        entry.is_me ? "bg-lime/[0.05]" : "",
      )}
    >
      <span className="text-center font-mono text-xs text-dim">{entry.rank}</span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5 truncate text-sm text-ink">
          <span className="truncate">{entry.display}</span>
          {entry.anonymous ? <AnonymousBadge /> : null}
          {entry.is_me ? (
            <span className="rounded bg-lime/15 px-1 py-0.5 text-[9px] uppercase tracking-wider text-lime">
              you
            </span>
          ) : null}
        </p>
        <p className="mt-0.5 text-[10px] text-dim sm:hidden">
          {entry.active_days} active days · {entry.reviews} reviews
          {entry.earliest_achievement
            ? ` · first badge ${shortDate(entry.earliest_achievement)}`
            : ""}
        </p>
      </div>
      <span className="text-right font-mono text-sm font-semibold text-lime">
        {entry.points.toLocaleString()}
      </span>
      <span className="hidden text-right font-mono text-[11px] text-muted sm:block">
        {entry.active_days}
      </span>
      <span className="hidden text-right font-mono text-[11px] text-muted sm:block">
        {entry.reviews}
      </span>
      <span className="hidden text-right text-[10px] text-dim sm:block">
        {entry.earliest_achievement
          ? shortDate(entry.earliest_achievement)
          : "—"}
      </span>
    </div>
  );
}

function VisibilityPanel({
  data,
  onSaved,
}: {
  data: LeaderboardPayload;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [optIn, setOptIn] = useState(data.opted_in);
  const [display, setDisplay] = useState<"name" | "alias">(data.display_mode);
  const [alias, setAlias] = useState(data.alias);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOptIn(data.opted_in);
    setDisplay(data.display_mode);
    setAlias(data.alias);
  }, [data.opted_in, data.display_mode, data.alias]);

  if (data.is_staff) {
    return (
      <Card className="border-sky/20 bg-sky/[0.03] p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldCheck className="size-4 text-sky" /> Staff accounts are excluded
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          Admins and staff never appear on a leaderboard, even if they opt in.
          You can still view every scope.
        </p>
      </Card>
    );
  }

  async function save() {
    if (optIn && display === "alias" && alias.trim().length < 2) {
      toast.push("Choose an alias with at least 2 characters.", "error");
      return;
    }
    setSaving(true);
    try {
      await api.patch("/settings", {
        leaderboard_opt_in: optIn,
        leaderboard_display: display,
        leaderboard_alias: alias.trim(),
      });
      toast.push(
        optIn ? "Leaderboard visibility updated." : "You are hidden from leaderboards.",
        "success",
      );
      await onSaved();
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not update leaderboard visibility.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-lime/20">
      <CardHeader
        title="Your visibility"
        subtitle="Leaderboards are opt-in only. You choose the name other students see."
        icon={<Eye className="size-4" />}
        action={
          <Badge tone={data.opted_in ? "lime" : "muted"}>
            {data.opted_in ? "On the board" : "Hidden"}
          </Badge>
        }
      />
      <div className="space-y-3 p-4">
        <Toggle
          label="Show me on leaderboards"
          description="Only eligible, opted-in students are ranked. Admins and staff are always excluded."
          checked={optIn}
          onChange={setOptIn}
        />
        {optIn ? (
          <>
            <Field
              label="Display as"
              hint="Your real name only comes from your PESU profile display name. Email and SRN are never shown."
            >
              <select
                value={display}
                onChange={(event) =>
                  setDisplay(event.target.value as "name" | "alias")
                }
                className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
              >
                <option value="name">My display name</option>
                <option value="alias">Anonymous alias</option>
              </select>
            </Field>
            {display === "alias" ? (
              <Field
                label="Alias"
                hint="2–32 characters. Avoid using your SRN, email or phone number."
              >
                <Input
                  value={alias}
                  maxLength={32}
                  onChange={(event) => setAlias(event.target.value)}
                  placeholder="Quiet Otter"
                />
              </Field>
            ) : null}
          </>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" loading={saving} onClick={() => void save()}>
            Save visibility
          </Button>
          {data.opted_in ? (
            <span className="text-[10px] text-dim">
              You currently rank #{data.me?.rank ?? "—"} in{" "}
              {data.scope_label}.
            </span>
          ) : null}
        </div>
        <p className="text-[11px] leading-relaxed text-dim">
          Only XP, active study days, review counts and the date of your first
          badge are used. Attendance, marks, grades, SRN and email never enter a
          leaderboard snapshot.
        </p>
      </div>
    </Card>
  );
}

export function LeaderboardsPage() {
  const [scope, setScope] = useState<LeaderboardScope | "">("");
  const [window, setWindow] = useState<LeaderboardWindow>("weekly");
  const [scopeTouched, setScopeTouched] = useState(false);
  const query = scope ? `scope=${scope}&window=${window}` : `window=${window}`;
  const { data, loading, error, refetch } = useApi<LeaderboardPayload>(
    `/leaderboards?${query}`,
    { pollMs: 60_000 },
  );

  useEffect(() => {
    if (!data || scopeTouched || !data.enabled) return;
    if (!scope || scope !== data.scope) setScope(data.scope);
  }, [data, scope, scopeTouched]);

  function chooseScope(next: LeaderboardScope) {
    setScopeTouched(true);
    setScope(next);
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Could not load leaderboards"
        body={error}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!data) return null;

  if (!data.enabled) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={<Trophy className="size-4" />}
          title="Leaderboards are disabled"
          body="Opt-in rankings are not enabled on this deployment yet."
          action={
            <Link to="/achievements">
              <Button size="sm" variant="secondary">
                <ArrowLeft className="size-3.5" /> Back to Achievements
              </Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const rest = data.entries.slice(3);
  const meOutsideTop = data.me && !data.me.in_top;
  const ttlMinutes = Math.max(1, Math.round(data.rules.snapshot_ttl_seconds / 60));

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
          <Trophy className="size-3.5" /> Leaderboards
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Opt-in study rankings
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Section, course and global boards for the current week or all time.
          Only students who choose to appear are ranked.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-dim">
          <Badge tone="muted">
            <ShieldCheck className="size-3" /> Opt-in only
          </Badge>
          <Badge tone="muted">No attendance · marks · grades · SRN</Badge>
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3" />
            Snapshot {relativeTime(data.updated_at)} · refreshes every{" "}
            {ttlMinutes} min
          </span>
        </div>
      </header>

      <VisibilityPanel data={data} onSaved={() => refetch(true)} />

      <Card className="flex flex-wrap items-center gap-2 p-3">
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {data.available_scopes.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={data.scope === option.key}
              onClick={() => chooseScope(option.key)}
              className={cx(
                "rounded-lg border px-3 py-1.5 text-xs transition",
                data.scope === option.key
                  ? "border-lime/40 bg-lime/10 text-ink"
                  : "border-line text-muted hover:bg-elevated hover:text-ink",
              )}
            >
              {option.key === "global" ? (
                <Globe2 className="mr-1 inline size-3.5" />
              ) : option.key === "course" ? (
                <Users className="mr-1 inline size-3.5" />
              ) : (
                <Users className="mr-1 inline size-3.5" />
              )}
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {WINDOWS.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={data.window === option.key}
              onClick={() => setWindow(option.key)}
              className={cx(
                "rounded-lg border px-3 py-1.5 text-xs transition",
                data.window === option.key
                  ? "border-sky/40 bg-sky/10 text-ink"
                  : "border-line text-muted hover:bg-elevated hover:text-ink",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-dim">
        <span>
          {data.scope_label} · {data.period.label} · {data.total} opted in
        </span>
        <span className="inline-flex items-center gap-1">
          <RefreshCw className={cx("size-3", loading && "animate-spin")} />
          {data.cached ? "Cached snapshot" : "Fresh snapshot"}
        </span>
      </div>

      {data.entries.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users className="size-4" />}
            title="Nobody has opted in here yet"
            body="Use Your visibility above to join this board, or ask a classmate to opt in from their leaderboard settings."
          />
        </Card>
      ) : (
        <>
          <Podium entries={data.entries} />

          {rest.length ? (
            <Card>
              <CardHeader
                title="Ranks"
                subtitle="Ranked by XP, then active days, reviews and earliest badge."
                icon={<Award className="size-4" />}
                action={<Badge tone="muted">Top {data.entries.length}</Badge>}
              />
              <div className="hidden grid-cols-[2rem_1fr_4rem_4rem_4rem_5.5rem] gap-3 border-b border-line/60 px-5 py-2 text-[9px] uppercase tracking-wider text-dim sm:grid">
                <span>Rank</span>
                <span>Student</span>
                <span className="text-right">XP</span>
                <span className="text-right">Active</span>
                <span className="text-right">Reviews</span>
                <span className="text-right">First badge</span>
              </div>
              <div className="divide-y divide-line/50">
                {rest.map((entry) => (
                  <RankRow key={entry.rank} entry={entry} />
                ))}
              </div>
            </Card>
          ) : null}

          {meOutsideTop && data.me ? (
            <Card className="border-lime/30 bg-lime/[0.04]">
              <div className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="flex size-9 items-center justify-center rounded-lg border border-lime/30 bg-lime/10 font-mono text-xs font-semibold text-lime">
                  #{data.me.rank}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">
                    Your position · {data.me.display}
                  </p>
                  <p className="text-[11px] text-dim">
                    {data.me.points.toLocaleString()} XP ·{" "}
                    {data.me.active_days} active days · {data.me.reviews} reviews
                  </p>
                </div>
                <Badge tone="lime">
                  <Zap className="size-3" /> You
                </Badge>
              </div>
            </Card>
          ) : null}
        </>
      )}

      <Card className="p-4">
        <div className="flex items-start gap-2.5">
          <CalendarDays className="mt-0.5 size-4 shrink-0 text-sky" />
          <p className="text-[11px] leading-relaxed text-dim">
            Weekly boards use IST Monday–Sunday. All-time boards include every
            day since joining. Snapshots are cached for {ttlMinutes} minutes so a
            page view never scans the whole activity table. Admins and staff are
            always excluded. Only display names, aliases, XP, active days,
            reviews and the date of your first badge are stored.
          </p>
        </div>
      </Card>
    </div>
  );
}
