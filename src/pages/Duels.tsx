import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Copy,
  Link2,
  Loader2,
  Pause,
  RefreshCw,
  ShieldCheck,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  XCircle,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  ProgressBar,
  Skeleton,
  cx,
} from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { initials, relativeTime } from "../lib/format";
import type {
  DuelDeck,
  DuelDecksPayload,
  DuelListPayload,
  DuelPreview,
  DuelState,
  DuelSummary,
  SectionPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";
import { useRealtime } from "../lib/useRealtime";

const RESULT_TONE = {
  win: { label: "Win", tone: "lime" as const },
  loss: { label: "Loss", tone: "danger" as const },
  draw: { label: "Draw", tone: "muted" as const },
};

function PlayerAvatar({
  name,
  photo,
  className = "size-10",
}: {
  name: string;
  photo: string | null;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className={cx("shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-semibold text-ink",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

function DuelStatusBadge({ status }: { status: DuelSummary["status"] }) {
  if (status === "active") return <Badge tone="lime">Live</Badge>;
  if (status === "pending") return <Badge tone="amber">Waiting</Badge>;
  if (status === "finished") return <Badge tone="muted">Finished</Badge>;
  return <Badge tone="muted">{status}</Badge>;
}

function ResultBadge({ result }: { result: DuelSummary["result"] }) {
  if (!result) return <Badge tone="muted">—</Badge>;
  const meta = RESULT_TONE[result];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

function endReasonLabel(reason: string): string {
  switch (reason) {
    case "completed":
      return "All ten questions completed.";
    case "forfeit":
      return "Opponent did not reconnect within 30 seconds.";
    case "abandoned":
      return "Both players left the duel.";
    case "declined":
      return "The invite was declined.";
    case "cancelled":
      return "The invite was cancelled.";
    case "expired":
      return "The invite expired.";
    default:
      return reason || "Duel ended.";
  }
}

function joinUrl(summary: DuelSummary): string {
  if (summary.join_url) return summary.join_url;
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/duels/join/${summary.code}`;
}

function copyText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  return Promise.reject(new Error("Clipboard unavailable"));
}

function RecordCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: "lime" | "danger" | "sky" | "amber";
}) {
  const toneClass = {
    lime: "text-lime",
    danger: "text-danger",
    sky: "text-sky",
    amber: "text-amber",
  }[tone];
  return (
    <Card className="p-4">
      <p className="text-[10px] uppercase tracking-[0.14em] text-dim">{label}</p>
      <p className={cx("mt-1 text-2xl font-semibold", toneClass)}>{value}</p>
    </Card>
  );
}

export function DuelsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useApi<DuelListPayload>("/duels", {
    pollMs: 2500,
  });
  const { data: deckData } = useApi<DuelDecksPayload>("/duels/decks");
  const { data: sectionData } = useApi<SectionPayload>("/section");
  const [deckId, setDeckId] = useState("");
  const [opponentId, setOpponentId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const decks = deckData?.decks ?? [];
  const playable = decks.filter((deck) => deck.playable);
  const members = (sectionData?.members ?? []).filter(
    (member) => !member.is_self && !member.blocked && !member.blocked_by_me,
  );

  useEffect(() => {
    if (deckId) return;
    if (playable.length) setDeckId(String(playable[0].id));
  }, [deckId, playable]);

  async function copy(value: string, label: string) {
    try {
      await copyText(value);
      toast.push(`${label} copied.`, "success");
    } catch {
      toast.push("Could not copy. Select the code or link manually.", "error");
    }
  }

  async function createDuel() {
    const id = Number(deckId);
    if (!id) {
      toast.push("Choose a playable deck first.", "error");
      return;
    }
    setBusy("create");
    try {
      const match = await api.post<DuelState>("/duels", {
        deck_id: id,
        ...(opponentId ? { opponent_id: Number(opponentId) } : {}),
      });
      navigate(`/duels/${match.id}`);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not create the duel.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function openInvite(codeValue: string) {
    const value = codeValue.trim().toUpperCase();
    if (value.length < 4) {
      toast.push("Enter the invite code you received.", "error");
      return;
    }
    navigate(`/duels/join/${value}`);
  }

  async function acceptInvite(match: DuelSummary) {
    setBusy(`accept-${match.id}`);
    try {
      const state = await api.post<DuelState>(`/duels/${match.id}/accept`);
      navigate(`/duels/${state.id}`);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not accept this duel.",
        "error",
      );
      await refetch(true);
    } finally {
      setBusy(null);
    }
  }

  async function declineInvite(match: DuelSummary) {
    setBusy(`decline-${match.id}`);
    try {
      await api.post(`/duels/${match.id}/decline`);
      toast.push("Invite declined.", "info");
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not decline the invite.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function cancelInvite(match: DuelSummary) {
    setBusy(`cancel-${match.id}`);
    try {
      await api.post(`/duels/${match.id}/cancel`);
      toast.push("Invite cancelled.", "info");
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not cancel the invite.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function rematch(match: DuelSummary) {
    setBusy(`rematch-${match.id}`);
    try {
      const state = await api.post<DuelState>(`/duels/${match.id}/rematch`);
      navigate(`/duels/${state.id}`);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not start a rematch.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Could not load Pulse Duel"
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
          icon={<Swords className="size-4" />}
          title="Pulse Duel is disabled"
          body="Invite-only duels are not enabled on this deployment yet."
          action={
            <Link to="/study">
              <Button size="sm" variant="secondary">
                <ArrowLeft className="size-3.5" /> Back to Study
              </Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const rules = data.rules;
  const active = data.active[0] ?? null;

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
          <Swords className="size-3.5" /> Pulse Duel
        </p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Invite-only flashcard duels
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Challenge one classmate to {rules.question_count} multiple-choice
              questions, {rules.seconds_per_question} seconds each. No
              matchmaking, ranks or leaderboards.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[10px] text-dim">
            <Badge tone="muted">
              <ShieldCheck className="size-3" /> Invite only
            </Badge>
            <Badge tone="muted">No scheduling impact</Badge>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <RecordCard label="Wins" value={data.record.wins} tone="lime" />
        <RecordCard label="Losses" value={data.record.losses} tone="danger" />
        <RecordCard label="Draws" value={data.record.draws} tone="sky" />
        <RecordCard
          label="Duel XP today"
          value={`${data.xp_today}/${rules.daily_xp_cap}`}
          tone="amber"
        />
      </div>

      {active ? (
        <Card className="flex flex-wrap items-center gap-3 border-lime/25 bg-lime/[0.04] p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-lime/30 bg-lime/10 text-lime">
            <Swords className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">
              Duel in progress against{" "}
              {active.opponent?.name ?? "your classmate"}
            </p>
            <p className="text-[11px] text-muted">
              {active.deck_title} · {active.my_score}–{active.opponent_score}
            </p>
          </div>
          <Link to={`/duels/${active.id}`}>
            <Button size="sm">
              Resume <ArrowRight className="size-3.5" />
            </Button>
          </Link>
        </Card>
      ) : null}

      {data.invites.length ? (
        <Card className="border-amber/25">
          <CardHeader
            title="Challenges for you"
            subtitle="Accept to start immediately. Invites expire after 30 minutes."
            icon={<UserPlus className="size-4" />}
            action={<Badge tone="amber">{data.invites.length} waiting</Badge>}
          />
          <div className="divide-y divide-line/60">
            {data.invites.map((invite) => (
              <div
                key={invite.id}
                className="flex flex-wrap items-center gap-3 px-5 py-3"
              >
                <PlayerAvatar
                  name={invite.opponent?.name ?? "Student"}
                  photo={invite.opponent?.photo ?? null}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {invite.opponent?.name ?? "A classmate"} challenged you
                  </p>
                  <p className="text-[11px] text-dim">
                    {invite.deck_title} · {relativeTime(invite.created_at)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    loading={busy === `accept-${invite.id}`}
                    onClick={() => void acceptInvite(invite)}
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === `decline-${invite.id}`}
                    onClick={() => void declineInvite(invite)}
                  >
                    Decline
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

