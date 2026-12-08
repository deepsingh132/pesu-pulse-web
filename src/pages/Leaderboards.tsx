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

