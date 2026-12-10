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

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader
            title="New challenge"
            subtitle="Your deck, or a deck shared with your section or course."
            icon={<Swords className="size-4" />}
          />
          <div className="space-y-4 p-5">
            {playable.length === 0 ? (
              <EmptyState
                icon={<Swords className="size-4" />}
                title="No playable deck yet"
                body={`A duel needs at least ${rules.question_count} active cards with at least four different answers.`}
                action={
                  <Link to="/study">
                    <Button size="sm" variant="secondary">
                      Open Study
                    </Button>
                  </Link>
                }
              />
            ) : (
              <>
                <Field
                  label="Deck"
                  hint="Only card questions and answers are shared for this match. Correct answers use other card backs as distractors."
                >
                  <select
                    value={deckId}
                    onChange={(event) => setDeckId(event.target.value)}
                    className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
                  >
                    {playable.map((deck: DuelDeck) => (
                      <option key={deck.id} value={deck.id}>
                        {deck.title} · {deck.active_count} cards
                        {deck.is_mine ? "" : ` · ${deck.author_name}`}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="Opponent"
                  hint={
                    members.length
                      ? "A direct invite appears in their Pulse Duel page immediately."
                      : "No section classmates found. Use a private code instead."
                  }
                >
                  <select
                    value={opponentId}
                    onChange={(event) => setOpponentId(event.target.value)}
                    className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
                  >
                    <option value="">Anyone with the private link</option>
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Button
                  loading={busy === "create"}
                  onClick={() => void createDuel()}
                >
                  <Swords className="size-4" />
                  {opponentId ? "Send challenge" : "Create private invite"}
                </Button>
              </>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Join with a code"
            subtitle="Paste the one-time code a classmate sent you."
            icon={<Link2 className="size-4" />}
          />
          <div className="space-y-3 p-5">
            <Field label="Invite code">
              <Input
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.toUpperCase().slice(0, 8))
                }
                placeholder="ABCD2345"
                autoCapitalize="characters"
                autoComplete="off"
                className="font-mono tracking-[0.18em]"
              />
            </Field>
            <Button
              variant="secondary"
              onClick={() => void openInvite(code)}
              disabled={!code.trim()}
            >
              Open invite <ArrowRight className="size-3.5" />
            </Button>
            <p className="text-[11px] leading-relaxed text-dim">
              Codes are single-use. A link opens the same invite for the first
              classmate who joins.
            </p>
          </div>
        </Card>
      </div>

      {data.outgoing.length ? (
        <Card>
          <CardHeader
            title="Your waiting invites"
            subtitle="Share the code or link. Each invite works once."
            icon={<Clock3 className="size-4" />}
            action={<Badge tone="amber">{data.outgoing.length} waiting</Badge>}
          />
          <div className="divide-y divide-line/60">
            {data.outgoing.map((invite) => (
              <div
                key={invite.id}
                className="flex flex-wrap items-center gap-3 px-5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {invite.deck_title}
                  </p>
                  <p className="text-[11px] text-dim">
                    {invite.opponent
                      ? `Sent to ${invite.opponent.name} · `
                      : "Private link · "}
                    {relativeTime(invite.created_at)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copy(invite.code, "Code")}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-mono text-[11px] text-ink transition hover:bg-elevated"
                  >
                    <Copy className="size-3" /> {invite.code}
                  </button>
                  {!invite.opponent ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void copy(joinUrl(invite), "Invite link")}
                    >
                      <Link2 className="size-3.5" /> Copy link
                    </Button>
                  ) : null}
                  <Link to={`/duels/${invite.id}`}>
                    <Button size="sm" variant="secondary">
                      Open
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === `cancel-${invite.id}`}
                    onClick={() => void cancelInvite(invite)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Your duel record"
          subtitle="Private wins, losses and draws. Nobody else sees this list."
          icon={<Trophy className="size-4" />}
          action={
            <Badge tone="lime">
              {data.record.wins}W · {data.record.losses}L
            </Badge>
          }
        />
        {data.history.length === 0 ? (
          <EmptyState
            icon={<Swords className="size-4" />}
            title="No duels played yet"
            body="Create an invite above, or ask a classmate to send you a code."
          />
        ) : (
          <div className="divide-y divide-line/60">
            {data.history.map((match) => (
              <div
                key={match.id}
                className="flex flex-wrap items-center gap-3 px-5 py-3"
              >
                <PlayerAvatar
                  name={match.opponent?.name ?? "Student"}
                  photo={match.opponent?.photo ?? null}
                  className="size-9"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
                    <span className="truncate">
                      {match.opponent?.name ?? "Classmate"}
                    </span>
                    <ResultBadge result={match.result} />
                  </p>
                  <p className="text-[11px] text-dim">
                    {match.deck_title} · {match.my_score}–{match.opponent_score} ·
                    {" "}
                    {match.end_reason === "forfeit"
                      ? "forfeit · "
                      : match.end_reason === "abandoned"
                        ? "abandoned · "
                        : ""}
                    {relativeTime(match.finished_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <DuelStatusBadge status={match.status} />
                  {match.can_rematch ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busy === `rematch-${match.id}`}
                      onClick={() => void rematch(match)}
                    >
                      <RefreshCw className="size-3.5" /> Rematch
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <p className="text-[11px] leading-relaxed text-dim">
        Pulse Duel is invite-only: {rules.question_count} questions ·{" "}
        {rules.seconds_per_question}s each · 30s reconnect window before a
        forfeit. Completing a duel earns {rules.complete_xp} XP, winning adds{" "}
        {rules.win_xp}, capped at {rules.daily_xp_cap} XP per day. Duels never
        change FSRS/SM-2 schedules, daily goals or streaks.
      </p>
    </div>
  );
}

export function DuelRoomPage() {
  const { id } = useParams();
  const matchId = Number(id);
  const navigate = useNavigate();
  const toast = useToast();
  const path = Number.isFinite(matchId) ? `/duels/${matchId}` : null;
  const refetchRef = useRef<(() => void) | null>(null);
  const wsConnected = useRealtime(
    "duels",
    (event) => {
      if (event.type === "duel.changed") refetchRef.current?.();
    },
    Number.isFinite(matchId) ? matchId : undefined,
  );
  const { data, loading, error, refetch, setData } = useApi<DuelState>(path, {
    // WebSocket events trigger an immediate refetch; polling is the fallback.
    pollMs: wsConnected ? 8000 : 2000,
  });
  refetchRef.current = () => {
    void refetch(true);
  };
  const [tick, setTick] = useState(() => Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pendingChoice, setPendingChoice] = useState<{
    index: number;
    choice: number;
  } | null>(null);
  const questionIndex = data?.question?.index;

  useEffect(() => {
    const timer = window.setInterval(() => setTick(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setPendingChoice(null);
  }, [questionIndex]);

  // Every timer-driven transition (question deadline, reveal end, pause
  // request expiry, auto-resume) is scheduled against the server clock. The
  // backend ticker also pushes duel.changed at the same instant, so both
  // players refetch the next state together.
  useEffect(() => {
    if (!data || data.status !== "active") return;
    const serverOffset = data.server_now
      ? new Date(data.server_now).getTime() - Date.now()
      : 0;
    const candidates: number[] = [];
    if (data.pause?.state === "paused") {
      if (data.pause.paused_until) {
        candidates.push(new Date(data.pause.paused_until).getTime());
      }
    } else {
      if (data.pause?.state === "requested" && data.pause.request_expires_at) {
        candidates.push(new Date(data.pause.request_expires_at).getTime());
      }
      if (data.question) {
        const target = data.question.both_answered
          ? data.question.next_at
          : data.question.deadline_at;
        if (target) candidates.push(new Date(target).getTime());
      }
    }
    const future = candidates.filter((value) => Number.isFinite(value));
    if (!future.length) return;
    const target = Math.min(...future);
    const delay = Math.max(90, target - (Date.now() + serverOffset) + 160);
    const timer = window.setTimeout(() => void refetch(true), delay);
    return () => window.clearTimeout(timer);
  }, [data, refetch]);
  const inPlay = data?.status === "active";
  useEffect(() => {
    if (!inPlay) return;
    const prevent = (event: Event) => event.preventDefault();
    const blockShortcuts = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (["c", "x", "a", "s", "p", "u"].includes(key)) {
        event.preventDefault();
      }
    };
    document.addEventListener("copy", prevent, true);
    document.addEventListener("cut", prevent, true);
    document.addEventListener("dragstart", prevent, true);
    document.addEventListener("selectstart", prevent, true);
    document.addEventListener("contextmenu", prevent, true);
    document.addEventListener("keydown", blockShortcuts, true);
    return () => {
      document.removeEventListener("copy", prevent, true);
      document.removeEventListener("cut", prevent, true);
      document.removeEventListener("dragstart", prevent, true);
      document.removeEventListener("selectstart", prevent, true);
      document.removeEventListener("contextmenu", prevent, true);
      document.removeEventListener("keydown", blockShortcuts, true);
    };
  }, [inPlay]);

  async function answer(choice: number) {
    if (
      !data?.question ||
      data.question.my_answer !== null ||
      busy ||
      data.pause?.state === "paused"
    ) {
      return;
    }
    setPendingChoice({ index: data.question.index, choice });
    setBusy("answer");
    try {
      const result = await api.post<DuelState>(`/duels/${data.id}/answer`, {
        question_index: data.question.index,
        choice,
      });
      setData(result);
      setTick(Date.now());
    } catch (err) {
      setPendingChoice(null);
      toast.push(
        err instanceof ApiError ? err.message : "Could not submit that answer.",
        "error",
      );
      await refetch(true);
    } finally {
      setBusy(null);
    }
  }

  async function requestPause(seconds: number) {
    if (!data) return;
    setBusy("pause-request");
    try {
      const state = await api.post<DuelState>(`/duels/${data.id}/pause`, {
        seconds,
      });
      setData(state);
      setPauseOpen(false);
      setTick(Date.now());
      toast.push("Pause request sent to your opponent.", "info");
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not request a pause.",
        "error",
      );
      await refetch(true);
    } finally {
      setBusy(null);
    }
  }

  async function respondPause(accept: boolean) {
    if (!data) return;
    setBusy("pause-respond");
    try {
      const state = await api.post<DuelState>(
        `/duels/${data.id}/pause/respond`,
        { accept },
      );
      setData(state);
      setTick(Date.now());
      toast.push(
        accept ? "Pause accepted. The timer is frozen." : "Pause declined.",
        accept ? "info" : "info",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not answer the pause request.",
        "error",
      );
      await refetch(true);
    } finally {
      setBusy(null);
    }
  }

  async function accept() {
    if (!data) return;
    setBusy("accept");
    try {
      const state = await api.post<DuelState>(`/duels/${data.id}/accept`);
      setData(state);
      setTick(Date.now());
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not accept the duel.",
        "error",
      );
      await refetch(true);
    } finally {
      setBusy(null);
    }
  }

  async function decline() {
    if (!data) return;
    setBusy("decline");
    try {
      await api.post(`/duels/${data.id}/decline`);
      navigate("/duels");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not decline the duel.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    if (!data) return;
    setBusy("cancel");
    try {
      await api.post(`/duels/${data.id}/cancel`);
      navigate("/duels");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not cancel the invite.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function rematch() {
    if (!data) return;
    setBusy("rematch");
    try {
      const state = await api.post<DuelState>(`/duels/${data.id}/rematch`);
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

  async function copy(value: string, label: string) {
    try {
      await copyText(value);
      toast.push(`${label} copied.`, "success");
    } catch {
      toast.push("Could not copy. Select it manually.", "error");
    }
  }

  if (!path) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={<Swords className="size-4" />}
          title="Duel not found"
          body="This link is not a valid duel room."
          action={
            <Link to="/duels">
              <Button size="sm" variant="secondary">
                Back to Pulse Duel
              </Button>
            </Link>
          }
        />
      </Card>
    );
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Could not open this duel"
        body={error}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!data) return null;

  const question = data.question;
  const opponent = data.opponent;
  const paused = data.pause?.state === "paused";
  const pauseRequested = data.pause?.state === "requested";
  const pauseRemaining =
    paused && data.pause.paused_until
      ? Math.max(
          0,
          Math.ceil((new Date(data.pause.paused_until).getTime() - tick) / 1000),
        )
      : 0;
  const deadline = question ? new Date(question.deadline_at).getTime() : 0;
  const nextAt = question ? new Date(question.next_at).getTime() : 0;
  const endAt = question?.both_answered ? nextAt : deadline;
  const effectiveTick =
    paused && data.pause.paused_at
      ? new Date(data.pause.paused_at).getTime()
      : tick;
  const secondsLeft = question
    ? Math.max(0, Math.ceil((endAt - effectiveTick) / 1000))
    : 0;
  const totalSeconds = data.seconds_per_question || 15;
  const myChoice =
    question?.my_answer ??
    (pendingChoice && pendingChoice.index === question?.index
      ? pendingChoice.choice
      : null);
  const revealed = question?.correct_index !== null;
  const correctIndex = question?.correct_index ?? null;

  const header = (
    <header>
      <Link
        to="/duels"
        className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
      >
        <ArrowLeft className="size-3" /> Pulse Duel
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
            <Swords className="size-3.5" /> Duel room
          </p>
          <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight">
            {data.deck_title}
          </h1>
        </div>
        <Badge
          tone={
            data.status === "active"
              ? paused
                ? "amber"
                : "lime"
              : data.status === "pending"
                ? "amber"
                : "muted"
          }
        >
          {data.status === "active"
            ? paused
              ? "Paused"
              : "Live"
            : data.status === "pending"
              ? "Waiting"
              : data.status}
        </Badge>
      </div>
    </header>
  );

  if (data.status === "pending") {
    const waitingForGuest = data.is_host && Boolean(data.opponent);
    return (
      <div className="space-y-5">
        {header}
        <Card className="overflow-hidden">
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl border border-lime/30 bg-lime/10 text-lime">
              <Swords className="size-7" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-ink">
              {data.is_guest
                ? `${opponent?.name ?? "A classmate"} challenged you`
                : waitingForGuest
                  ? `Waiting for ${opponent?.name ?? "your classmate"}`
                  : "Waiting for a classmate"}
            </h2>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">
              {data.is_guest
                ? `${data.total_questions} questions, ${totalSeconds} seconds each. Your answer only affects this duel.`
                : waitingForGuest
                  ? "The invite is in their Pulse Duel page. You can also share the private link below."
                  : "Share this private code or link with one classmate. The first person to open it joins."}
            </p>

            {data.code ? (
              <div className="mt-5 w-full max-w-md rounded-2xl border border-line bg-elevated/60 p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-dim">
                  One-time code
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.22em] text-ink">
                  {data.code}
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void copy(data.code, "Code")}
                  >
                    <Copy className="size-3.5" /> Copy code
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      void copy(
                        data.join_url ||
                          `${window.location.origin}/duels/join/${data.code}`,
                        "Invite link",
                      )
                    }
                  >
                    <Link2 className="size-3.5" /> Copy link
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {data.is_guest ? (
                <>
                  <Button loading={busy === "accept"} onClick={() => void accept()}>
                    <CheckCircle2 className="size-4" /> Accept duel
                  </Button>
                  <Button
                    variant="ghost"
                    loading={busy === "decline"}
                    onClick={() => void decline()}
                  >
                    Decline
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  loading={busy === "cancel"}
                  onClick={() => void cancel()}
                >
                  Cancel invite
                </Button>
              )}
            </div>
            {data.expires_at ? (
              <p className="mt-3 text-[11px] text-dim">
                Invite created {relativeTime(data.created_at)} · expires{" "}
                {new Date(data.expires_at).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })}
              </p>
            ) : null}
          </div>
        </Card>
        <p className="text-center text-[11px] text-dim">
          Updates live when your opponent joins.
        </p>
      </div>
    );
  }

  if (data.status !== "active" && data.status !== "finished") {
    return (
      <div className="space-y-5">
        {header}
        <Card className="p-6">
          <EmptyState
            icon={<Clock3 className="size-4" />}
            title="This duel is no longer open"
            body={endReasonLabel(data.end_reason)}
            action={
              <Link to="/duels">
                <Button size="sm" variant="secondary">
                  Back to Pulse Duel
                </Button>
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  if (data.status === "finished") {
    const result = data.result;
    const resultLabel =
      result === "win" ? "You win" : result === "loss" ? "You lost" : "Draw";
    const resultTone =
      result === "win"
        ? "border-lime/30 bg-lime/[0.05]"
        : result === "loss"
          ? "border-danger/25 bg-danger/[0.04]"
          : "border-line";
    return (
      <div className="space-y-5">
        {header}
        <Card className={cx("overflow-hidden", resultTone)}>
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span
              className={cx(
                "flex size-14 items-center justify-center rounded-2xl border",
                result === "win"
                  ? "border-lime/30 bg-lime/10 text-lime"
                  : result === "loss"
                    ? "border-danger/30 bg-danger/10 text-danger"
                    : "border-line bg-elevated text-muted",
              )}
            >
              {result === "win" ? (
                <Trophy className="size-7" />
              ) : (
                <Swords className="size-7" />
              )}
            </span>
            <h2 className="mt-4 text-2xl font-semibold text-ink">
              {resultLabel}
            </h2>
            <p className="mt-1 font-mono text-lg text-muted">
              {data.score.mine} – {data.score.opponent}
            </p>
            <p className="mt-2 max-w-md text-sm text-muted">
              {data.end_reason === "forfeit"
                ? result === "win"
                  ? "Opponent did not reconnect within 30 seconds."
                  : "You did not reconnect within 30 seconds."
                : endReasonLabel(data.end_reason)}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Badge tone={result === "win" ? "lime" : "muted"}>
                vs {opponent?.name ?? "classmate"}
              </Badge>
              {data.xp_earned > 0 ? (
                <Badge tone="amber">
                  <Zap className="size-3" /> +{data.xp_earned} XP
                </Badge>
              ) : null}
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {data.can_rematch ? (
                <Button loading={busy === "rematch"} onClick={() => void rematch()}>
                  <RefreshCw className="size-4" /> Rematch
                </Button>
              ) : null}
              <Link to="/duels">
                <Button variant="secondary">Back to Pulse Duel</Button>
              </Link>
            </div>
          </div>
        </Card>

        {data.last ? (
          <Card>
            <CardHeader
              title="Last question"
              subtitle="Revealed after the final answer."
              icon={<CheckCircle2 className="size-4" />}
              action={
                <Badge tone={data.last.my_correct ? "lime" : "danger"}>
                  {data.last.my_correct ? "You were right" : "You missed this"}
                </Badge>
              }
            />
            <div className="space-y-3 p-5">
              <p className="text-sm font-medium text-ink">{data.last.prompt}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {data.last.options.map((option, index) => {
                  const mine = data.last?.my_answer === index;
                  const theirs = data.last?.opponent_answer === index;
                  const correct = data.last?.correct_index === index;
                  return (
                    <div
                      key={`${option}-${index}`}
                      className={cx(
                        "rounded-lg border px-3 py-2 text-xs",
                        correct
                          ? "border-lime/40 bg-lime/[0.07] text-ink"
                          : mine
                            ? "border-danger/35 bg-danger/[0.06] text-ink"
                            : "border-line text-muted",
                      )}
                    >
                      <span className="mr-1.5 font-mono text-[10px] text-dim">
                        {String.fromCharCode(65 + index)}
                      </span>
                      {option}
                      <span className="ml-2 inline-flex gap-1 text-[10px]">
                        {mine ? <Badge tone="muted">You</Badge> : null}
                        {theirs ? <Badge tone="sky">Them</Badge> : null}
                        {correct ? <Badge tone="lime">Correct</Badge> : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cx(
        "space-y-5",
        inPlay && "select-none [-webkit-touch-callout:none]",
      )}
      onCopy={(event) => {
        if (inPlay) event.preventDefault();
      }}
      onCut={(event) => {
        if (inPlay) event.preventDefault();
      }}
      onContextMenu={(event) => {
        if (inPlay) event.preventDefault();
      }}
    >
      {header}

      <div className="grid grid-cols-2 gap-3">
        <Card className="flex items-center gap-3 p-3">
          <PlayerAvatar
            name={data.me.name}
            photo={data.me.photo}
            className="size-10"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-ink">You</p>
            <p className="text-[10px] text-dim">
              {data.me.connected === false ? "Reconnecting…" : "Ready"}
            </p>
          </div>
          <p className="font-mono text-xl font-semibold text-lime">
            {data.score.mine}
          </p>
        </Card>
        <Card className="flex items-center gap-3 p-3">
          <PlayerAvatar
            name={opponent?.name ?? "Student"}
            photo={opponent?.photo ?? null}
            className="size-10"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-ink">
              {opponent?.name ?? "Opponent"}
            </p>
            <p className="text-[10px] text-dim">
              {opponent?.connected === false ? "Reconnecting…" : "Ready"}
            </p>
          </div>
          <p className="font-mono text-xl font-semibold text-sky">
            {data.score.opponent}
          </p>
        </Card>
      </div>

      {paused ? (
        <Card className="border-amber/40 bg-amber/[0.06]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-amber">
              <Pause className="size-4" />
              <span className="font-medium">Duel paused</span>
              <span className="text-xs text-muted">
                Timers and reconnect clock are frozen.
              </span>
            </div>
            <span className="font-mono text-sm text-amber">
              resumes in {Math.floor(pauseRemaining / 60)}:
              {String(pauseRemaining % 60).padStart(2, "0")}
            </span>
          </div>
        </Card>
      ) : pauseRequested ? (
        <Card className="border-sky/35 bg-sky/[0.05]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-ink">
              <Pause className="size-4 text-sky" />
              {data.pause.requested_by_me ? (
                <span>
                  Pause requested for{" "}
                  {Math.round(data.pause.seconds / 60)} minute
                  {data.pause.seconds === 60 ? "" : "s"}. Waiting for{" "}
                  {opponent?.name ?? "your opponent"}…
                </span>
              ) : (
                <span>
                  {opponent?.name ?? "Opponent"} requested a{" "}
                  {Math.round(data.pause.seconds / 60)}-minute pause.
                </span>
              )}
            </div>
            {data.pause.can_respond ? (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  loading={busy === "pause-respond"}
                  onClick={() => void respondPause(true)}
                >
                  Accept pause
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={busy === "pause-respond"}
                  onClick={() => void respondPause(false)}
                >
                  Decline
                </Button>
              </div>
            ) : null}
          </div>
        </Card>
      ) : data.status === "active" && data.pause?.can_request ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-dim">
            Need a moment? Request a cooperative pause. You have{" "}
            {data.pause.pauses_left} pause
            {data.pause.pauses_left === 1 ? "" : "s"} left.
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setPauseOpen(true)}
          >
            <Pause className="size-3.5" /> Request pause
          </Button>
        </div>
      ) : null}

      <Modal
        open={pauseOpen}
        onClose={() => setPauseOpen(false)}
        title="Request a pause"
        subtitle="Your opponent must accept. The timer freezes only after they agree."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-muted">
            Choose how long you need. Your opponent can accept or decline. The
            duel resumes automatically when the pause ends. Each player gets
            two pauses, and a duel can be paused for up to{" "}
            {Math.floor((data.pause?.max_total_seconds ?? 600) / 60)} minutes
            total.
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(data.pause?.options ?? [60, 180, 300]).map((seconds) => (
              <Button
                key={seconds}
                type="button"
                variant="secondary"
                loading={busy === "pause-request"}
                onClick={() => void requestPause(seconds)}
              >
                {seconds / 60} min
              </Button>
            ))}
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPauseOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-5 py-3">
          <Badge tone="muted">
            Question {Math.min(data.current_index + 1, data.total_questions)} /{" "}
            {data.total_questions}
          </Badge>
          <div
            className={cx(
              "flex items-center gap-1.5 font-mono text-xs",
              question?.both_answered
                ? "text-sky"
                : secondsLeft <= 5
                  ? "text-danger"
                  : "text-muted",
            )}
          >
            <Timer className="size-3.5" />
            {paused
              ? `Paused · ${Math.floor(pauseRemaining / 60)}:${String(
                  pauseRemaining % 60,
                ).padStart(2, "0")}`
              : question?.both_answered
                ? `Next in ${secondsLeft}s`
                : `${secondsLeft}s left`}
          </div>
        </div>
        {question ? (
          <div className="p-5">
            <ProgressBar
              value={Math.max(
                0,
                Math.min(100, (secondsLeft / totalSeconds) * 100),
              )}
              color={
                question.both_answered
                  ? "var(--color-sky)"
                  : secondsLeft <= 5
                    ? "var(--color-danger)"
                    : "var(--color-lime)"
              }
              label="Time left for this question"
            />
            <h2 className="mt-5 text-base font-semibold leading-relaxed text-ink sm:text-lg">
              {question.prompt}
            </h2>
            <div className="mt-4 grid gap-2">
              {question.options.map((option, index) => {
                const selected = myChoice === index;
                const isCorrect = revealed && correctIndex === index;
                const isWrong = revealed && selected && correctIndex !== index;
                return (
                  <button
                    key={`${option}-${index}`}
                    type="button"
                    disabled={
                      myChoice !== null ||
                      busy === "answer" ||
                      secondsLeft <= 0 ||
                      paused
                    }
                    onClick={() => void answer(index)}
                    className={cx(
                      "flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left text-sm transition",
                      "disabled:cursor-default",
                      isCorrect
                        ? "border-lime/50 bg-lime/[0.08] text-ink"
                        : isWrong
                          ? "border-danger/45 bg-danger/[0.07] text-ink"
                          : selected
                            ? "border-sky/45 bg-sky/[0.06] text-ink"
                            : "border-line text-muted hover:border-line hover:bg-elevated/60 hover:text-ink",
                      revealed && !selected && !isCorrect ? "opacity-60" : "",
                    )}
                  >
                    <span
                      className={cx(
                        "flex size-6 shrink-0 items-center justify-center rounded-md border font-mono text-[11px]",
                        isCorrect
                          ? "border-lime/50 text-lime"
                          : isWrong
                            ? "border-danger/50 text-danger"
                            : "border-line text-dim",
                      )}
                    >
                      {String.fromCharCode(65 + index)}
                    </span>
                    <span className="min-w-0 flex-1">{option}</span>
                    {isCorrect ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" />
                    ) : isWrong ? (
                      <XCircle className="mt-0.5 size-4 shrink-0 text-danger" />
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {myChoice !== null ? (
                correctIndex !== null && myChoice === correctIndex ? (
                  <Badge tone="lime">
                    <CheckCircle2 className="size-3" /> Correct
                  </Badge>
                ) : (
                  <Badge tone="danger">
                    <XCircle className="size-3" /> Not quite
                  </Badge>
                )
              ) : secondsLeft <= 0 ? (
                <Badge tone="amber">Time’s up — waiting for the next question</Badge>
              ) : (
                <span className="text-[11px] text-dim">
                  Tap one answer. You cannot change it.
                </span>
              )}
              {question.opponent_answered ? (
                <Badge tone="sky">Opponent answered</Badge>
              ) : (
                <Badge tone="muted">Opponent thinking…</Badge>
              )}
              {question.both_answered ? (
                <span className="text-[11px] text-dim">
                  Revealing the next question…
                </span>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 p-6 text-sm text-muted">
            <Loader2 className="size-4 animate-spin" /> Loading the next
            question…
          </div>
        )}
      </Card>

      <p className="text-center text-[11px] text-dim">
        Leaving this page for more than 30 seconds forfeits the duel. This does
        not affect flashcards, goals or streaks.
      </p>
    </div>
  );
}

export function DuelJoinPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, loading, error } = useApi<DuelPreview>(
    code ? `/duels/code/${encodeURIComponent(code)}` : null,
  );
  const [busy, setBusy] = useState(false);

  async function join() {
    if (!data) return;
    setBusy(true);
    try {
      const state = await api.post<DuelState>("/duels/join", {
        code: data.code,
      });
      navigate(`/duels/${state.id}`);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not join this duel.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <Card className="p-6">
          <EmptyState
            icon={<Swords className="size-4" />}
            title="This invite is not available"
            body="The code may have expired, already been used, or belong to another course. Ask your classmate for a fresh invite."
            action={
              <Link to="/duels">
                <Button size="sm" variant="secondary">
                  Back to Pulse Duel
                </Button>
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header>
        <Link
          to="/duels"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Pulse Duel
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <Swords className="size-3.5" /> Duel invite
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          You’re invited
        </h1>
      </header>

      <Card className="overflow-hidden">
        <div className="flex flex-col items-center px-6 py-8 text-center">
          <PlayerAvatar
            name={data.host.name}
            photo={data.host.photo}
            className="size-16 text-lg"
          />
          <p className="mt-3 text-lg font-semibold text-ink">
            {data.host.name}
          </p>
          <p className="mt-1 text-sm text-muted">
            challenged you to a {data.total_questions}-question duel
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Badge tone="muted">{data.deck_title}</Badge>
            <Badge tone="amber">
              <Clock3 className="size-3" /> {data.seconds_per_question}s per
              question
            </Badge>
            <Badge tone="lime">
              <Zap className="size-3" /> +{data.rules.complete_xp} XP
            </Badge>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {data.is_host ? (
              <Link to="/duels">
                <Button variant="secondary">
                  This is your own invite
                </Button>
              </Link>
            ) : (
              <Button loading={busy} onClick={() => void join()}>
                <Swords className="size-4" /> Join duel
              </Button>
            )}
            <Link to="/duels">
              <Button variant="ghost">Cancel</Button>
            </Link>
          </div>
          <p className="mt-4 max-w-sm text-[11px] leading-relaxed text-dim">
            {data.is_guest
              ? "This invite is already reserved for you."
              : "The first classmate to join gets this one-time invite."}{" "}
            The duel does not change your flashcard schedule, daily goals or
            streaks.
          </p>
        </div>
      </Card>
    </div>
  );
}
