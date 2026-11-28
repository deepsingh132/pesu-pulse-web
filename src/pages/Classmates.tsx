import { GraduationCap, Lock, Megaphone, MessageCircle, Send, Trash2, Trophy, Users } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
} from "../components/ui";
import {
  ClassPulse,
  SectionDoubts,
  SectionPolls,
  SectionPosts,
  SectionSharedDecks,
} from "../components/section";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { initials, pct, relativeTime } from "../lib/format";
import type { SectionMember, SectionNotice, SectionPayload } from "../lib/types";
import { useApi } from "../lib/useApi";

function Avatar({ member }: { member: Pick<SectionMember, "photo" | "name"> }) {
  const [broken, setBroken] = useState(false);
  if (member.photo && !broken) {
    return (
      <img
        src={member.photo}
        alt=""
        onError={() => setBroken(true)}
        className="size-10 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-semibold text-ink">
      {initials(member.name)}
    </span>
  );
}

const MEDAL = ["text-lime", "text-ink", "text-amber"];

function Leaderboard({ data }: { data: SectionPayload["leaderboard"] }) {
  return (
    <Card>
      <CardHeader
        title="Section leaderboard"
        subtitle="Ranked by overall attendance, among classmates who chose to share it"
        icon={<Trophy className="size-4" />}
        action={
          <Badge tone="muted">
            {data.sharing} sharing
          </Badge>
        }
      />
      {data.entries.length === 0 ? (
        <EmptyState
          title="Nobody is sharing yet"
          body="Turn on “Share my attendance percentage” in Settings to appear here."
        />
      ) : (
        <div className="divide-y divide-line/60">
          {data.entries.map((entry) => (
            <div
              key={entry.id}
              className={`flex items-center gap-3 px-5 py-2.5 ${
                entry.is_self ? "bg-lime/[0.04]" : ""
              }`}
            >
              <span
                className={`w-6 shrink-0 text-center font-mono text-sm font-semibold ${
                  MEDAL[entry.rank - 1] ?? "text-dim"
                }`}
              >
                {entry.rank}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">
                  {entry.name}
                  {entry.is_self ? (
                    <span className="ml-1.5 rounded bg-lime/15 px-1 py-0.5 text-[9px] uppercase tracking-wider text-lime">
                      you
                    </span>
                  ) : null}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-line/70">
                    <div
                      className="h-full rounded-full bg-lime/70"
                      style={{ width: `${Math.min(100, entry.percentage)}%` }}
                    />
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-muted">
                    {entry.attended}/{entry.total}
                  </span>
                </div>
              </div>
              <span className="w-14 shrink-0 text-right font-mono text-sm font-semibold text-lime">
                {pct(entry.percentage)}
              </span>
            </div>
          ))}
        </div>
      )}
      {data.entries.length > 0 && !data.you_share ? (
        <p className="border-t border-line/70 px-5 py-3 text-[11px] text-dim">
          You are not in this list yet — enable “Share my attendance percentage” in
          Settings to join.
        </p>
      ) : null}
    </Card>
  );
}

const NOTICE_TILTS = [-1.1, 0.8, -0.5, 1.2, -0.9, 0.5];
const NOTICE_PINS = ["#c9f56d", "#ff7d72", "#7cc7ff", "#f5c451"];

