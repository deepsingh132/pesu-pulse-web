import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Link2,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  Users,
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
  ModalButton,
  ProgressBar,
  Skeleton,
  cx,
} from "../components/ui";
import { useToast } from "../context/Toast";
import { LobbyChatPanel, PostMatchCelebration } from "../components/DuelLive";
import { InlineCodeText, QuestionText } from "../components/QuestionText";
import { ApiError, api } from "../lib/api";
import { primeDuelAudioOnce } from "../lib/duelFx";
import { initials, relativeTime } from "../lib/format";
import type {
  DuelChatMessage,
  DuelDeck,
  DuelDecksPayload,
  DuelListPayload,
  DuelMode,
  DuelPreview,
  DuelReactionEvent,
  DuelState,
  DuelSummary,
  DuelUnitOption,
  PortalMcqDeckResult,
  SectionPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";
import { useRealtime } from "../lib/useRealtime";

const RESULT_TONE = {
  win: { label: "Win", tone: "lime" as const },
  loss: { label: "Loss", tone: "danger" as const },
  draw: { label: "Draw", tone: "muted" as const },
};

const EMPTY_UNIT_OPTIONS: DuelUnitOption[] = [];

function formatElapsed(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "—";
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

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

function endReasonLabel(reason: string, solo = false): string {
  switch (reason) {
    case "completed":
      return solo
        ? "All Solo-dolo questions completed."
        : "All questions completed.";
    case "forfeit":
      return "Opponent did not reconnect within 30 seconds.";
    case "abandoned":
      return solo
        ? "The Solo-dolo run was left unfinished."
        : "Both players left the duel.";
    case "declined":
      return "The invite was declined.";
    case "cancelled":
      return "The invite was cancelled.";
    case "expired":
      return "The invite expired.";
    default:
      return reason || (solo ? "Solo-dolo ended." : "Duel ended.");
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

function duelSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem("pulse:duel-reaction-sound") !== "0";
  } catch {
    return true;
  }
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
  const { data: deckData, refetch: refetchDecks } = useApi<DuelDecksPayload>("/duels/decks");
  const { data: sectionData } = useApi<SectionPayload>("/section");
  const [deckId, setDeckId] = useState("");
  const [unit, setUnit] = useState<number | "">("");
  const [mode, setMode] = useState<DuelMode>("duel");
  const [questionCount, setQuestionCount] = useState(10);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(15);
  const [opponentId, setOpponentId] = useState("");
  const [opponentIds, setOpponentIds] = useState<number[]>([]);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [syncingCourse, setSyncingCourse] = useState(false);

  const decks = deckData?.decks ?? [];
  const playable = decks.filter((deck) => deck.playable);
  const members = (sectionData?.members ?? []).filter(
    (member) => !member.is_self && !member.blocked && !member.blocked_by_me,
  );
  const selectedDeck = decks.find((deck) => String(deck.id) === deckId);
  const unitOptions = selectedDeck?.unit_options ?? EMPTY_UNIT_OPTIONS;
  const selectedUnit =
    unit === "" ? null : unitOptions.find((item) => item.unit === unit) ?? null;
  const availableCardCount =
    selectedUnit?.active_count ??
    selectedDeck?.active_count ??
    Number.MAX_SAFE_INTEGER;
  const rawQuestionOptions =
    data?.rules.question_count_options ?? [5, 10, 15, 20, 25, 30];
  const rawTimerOptions =
    data?.rules.seconds_per_question_options ?? [10, 15, 20, 30, 45, 60];
  const maxPlayers = data?.rules.max_players ?? 8;
  const questionOptions = rawQuestionOptions.filter(
    (count) => count <= availableCardCount,
  );
  const maxInvites = Math.max(1, maxPlayers - 1);

  useEffect(() => {
    if (deckId) return;
    if (playable.length) setDeckId(String(playable[0].id));
  }, [deckId, playable]);

  useEffect(() => {
    if (unit === "") return;
    if (!unitOptions.some((item) => item.unit === unit && item.playable)) {
      setUnit("");
    }
  }, [unit, unitOptions]);

  useEffect(() => {
    if (!data) return;
    const options = rawQuestionOptions.filter(
      (count) => count <= availableCardCount,
    );
    if (options.length && !options.includes(questionCount)) {
      const fallbackDefault = data.rules.question_count ?? 10;
      const preferred = options.includes(fallbackDefault)
        ? fallbackDefault
        : options[options.length - 1];
      setQuestionCount(preferred);
    }
    if (
      rawTimerOptions.length &&
      !rawTimerOptions.includes(secondsPerQuestion)
    ) {
      setSecondsPerQuestion(data.rules.seconds_per_question ?? 15);
    }
  }, [
    data,
    availableCardCount,
    questionCount,
    secondsPerQuestion,
    rawQuestionOptions,
    rawTimerOptions,
  ]);

  function toggleOpponent(memberId: number) {
    setOpponentIds((current) => {
      if (current.includes(memberId)) {
        return current.filter((id) => id !== memberId);
      }
      if (current.length >= maxInvites) return current;
      return [...current, memberId];
    });
  }

  async function copy(value: string, label: string) {
    try {
      await copyText(value);
      toast.push(`${label} copied.`, "success");
    } catch {
      toast.push("Could not copy. Select the code or link manually.", "error");
    }
  }

  async function syncCourseMcqs() {
    if (!selectedDeck || syncingCourse) return;
    if (!selectedDeck.subject_code && !selectedDeck.subject_id) {
      toast.push("Pick a deck that has a subject code first.", "error");
      return;
    }
    setSyncingCourse(true);
    try {
      const result = await api.post<PortalMcqDeckResult>("/flashcards/portal-mcqs", {
        subject_id: selectedDeck.subject_id ?? 0,
        subject_code: selectedDeck.subject_code || "",
        subject_title: selectedDeck.subject_title || "",
      });
      if (!result.deck) {
        toast.push(
          result.warning || "No structured course MCQ sets were found for this subject.",
          "info",
        );
        return;
      }
      await refetchDecks();
      setDeckId(String(result.deck.id));
      setUnit("");
      toast.push(
        `${result.deck.title} ready · ${result.questions} course MCQs${
          result.warning ? ` · ${result.warning}` : ""
        }`,
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not sync course MCQs.",
        "error",
      );
    } finally {
      setSyncingCourse(false);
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
        mode,
        total_questions: questionCount,
        seconds_per_question: secondsPerQuestion,
        ...(unit !== "" ? { unit } : {}),
        ...(mode === "duel" && opponentId
          ? { opponent_id: Number(opponentId) }
          : {}),
        ...(mode === "multi" ? { opponent_ids: opponentIds } : {}),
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

  const rules = {
    ...data.rules,
    question_count: data.rules.question_count ?? 10,
    seconds_per_question: data.rules.seconds_per_question ?? 15,
    question_count_options: rawQuestionOptions,
    seconds_per_question_options: rawTimerOptions,
    min_question_count: data.rules.min_question_count ?? 5,
    min_players: data.rules.min_players ?? 2,
    max_players: maxPlayers,
    complete_xp: data.rules.complete_xp ?? 5,
    win_xp: data.rules.win_xp ?? 5,
    daily_xp_cap: data.rules.daily_xp_cap ?? 30,
  };
  const invites = data.invites ?? [];
  const outgoing = data.outgoing ?? [];
  const lobbies = data.lobbies ?? [];
  const history = data.history ?? [];
  const record = data.record ?? {
    played: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    solo_runs: 0,
  };
  const soloRuns = record.solo_runs ?? 0;
  const active = (data.active ?? [])[0] ?? null;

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
              Flashcard duels &amp; Solo-dolo
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Challenge a classmate or a group to a configurable
              multiple-choice quiz, or pick Solo-dolo to race the clock and
              your personal best. Pick the question count and timer; solo runs
              start instantly while multiplayer lobbies wait for everyone to
              get ready.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[10px] text-dim">
            <Badge tone="muted">
              <ShieldCheck className="size-3" /> Invite-only multiplayer
            </Badge>
            <Badge tone="muted">No scheduling impact</Badge>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <RecordCard label="Wins" value={record.wins} tone="lime" />
        <RecordCard label="Losses" value={record.losses} tone="danger" />
        <RecordCard label="Draws" value={record.draws} tone="sky" />
        <RecordCard
          label="Duel XP today"
          value={`${data.xp_today ?? 0}/${rules.daily_xp_cap}`}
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
              {active.mode === "solo"
                ? "Solo-dolo in progress · race the clock"
                : active.mode === "multi"
                  ? `Multi-versus duel in progress · ${
                      active.player_count ?? active.players?.length ?? 2
                    } players`
                  : `Duel in progress against ${
                      active.opponent?.name ?? "your classmate"
                    }`}
            </p>
            <p className="text-[11px] text-muted">
              {active.deck_title} ·{" "}
              {active.total_questions ?? rules.question_count} questions ·{" "}
              {active.seconds_per_question ?? rules.seconds_per_question}s each
              ·{" "}
              {active.mode === "solo"
                ? `${active.my_score}/${active.total_questions ?? rules.question_count} correct`
                : `your score ${active.my_score}`}
            </p>
          </div>
          <Link to={`/duels/${active.id}`}>
            <Button size="sm">
              Resume <ArrowRight className="size-3.5" />
            </Button>
          </Link>
        </Card>
      ) : null}

      {invites.length ? (
        <Card className="border-amber/25">
          <CardHeader
            title="Challenges for you"
            subtitle="Accept to enter the lobby and press Ready. Invites expire after 30 minutes."
            icon={<UserPlus className="size-4" />}
            action={<Badge tone="amber">{invites.length} waiting</Badge>}
          />
          <div className="divide-y divide-line/60">
            {invites.map((invite) => (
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
                    {invite.mode === "multi"
                      ? `Multi-versus · ${invite.max_players ?? 2} players · `
                      : "1v1 · "}
                    {invite.total_questions ?? rules.question_count} questions
                    · {invite.seconds_per_question ?? rules.seconds_per_question}
                    s each · {relativeTime(invite.created_at)}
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
                body={`A duel needs at least ${rules.min_question_count} active cards with at least four different answers.`}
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
                <fieldset>
                  <legend className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
                    Format
                  </legend>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      aria-pressed={mode === "duel"}
                      onClick={() => setMode("duel")}
                      className={cx(
                        "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition",
                        mode === "duel"
                          ? "border-lime/45 bg-lime/[0.08] text-ink"
                          : "border-line bg-elevated/40 text-muted hover:bg-elevated hover:text-ink",
                      )}
                    >
                      <Swords className="size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold">1v1</span>
                        <span className="block text-[10px] text-dim">
                          One classmate
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={mode === "multi"}
                      onClick={() => setMode("multi")}
                      className={cx(
                        "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition",
                        mode === "multi"
                          ? "border-lime/45 bg-lime/[0.08] text-ink"
                          : "border-line bg-elevated/40 text-muted hover:bg-elevated hover:text-ink",
                      )}
                    >
                      <Users className="size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold">
                          Multi-versus
                        </span>
                        <span className="block text-[10px] text-dim">
                          3–8 players
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={mode === "solo"}
                      onClick={() => setMode("solo")}
                      className={cx(
                        "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition",
                        mode === "solo"
                          ? "border-lime/45 bg-lime/[0.08] text-ink"
                          : "border-line bg-elevated/40 text-muted hover:bg-elevated hover:text-ink",
                      )}
                    >
                      <Timer className="size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold">
                          Solo-dolo
                        </span>
                        <span className="block text-[10px] text-dim">
                          Race the clock
                        </span>
                      </span>
                    </button>
                  </div>
                  <p className="mt-1 block text-xs text-dim">
                    {mode === "solo"
                      ? "Solo-dolo starts immediately with no lobby, invite or opponents. Play against the clock and your personal best."
                      : "Multi-versus lets you invite 2–7 classmates for a 3–8 player lobby."}
                  </p>
                </fieldset>
                <Field
                  label="Deck"
                  hint="Only card questions and answers are shared for this match. Correct answers use imported options or related card answers as distractors."
                >
                  <select
                    value={deckId}
                    onChange={(event) => {
                      setDeckId(event.target.value);
                      setUnit("");
                    }}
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
                {unitOptions.length > 1 ? (
                  <fieldset>
                    <legend className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
                      Questions from
                    </legend>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        aria-pressed={unit === ""}
                        onClick={() => setUnit("")}
                        className={cx(
                          "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition",
                          unit === ""
                            ? "border-lime/45 bg-lime/[0.08] text-ink"
                            : "border-line bg-elevated/40 text-muted hover:bg-elevated hover:text-ink",
                        )}
                      >
                        Full deck · {selectedDeck?.active_count ?? 0} cards
                      </button>
                      {unitOptions.map((option) => (
                        <button
                          key={option.unit}
                          type="button"
                          aria-pressed={unit === option.unit}
                          disabled={!option.playable}
                          title={
                            option.playable
                              ? `Play only ${option.label.toLowerCase()} questions`
                              : `Needs at least ${rules.min_question_count} active cards with at least four different answers.`
                          }
                          onClick={() => setUnit(option.unit)}
                          className={cx(
                            "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-45",
                            unit === option.unit
                              ? "border-lime/45 bg-lime/[0.08] text-ink"
                              : "border-line bg-elevated/40 text-muted hover:bg-elevated hover:text-ink",
                          )}
                        >
                          {option.label} · {option.active_count} cards
                          {!option.playable ? " · too few" : ""}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-dim">
                      This combined ISA deck covers multiple units. Pick one
                      unit to play only that part, or keep the full deck.
                    </p>
                  </fieldset>
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-elevated/40 px-3 py-2.5">
                  <p className="min-w-0 flex-1 text-[10px] leading-relaxed text-dim">
                    {selectedDeck?.is_portal
                      ? "This synced course MCQ deck uses the structured PESU Academy MCQ sets with vetted four-option questions."
                      : selectedDeck?.subject_code || selectedDeck?.subject_id
                        ? "Add the structured PESU Academy MCQ sets for this subject as a playable deck in Pulse Duel."
                        : "Pick a deck with a subject code to sync its course MCQs."}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={syncingCourse}
                    disabled={
                      syncingCourse ||
                      !selectedDeck ||
                      Boolean(selectedDeck.is_portal) ||
                      (!selectedDeck.subject_code && !selectedDeck.subject_id)
                    }
                    onClick={() => void syncCourseMcqs()}
                  >
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    {selectedDeck?.is_portal ? "Course MCQs synced" : "Sync course MCQs"}
                  </Button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Questions"
                    hint={
                      selectedUnit
                        ? `${selectedUnit.label} has ${selectedUnit.active_count} active cards.`
                        : "The deck must have at least this many active cards."
                    }
                  >
                    <select
                      value={questionCount}
                      onChange={(event) =>
                        setQuestionCount(Number(event.target.value))
                      }
                      className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
                    >
                      {questionOptions.map((count) => (
                        <option key={count} value={count}>
                          {count} questions
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Timer per question" hint="Seconds allowed per question.">
                    <select
                      value={secondsPerQuestion}
                      onChange={(event) =>
                        setSecondsPerQuestion(Number(event.target.value))
                      }
                      className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
                    >
                      {rules.seconds_per_question_options.map((seconds) => (
                        <option key={seconds} value={seconds}>
                          {seconds} seconds
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                {mode === "duel" ? (
                  <Field
                    label="Opponent"
                    hint={
                      members.length
                        ? "A direct invite appears in their Pulse Duel page immediately."
                        : "No section classmates found. Leave blank to share a private lobby code instead."
                    }
                  >
                    <select
                      value={opponentId}
                      onChange={(event) => setOpponentId(event.target.value)}
                      className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
                    >
                      <option value="">Anyone with the private lobby link</option>
                      {members.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                ) : mode === "multi" ? (
                  <fieldset>
                    <legend className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
                      Direct invites (optional)
                    </legend>
                    {members.length ? (
                      <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-lg border border-line bg-elevated/40 p-2">
                        {members.map((member) => {
                          const checked = opponentIds.includes(member.id);
                          const atLimit =
                            !checked && opponentIds.length >= maxInvites;
                          return (
                            <button
                              key={member.id}
                              type="button"
                              aria-pressed={checked}
                              disabled={atLimit}
                              onClick={() => toggleOpponent(member.id)}
                              className={cx(
                                "flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition",
                                checked
                                  ? "border-lime/45 bg-lime/[0.08] text-ink"
                                  : atLimit
                                    ? "cursor-not-allowed border-transparent text-dim opacity-50"
                                    : "border-transparent text-muted hover:bg-elevated hover:text-ink",
                              )}
                            >
                              <span
                                aria-hidden="true"
                                className={cx(
                                  "flex size-4 shrink-0 items-center justify-center rounded border",
                                  checked
                                    ? "border-lime bg-lime text-on-primary"
                                    : "border-line",
                                )}
                              >
                                {checked ? <Check className="size-3" /> : null}
                              </span>
                              <PlayerAvatar
                                name={member.name}
                                photo={member.photo}
                                className="size-7 text-[10px]"
                              />
                              <span className="min-w-0 flex-1 truncate">
                                {member.name}
                              </span>
                              {checked ? (
                                <span className="text-[10px] font-medium text-lime">
                                  Selected
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="rounded-lg border border-line bg-elevated/40 px-3 py-2.5 text-xs text-muted">
                        No section classmates found to invite directly. Create
                        the lobby and share its invite link so classmates can
                        join.
                      </p>
                    )}
                    <p className="mt-1 text-xs text-dim">
                      Invite up to {maxInvites} classmates directly, or leave
                      spots open and share the lobby invite link. Up to{" "}
                      {maxPlayers} players total. Everyone must press Ready
                      before the match starts.
                    </p>
                    <p className="mt-1.5 text-[11px] text-dim">
                      {opponentIds.length} selected · optional · maximum{" "}
                      {maxInvites}
                    </p>
                  </fieldset>
                ) : (
                  <div className="rounded-xl border border-lime/20 bg-lime/[0.04] px-3.5 py-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-ink">
                      <Timer className="size-3.5 shrink-0 text-lime" />
                      No lobby, no waiting — just you and the clock
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted">
                      Solo-dolo uses the same questions, options, reveal timing
                      and per-question timer as a live duel, then starts you
                      immediately. Your run is measured against your own best
                      score and finish time for this deck and timer setup.
                    </p>
                  </div>
                )}
                <Button
                  loading={busy === "create"}
                  onClick={() => void createDuel()}
                >
                  {mode === "multi" ? (
                    <Users className="size-4" />
                  ) : mode === "solo" ? (
                    <Timer className="size-4" />
                  ) : (
                    <Swords className="size-4" />
                  )}
                  {mode === "multi"
                    ? opponentIds.length
                      ? `Create multi-versus lobby (${opponentIds.length} invited)`
                      : "Create multi-versus lobby"
                    : mode === "solo"
                      ? "Start Solo-dolo"
                      : opponentId
                        ? "Send challenge"
                        : "Create private lobby"}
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

      {outgoing.length ? (
        <Card>
          <CardHeader
            title="Your open invites & lobbies"
            subtitle="Direct invites wait in each classmate's Pulse Duel page. Share a lobby invite link so classmates can join."
            icon={<Clock3 className="size-4" />}
            action={<Badge tone="amber">{outgoing.length} open</Badge>}
          />
          <div className="divide-y divide-line/60">
            {outgoing.map((invite) => {
              const others = (invite.players ?? []).filter((p) => !p.is_me);
              const participantText = others.length
                ? others
                    .map((p) => {
                      if (p.status === "joined") {
                        return `${p.name}${p.ready ? " ✓" : ""}`;
                      }
                      if (p.status === "declined") return `${p.name} (declined)`;
                      if (p.status === "forfeited") return `${p.name} (left)`;
                      return `${p.name} (invited)`;
                    })
                    .join(", ")
                : invite.mode === "multi"
                  ? "Invite link lobby"
                  : "Private lobby";
              return (
                <div
                  key={invite.id}
                  className="flex flex-wrap items-center gap-3 px-5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {invite.deck_title}
                    </p>
                    <p className="text-[11px] text-dim">
                      {invite.mode === "multi" ? "Multi-versus" : "1v1"} ·{" "}
                      {participantText} ·{" "}
                      {invite.total_questions ?? rules.question_count} questions
                      · {invite.seconds_per_question ?? rules.seconds_per_question}
                      s each · {relativeTime(invite.created_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {invite.code ? (
                      <button
                        type="button"
                        onClick={() => void copy(invite.code, "Code")}
                        className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-mono text-[11px] text-ink transition hover:bg-elevated"
                      >
                        <Copy className="size-3" /> {invite.code}
                      </button>
                    ) : null}
                    {invite.code ? (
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
                        Open lobby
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
              );
            })}
          </div>
        </Card>
      ) : null}

      {lobbies.length ? (
        <Card>
          <CardHeader
            title="Your lobbies"
            subtitle="You're in the lobby. Open it and press Ready before the match can start."
            icon={<Users className="size-4" />}
            action={<Badge tone="amber">{lobbies.length} open</Badge>}
          />
          <div className="divide-y divide-line/60">
            {lobbies.map((lobby) => (
              <div
                key={lobby.id}
                className="flex flex-wrap items-center gap-3 px-5 py-3"
              >
                <PlayerAvatar
                  name={lobby.opponent?.name ?? "Host"}
                  photo={lobby.opponent?.photo ?? null}
                  className="size-9"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {lobby.opponent?.name ?? "Classmate"}'s lobby ·{" "}
                    {lobby.deck_title}
                  </p>
                  <p className="text-[11px] text-dim">
                    {lobby.mode === "multi" ? "Multi-versus" : "1v1"} ·{" "}
                    {lobby.total_questions ?? rules.question_count} questions ·{" "}
                    {lobby.seconds_per_question ?? rules.seconds_per_question}s
                    each · {lobby.joined_count ?? 0}/
                    {lobby.player_count ?? lobby.players?.length ?? 2} joined ·{" "}
                    {lobby.ready_count ?? 0} ready
                  </p>
                </div>
                <Link to={`/duels/${lobby.id}`}>
                  <Button size="sm">Open lobby</Button>
                </Link>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Your duel record"
          subtitle={`Private wins, losses and draws, plus ${soloRuns} Solo-dolo run${
            soloRuns === 1 ? "" : "s"
          }. Nobody else sees this list.`}
          icon={<Trophy className="size-4" />}
          action={
            <Badge tone="lime">
              {record.wins}W · {record.losses}L
            </Badge>
          }
        />
        {history.length === 0 ? (
          <EmptyState
            icon={<Swords className="size-4" />}
            title="No duels played yet"
            body="Start a Solo-dolo run above, create an invite, or ask a classmate to send you a code."
          />
        ) : (
          <div className="divide-y divide-line/60">
            {history.map((match) => (
              <div
                key={match.id}
                className="flex flex-wrap items-center gap-3 px-5 py-3"
              >
                {match.mode === "solo" ? (
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-elevated text-lime">
                    <Timer className="size-4" aria-hidden="true" />
                  </span>
                ) : (
                  <PlayerAvatar
                    name={match.opponent?.name ?? "Student"}
                    photo={match.opponent?.photo ?? null}
                    className="size-9"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
                    <span className="truncate">
                      {match.mode === "solo"
                        ? "Solo-dolo"
                        : match.mode === "multi"
                          ? `Multi-versus · ${match.player_count} players`
                          : match.opponent?.name ?? "Classmate"}
                    </span>
                    {match.mode === "solo" ? (
                      <Badge tone="sky">Solo run</Badge>
                    ) : (
                      <ResultBadge result={match.result} />
                    )}
                  </p>
                  {match.mode === "solo" ? (
                    <p className="text-[11px] text-dim">
                      {match.deck_title} · {match.my_score}/
                      {match.total_questions ?? rules.question_count} correct
                      {match.solo_elapsed_ms != null
                        ? ` · ${formatElapsed(match.solo_elapsed_ms)}`
                        : ""}{" "}
                      · {match.total_questions ?? rules.question_count}{" "}
                      questions ·{" "}
                      {match.seconds_per_question ?? rules.seconds_per_question}
                      s each ·{" "}
                      {match.end_reason === "completed"
                        ? ""
                        : `${endReasonLabel(match.end_reason, true).replace(
                            /\.$/,
                            "",
                          )} · `}
                      {relativeTime(match.finished_at)}
                    </p>
                  ) : (
                    <p className="text-[11px] text-dim">
                      {match.deck_title} ·{" "}
                      {match.mode === "multi"
                        ? `${match.my_score} pts`
                        : `${match.my_score}–${match.opponent_score}`}{" "}
                      · {match.total_questions ?? rules.question_count}{" "}
                      questions ·{" "}
                      {match.seconds_per_question ?? rules.seconds_per_question}
                      s each ·{" "}
                      {match.end_reason === "forfeit"
                        ? "forfeit · "
                        : match.end_reason === "abandoned"
                          ? "abandoned · "
                          : ""}
                      {relativeTime(match.finished_at)}
                    </p>
                  )}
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
                      <RefreshCw className="size-3.5" />{" "}
                      {match.mode === "solo" ? "Run again" : "Rematch"}
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <p className="text-[11px] leading-relaxed text-dim">
        Pulse Duel supports 1v1 invites, multi-versus up to{" "}
        {rules.max_players} players, and Solo-dolo practice. Choose 5–50
        questions and a 10–60s timer per question. Every multiplayer lobby waits
        for each player to press Ready, and a 30s reconnect window applies
        before a forfeit. Solo-dolo starts immediately, uses the same questions
        and timer without opponents, lobby, chat or reactions, and compares
        your run with your own best score and finish time for that deck/unit
        and timer setup. Completing a duel or Solo-dolo run earns{" "}
        {rules.complete_xp} XP, winning a multiplayer duel adds {rules.win_xp},
        capped at {rules.daily_xp_cap} XP per day. Duels never change FSRS/SM-2
        schedules, daily goals or streaks.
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
  const statusRef = useRef<string | null>(null);
  const [tick, setTick] = useState(() => Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseChoice, setPauseChoice] = useState(180);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatMessages, setChatMessages] = useState<DuelChatMessage[]>([]);
  const [reactions, setReactions] = useState<DuelReactionEvent[]>([]);
  const [soundOn, setSoundOn] = useState(duelSoundEnabled);
  const [pendingChoice, setPendingChoice] = useState<{
    index: number;
    choice: number;
  } | null>(null);
  const wsConnected = useRealtime(
    "duels",
    (event) => {
      if (event.type === "duel.changed") {
        refetchRef.current?.();
        return;
      }
      const dataPayload = event.data as {
        match_id?: unknown;
        message?: DuelChatMessage;
        reaction?: DuelReactionEvent;
      };
      if (
        dataPayload.match_id !== undefined &&
        Number(dataPayload.match_id) !== matchId
      ) {
        return;
      }
      if (
        event.type === "duel.chat" &&
        statusRef.current === "pending" &&
        dataPayload.message &&
        typeof dataPayload.message.id === "string"
      ) {
        const message = dataPayload.message;
        setChatMessages((previous) =>
          previous.some((item) => item.id === message.id)
            ? previous
            : [...previous, message].slice(-100),
        );
      } else if (
        event.type === "duel.reaction" &&
        dataPayload.reaction &&
        typeof dataPayload.reaction.event_id === "string"
      ) {
        const reaction = dataPayload.reaction;
        setReactions((previous) =>
          previous.some((item) => item.event_id === reaction.event_id)
            ? previous
            : [...previous, reaction].slice(-60),
        );
      }
    },
    Number.isFinite(matchId) ? matchId : undefined,
  );
  const { data, loading, error, refetch, setData } = useApi<DuelState>(path, {
    // WebSocket events trigger an immediate refetch; polling is the fallback.
    pollMs: wsConnected ? 8000 : 2000,
  });
  statusRef.current = data?.status ?? null;
  refetchRef.current = () => {
    void refetch(true);
  };
  const questionIndex = data?.question?.index;

  useEffect(() => {
    const timer = window.setInterval(() => setTick(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    primeDuelAudioOnce();
  }, []);

  useEffect(() => {
    setChatMessages([]);
    setReactions([]);
  }, [matchId]);

  useEffect(() => {
    if (data?.status && data.status !== "pending") setChatMessages([]);
  }, [data?.status]);

  useEffect(() => {
    if (data?.status && data.status !== "finished") setReactions([]);
  }, [data?.status]);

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
        const target =
          (data.question.all_answered ?? data.question.both_answered)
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

  async function ready() {
    if (!data) return;
    setBusy("ready");
    try {
      const state = await api.post<DuelState>(`/duels/${data.id}/ready`);
      setData(state);
      setTick(Date.now());
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not ready up.",
        "error",
      );
      await refetch(true);
    } finally {
      setBusy(null);
    }
  }

  async function startMatch() {
    if (!data) return;
    setBusy("start");
    try {
      const state = await api.post<DuelState>(`/duels/${data.id}/start`);
      setData(state);
      setTick(Date.now());
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not start the match.",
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

  async function sendLobbyChat(text: string): Promise<boolean> {
    if (!data) return false;
    setChatBusy(true);
    try {
      const response = await api.post<{ ok: boolean; message: DuelChatMessage }>(
        `/duels/${data.id}/chat`,
        { text },
      );
      const message = response.message;
      setChatMessages((previous) =>
        previous.some((item) => item.id === message.id)
          ? previous
          : [...previous, message].slice(-100),
      );
      return true;
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not send that lobby message.",
        "error",
      );
      if (
        err instanceof ApiError &&
        (err.code === "duel_chat_filtered" ||
          err.code === "duel_chat_blocked" ||
          err.code === "duel_chat_closed" ||
          err.code === "duel_chat_join_required")
      ) {
        await refetch(true);
      }
      return false;
    } finally {
      setChatBusy(false);
    }
  }

  async function sendReaction(reactionId: string): Promise<boolean> {
    if (!data) return false;
    try {
      const response = await api.post<{
        ok: boolean;
        reaction: DuelReactionEvent;
      }>(`/duels/${data.id}/reaction`, { reaction_id: reactionId });
      const reaction = response.reaction;
      setReactions((previous) =>
        previous.some((item) => item.event_id === reaction.event_id)
          ? previous
          : [...previous, reaction].slice(-60),
      );
      return true;
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not send that reaction.",
        "error",
      );
      if (
        err instanceof ApiError &&
        (err.code === "duel_reaction_unavailable" ||
          err.code === "duel_reactions_closed")
      ) {
        await refetch(true);
      }
      return false;
    }
  }

  function toggleSound() {
    setSoundOn((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem(
          "pulse:duel-reaction-sound",
          next ? "1" : "0",
        );
      } catch {
        /* storage unavailable */
      }
      return next;
    });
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
  const players = data.players?.length
    ? data.players
    : [data.me, ...(opponent ? [opponent] : [])];
  const activePlayers = players.filter(
    (player) =>
      player.status === "joined" ||
      player.status === "forfeited" ||
      !player.status,
  );
  const lobby = data.lobby ?? {
    joined_count: players.filter(
      (player) => (player.status ?? "joined") === "joined",
    ).length,
    invited_count: players.filter((player) => player.status === "invited")
      .length,
    ready_count: players.filter(
      (player) =>
        (player.status ?? "joined") === "joined" && player.ready,
    ).length,
    min_players: 2,
    max_players: data.max_players ?? players.length,
    is_ready: Boolean(data.me.ready),
    can_ready: data.status === "pending" && !data.me.ready,
    all_ready: false,
    waiting_for: [] as string[],
  };
  const isMulti = data.mode === "multi";
  const isSolo = data.mode === "solo";
  const canStart = Boolean(
    lobby.can_start ?? (data.is_host && (lobby.ready_count ?? 0) >= 2),
  );
  const pauseRequester = players.find(
    (player) => player.id === data.pause?.requested_by,
  );
  const allAnswered = Boolean(
    question?.all_answered ?? question?.both_answered,
  );
  const playerCount = question?.player_count ?? activePlayers.length;
  const answeredCount =
    question?.answered_count ??
    (question
      ? (question.my_answer !== null ? 1 : 0) +
        (question.opponent_answered ? Math.max(0, playerCount - 1) : 0)
      : 0);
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
  const endAt = allAnswered ? nextAt : deadline;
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
  const soloStartedAt = data.started_at
    ? new Date(data.started_at).getTime()
    : null;
  const soloElapsedMs =
    isSolo && data.solo
      ? data.status === "active" && soloStartedAt !== null
        ? Math.max(data.solo.elapsed_ms ?? 0, tick - soloStartedAt)
        : (data.solo.elapsed_ms ?? 0)
      : 0;
  const soloPreviousBestScore = data.solo?.previous_best_score ?? null;
  const soloPreviousBestElapsed =
    data.solo?.previous_best_elapsed_ms ?? null;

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
            {isSolo ? (
              <Timer className="size-3.5" />
            ) : (
              <Swords className="size-3.5" />
            )}{" "}
            {isSolo ? "Solo-dolo" : "Duel room"}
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
              : isSolo
                ? "Racing"
                : "Live"
            : data.status === "pending"
              ? "Waiting"
              : data.status === "finished"
                ? "Finished"
                : data.status}
        </Badge>
      </div>
    </header>
  );

  if (data.status === "pending") {
    const myStatus = data.me.status ?? "joined";
    const myReady = Boolean(lobby.is_ready || data.me.ready);
    const multi = data.mode === "multi";
    const waitingOn = lobby.waiting_for ?? [];
    const showLobbyChat = myStatus === "joined";
    return (
      <div className="space-y-5">
        {header}
        <div
          className={cx(
            "grid gap-4",
            showLobbyChat &&
              "xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start",
          )}
        >
          <div className="min-w-0 space-y-5">
        <Card className="overflow-hidden">
          <div className="flex flex-col items-center px-6 py-8 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl border border-lime/30 bg-lime/10 text-lime">
              {multi ? (
                <Users className="size-7" />
              ) : (
                <Swords className="size-7" />
              )}
            </span>
            <p className="mt-3 text-[10px] uppercase tracking-[0.16em] text-dim">
              Match lobby
            </p>
            <h2 className="mt-1 text-lg font-semibold text-ink">
              {myStatus === "invited"
                ? `${opponent?.name ?? "A classmate"} invited you`
                : data.is_host
                  ? "Gather everyone and ready up"
                  : `${opponent?.name ?? "Classmate"}'s lobby`}
            </h2>
            <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted">
              {myStatus === "invited"
                ? "Accept the invite to join the lobby. Every player must press Ready before the match starts."
                : `${data.deck_title} · ${data.total_questions} questions · ${totalSeconds}s per question. The host can start once at least 2 players are ready; otherwise the match starts automatically when everyone is ready.`}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge tone="muted">
                {multi
                  ? `Multi-versus · up to ${
                      data.max_players ?? lobby.max_players
                    } players`
                  : "1v1 duel"}
              </Badge>
              <Badge tone="amber">
                <Clock3 className="size-3" /> {totalSeconds}s per question
              </Badge>
              <Badge tone="lime">
                {lobby.ready_count}/{lobby.joined_count} ready
              </Badge>
            </div>

            <div className="mt-6 w-full max-w-2xl">
              <div className="mb-2 flex items-center justify-between text-[11px] text-dim">
                <span>Players</span>
                <span>
                  {lobby.joined_count} joined · {lobby.invited_count} invited
                  {lobby.min_players > lobby.joined_count
                    ? ` · need at least ${lobby.min_players}`
                    : ""}
                </span>
              </div>
              <ProgressBar
                value={
                  lobby.joined_count
                    ? (lobby.ready_count / lobby.joined_count) * 100
                    : 0
                }
                color="var(--color-lime)"
                label="Players ready"
              />
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {players.map((player) => {
                  const status = player.status ?? "joined";
                  const statusLabel =
                    status === "invited"
                      ? "Invited"
                      : status === "declined"
                        ? "Declined"
                        : status === "forfeited"
                          ? "Left"
                          : player.ready
                            ? "Ready"
                            : "Not ready";
                  const statusTone =
                    status === "joined" && player.ready
                      ? "lime"
                      : status === "invited"
                        ? "amber"
                        : "muted";
                  return (
                    <div
                      key={player.id}
                      className={cx(
                        "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left",
                        player.is_me
                          ? "border-lime/30 bg-lime/[0.04]"
                          : "border-line bg-elevated/40",
                        status === "declined" && "opacity-60",
                      )}
                    >
                      <PlayerAvatar
                        name={player.name}
                        photo={player.photo}
                        className="size-9"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-ink">
                          {player.name}
                          {player.is_me ? " (You)" : ""}
                        </p>
                        <p className="text-[10px] text-dim">
                          {player.is_host ? "Host" : "Player"}
                        </p>
                      </div>
                      <Badge tone={statusTone}>{statusLabel}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="mt-4 text-xs text-muted" aria-live="polite">
              {myStatus === "invited"
                ? "Waiting for you to accept the invite."
                : lobby.all_ready
                  ? "Everyone is ready. Starting the match…"
                  : data.is_host && canStart
                    ? `${lobby.ready_count} players are ready. Start the match when you're set.`
                    : !myReady
                      ? "Press Ready when you're set to begin."
                      : waitingOn.length
                        ? `Waiting for ${waitingOn.join(", ")}.`
                        : lobby.joined_count < lobby.min_players
                          ? multi
                            ? "Share the invite link so classmates can join the lobby."
                            : "Share the private lobby link so a classmate can join."
                          : "Waiting for everyone to press Ready."}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {myStatus === "invited" ? (
                <>
                  <Button
                    loading={busy === "accept"}
                    onClick={() => void accept()}
                  >
                    <CheckCircle2 className="size-4" /> Accept & join lobby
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
                  loading={busy === "ready"}
                  disabled={myReady || !lobby.can_ready}
                  onClick={() => void ready()}
                >
                  {myReady ? (
                    <>
                      <CheckCircle2 className="size-4" /> You're ready
                    </>
                  ) : (
                    <>
                      <Check className="size-4" /> I'm ready
                    </>
                  )}
                </Button>
              )}
              {data.is_host ? (
                <Button
                  loading={busy === "start"}
                  disabled={!canStart}
                  title={
                    canStart
                      ? "Start the match with ready players"
                      : "At least 2 players must be ready to start"
                  }
                  onClick={() => void startMatch()}
                >
                  <Play className="size-4" /> Start match
                </Button>
              ) : null}
              {data.is_host ? (
                <Button
                  variant="ghost"
                  loading={busy === "cancel"}
                  onClick={() => void cancel()}
                >
                  Cancel lobby
                </Button>
              ) : null}
            </div>

            {data.code ? (
              <div className="mt-5 w-full max-w-md rounded-2xl border border-line bg-elevated/60 p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-dim">
                  {data.mode === "multi"
                    ? "Lobby invite code & link"
                    : "Private lobby code"}
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.22em] text-ink">
                  {data.code}
                </p>
                <p className="mt-1 text-center text-[10px] leading-4 text-dim">
                  Share the link so classmates can join
                  {data.mode === "multi"
                    ? ` up to ${data.max_players ?? lobby.max_players} players`
                    : " your lobby"}
                  .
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
                        "Lobby link",
                      )
                    }
                  >
                    <Link2 className="size-3.5" /> Copy link
                  </Button>
                </div>
              </div>
            ) : null}
            {data.expires_at ? (
              <p className="mt-4 text-[11px] text-dim">
                Lobby created {relativeTime(data.created_at)} · expires{" "}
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
          Updates live as players accept and ready up.
        </p>
          </div>
          {showLobbyChat ? (
            <div className="min-w-0 xl:sticky xl:top-4">
              <LobbyChatPanel
                matchId={data.id}
                messages={chatMessages}
                meId={data.me.id}
                chat={data.chat}
                now={tick}
                busy={chatBusy}
                onSend={sendLobbyChat}
              />
            </div>
          ) : null}
        </div>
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
    const multi = data.mode === "multi";
    const standings = [...players]
      .filter(
        (player) =>
          player.status === "joined" ||
          player.status === "forfeited" ||
          !player.status,
      )
      .sort((a, b) => b.score - a.score);
    const playerNames = new Map(
      players.map((player) => [player.id, player.name]),
    );
    const solo = data.solo;
    const previousBest = solo?.previous_best_score ?? null;
    const bestScore = solo?.best_score ?? previousBest;
    const bestElapsed =
      solo?.best_elapsed_ms ?? solo?.previous_best_elapsed_ms ?? null;
    const personalBest = Boolean(solo?.is_personal_best);
    const soloCompleted = data.end_reason === "completed";
    const accuracy = Math.round(
      (data.score.mine / Math.max(1, data.total_questions)) * 100,
    );
    const soloTitle = !soloCompleted
      ? "Solo-dolo ended"
      : personalBest && previousBest !== null
        ? "New personal best!"
        : "Solo-dolo complete";
    const soloScope = data.unit
      ? `this deck's Unit ${data.unit} and timer`
      : "this deck and timer";
    const soloMessage = !soloCompleted
      ? endReasonLabel(data.end_reason, true)
      : personalBest
        ? previousBest === null
          ? `You set your first Solo-dolo benchmark for ${soloScope}. Run it again to beat your own score and time.`
          : `You beat your previous best of ${previousBest}/${data.total_questions} · ${formatElapsed(solo?.previous_best_elapsed_ms)}.`
        : previousBest !== null
          ? `Your best for ${soloScope} is ${bestScore ?? previousBest}/${data.total_questions} · ${formatElapsed(bestElapsed)}.`
          : "Run complete.";
    return (
      <div className="space-y-5">
        {header}
        {!isSolo ? (
          <PostMatchCelebration
            data={data}
            players={players}
            reactions={reactions}
            now={tick}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onSendReaction={sendReaction}
          />
        ) : null}
        {isSolo ? (
          <Card
            className={cx(
              "overflow-hidden",
              soloCompleted && personalBest
                ? "border-lime/30 bg-lime/[0.03]"
                : "border-line",
            )}
          >
            <div className="flex flex-col items-center px-6 py-10 text-center">
              <span
                className={cx(
                  "flex size-14 items-center justify-center rounded-2xl border",
                  soloCompleted && personalBest
                    ? "border-lime/30 bg-lime/10 text-lime"
                    : "border-sky/30 bg-sky/10 text-sky",
                )}
              >
                {soloCompleted && personalBest ? (
                  <Trophy className="size-7" />
                ) : (
                  <Timer className="size-7" />
                )}
              </span>
              <p className="mt-3 text-[10px] uppercase tracking-[0.16em] text-dim">
                Solo-dolo result
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-ink">
                {soloTitle}
              </h2>
              <p className="mt-4 font-mono text-4xl font-semibold leading-none text-ink">
                {data.score.mine}
                <span className="text-lg font-normal text-dim">
                  {" "}
                  / {data.total_questions}
                </span>
              </p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-dim">
                correct
              </p>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
                {soloMessage}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Badge tone="amber">
                  <Timer className="size-3" />{" "}
                  {formatElapsed(solo?.elapsed_ms)}
                </Badge>
                <Badge tone="muted">{accuracy}% accuracy</Badge>
                {personalBest && previousBest === null ? (
                  <Badge tone="sky">First benchmark</Badge>
                ) : null}
                {previousBest !== null && bestScore !== null ? (
                  <Badge tone="sky">
                    Best {bestScore}/{data.total_questions} ·{" "}
                    {formatElapsed(bestElapsed)}
                  </Badge>
                ) : null}
                {data.xp_earned > 0 ? (
                  <Badge tone="amber">
                    <Zap className="size-3" /> +{data.xp_earned} XP
                  </Badge>
                ) : null}
              </div>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {data.can_rematch ? (
                  <Button
                    loading={busy === "rematch"}
                    onClick={() => void rematch()}
                  >
                    <RefreshCw className="size-4" /> Play again
                  </Button>
                ) : null}
                <Link to="/duels">
                  <Button variant="secondary">Back to Pulse Duel</Button>
                </Link>
              </div>
              <p className="mt-4 max-w-sm text-[11px] leading-relaxed text-dim">
                Same setup · {data.total_questions} questions · {totalSeconds}s
                each. Beat your score first, then your finish time.
              </p>
            </div>
          </Card>
        ) : (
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
            {!multi ? (
              <p className="mt-1 font-mono text-lg text-muted">
                {data.score.mine} – {data.score.opponent}
              </p>
            ) : null}
            <p className="mt-2 max-w-md text-sm text-muted">
              {data.end_reason === "forfeit"
                ? result === "win"
                  ? multi
                    ? "Another player did not reconnect within 30 seconds."
                    : "Opponent did not reconnect within 30 seconds."
                  : "You did not reconnect within 30 seconds."
                : endReasonLabel(data.end_reason)}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Badge tone={result === "win" ? "lime" : "muted"}>
                {multi
                  ? `${standings.length}-player multi-versus`
                  : `vs ${opponent?.name ?? "classmate"}`}
              </Badge>
              {data.xp_earned > 0 ? (
                <Badge tone="amber">
                  <Zap className="size-3" /> +{data.xp_earned} XP
                </Badge>
              ) : null}
            </div>
            {multi ? (
              <div className="mt-5 w-full max-w-md space-y-2 text-left">
                {standings.map((player, index) => (
                  <div
                    key={player.id}
                    className={cx(
                      "flex items-center gap-3 rounded-xl border px-3 py-2",
                      player.is_me
                        ? "border-lime/30 bg-lime/[0.04]"
                        : "border-line bg-elevated/40",
                    )}
                  >
                    <span className="w-5 shrink-0 font-mono text-xs text-dim">
                      {index + 1}
                    </span>
                    <PlayerAvatar
                      name={player.name}
                      photo={player.photo}
                      className="size-8"
                    />
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink">
                      {player.name}
                      {player.is_me ? " (You)" : ""}
                    </span>
                    <span className="font-mono text-sm font-semibold text-ink">
                      {player.score}
                    </span>
                    {data.winner_id === player.id ? (
                      <Trophy
                        className="size-3.5 shrink-0 text-lime"
                        aria-label="Winner"
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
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
        )}

        {data.last ? (
          <Card>
            <CardHeader
              title="Last question"
              subtitle={
                isSolo
                  ? "Revealed after your final answer."
                  : "Revealed after the final answer."
              }
              icon={<CheckCircle2 className="size-4" />}
              action={
                <Badge tone={data.last.my_correct ? "lime" : "danger"}>
                  {data.last.my_correct ? "You were right" : "You missed this"}
                </Badge>
              }
            />
            <div className="space-y-3 p-5">
              <QuestionText
                text={data.last.prompt}
                className="text-sm font-medium leading-relaxed text-ink"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                {(data.last.options ?? []).map((option, index) => {
                  const mine = data.last?.my_answer === index;
                  const theirs = data.last?.opponent_answer === index;
                  const correct = data.last?.correct_index === index;
                  const answerers = (data.last?.answers ?? []).filter(
                    (answer) => answer.choice === index,
                  );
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
                      <InlineCodeText text={option} />
                      <span className="ml-2 inline-flex flex-wrap gap-1 text-[10px]">
                        {answerers.length
                          ? answerers.map((answer) => (
                              <Badge
                                key={answer.user_id}
                                tone={answer.is_me ? "muted" : "sky"}
                              >
                                {answer.is_me
                                  ? "You"
                                  : (playerNames.get(answer.user_id) ?? "Player")}
                              </Badge>
                            ))
                          : data.last?.answers
                            ? null
                            : (
                              <>
                                {mine ? <Badge tone="muted">You</Badge> : null}
                                {theirs ? <Badge tone="sky">Them</Badge> : null}
                              </>
                            )}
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

      <div
        className={cx(
          "grid gap-3",
          isSolo
            ? "grid-cols-1 sm:grid-cols-2"
            : activePlayers.length > 2
              ? "sm:grid-cols-2 lg:grid-cols-3"
              : "grid-cols-2",
        )}
      >
        {activePlayers.map((player) => {
          const mine = Boolean(player.is_me || player.id === data.me.id);
          return (
            <Card
              key={player.id}
              className={cx(
                "flex items-center gap-3 p-3",
                mine && "border-lime/25",
              )}
            >
              <PlayerAvatar
                name={player.name}
                photo={player.photo}
                className="size-10"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-ink">
                  {mine ? "You" : player.name}
                  {player.is_host && !isSolo ? " · Host" : ""}
                </p>
                <p className="text-[10px] text-dim">
                  {isSolo
                    ? "Racing the clock"
                    : player.status === "forfeited"
                      ? "Left the duel"
                      : player.connected === false
                        ? "Reconnecting…"
                        : "Playing"}
                </p>
              </div>
              <p
                className={cx(
                  "font-mono text-xl font-semibold",
                  mine ? "text-lime" : "text-sky",
                )}
              >
                {player.score}
              </p>
            </Card>
          );
        })}
        {isSolo ? (
          <Card className="flex items-center gap-3 p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-amber/30 bg-amber/10 text-amber">
              <Timer className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-ink">
                Race the clock
              </p>
              <p className="truncate text-[10px] text-dim">
                {soloPreviousBestScore != null
                  ? `Best ${soloPreviousBestScore}/${data.total_questions} · ${formatElapsed(soloPreviousBestElapsed)}`
                  : "First run · set your best"}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-lg font-semibold leading-tight text-amber">
                {formatElapsed(soloElapsedMs)}
              </p>
              <p className="text-[9px] uppercase tracking-[0.12em] text-dim">
                elapsed
              </p>
            </div>
          </Card>
        ) : null}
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
                  {isMulti
                    ? "another player"
                    : (opponent?.name ?? "your opponent")}
                  …
                </span>
              ) : (
                <span>
                  {pauseRequester?.name ?? opponent?.name ?? "Another player"}{" "}
                  requested a{" "}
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
      ) : data.status === "active" && !isSolo && data.pause?.can_request ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-dim">
            Need a moment? Request a cooperative pause. You have{" "}
            {data.pause.pauses_left} pause
            {data.pause.pauses_left === 1 ? "" : "s"} left.
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const options = data.pause?.options ?? [60, 180, 300];
              setPauseChoice(options.includes(180) ? 180 : options[0]);
              setPauseOpen(true);
            }}
          >
            <Pause className="size-3.5" /> Request pause
          </Button>
        </div>
      ) : null}

      {!isSolo ? (
      <Modal
        open={pauseOpen}
        onClose={() => setPauseOpen(false)}
        title="Request a pause"
        subtitle={
          isMulti
            ? "Another player must accept. The timer freezes only after they agree."
            : "Your opponent must accept. The timer freezes only after they agree."
        }
        icon={Pause}
        tone="amber"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setPauseOpen(false)}
              disabled={busy === "pause-request"}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="primary"
              loading={busy === "pause-request"}
              onClick={() => void requestPause(pauseChoice)}
            >
              <Pause className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                Request {pauseChoice / 60} min pause
              </span>
              <span className="sm:hidden">Request pause</span>
            </ModalButton>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[11px] leading-[1.55] text-muted">
            Choose how long you need.{" "}
            {isMulti ? "Another player" : "Your opponent"} can accept or
            decline. The duel resumes automatically when the pause ends. Each
            player gets two pauses, and a duel can be paused for up to{" "}
            {Math.floor((data.pause?.max_total_seconds ?? 600) / 60)} minutes
            total.
          </p>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                Pause length
              </p>
              <p className="text-[10px] leading-3 text-dim">
                {data.pause?.pauses_left ?? 2} pause
                {(data.pause?.pauses_left ?? 2) === 1 ? "" : "s"} left
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label="Pause length"
              className="grid grid-cols-3 gap-2"
            >
              {(data.pause?.options ?? [60, 180, 300]).map((seconds) => {
                const selected = pauseChoice === seconds;
                return (
                  <button
                    key={seconds}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={busy === "pause-request"}
                    onClick={() => setPauseChoice(seconds)}
                    className={cx(
                      "flex min-h-[52px] flex-col items-center justify-center rounded-[10px] border px-2 py-1.5 transition disabled:cursor-not-allowed disabled:opacity-60",
                      selected
                        ? "border-lime/35 bg-lime/[0.08]"
                        : "border-line bg-elevated hover:border-line hover:bg-hover",
                    )}
                  >
                    <span
                      className={cx(
                        "text-[12px] font-semibold leading-4",
                        selected ? "text-lime" : "text-ink",
                      )}
                    >
                      {seconds / 60} min
                    </span>
                    <span
                      className={cx(
                        "mt-0.5 text-[10px] leading-[14px]",
                        selected ? "text-lime" : "text-dim",
                      )}
                    >
                      {selected ? "Selected" : "Tap to choose"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-[10px] border border-line bg-elevated px-3 py-2">
            <Clock3 className="size-3.5 shrink-0 text-amber" aria-hidden="true" />
            <p className="text-[11px] leading-[1.4] text-muted">
              The timer freezes only after{" "}
              {isMulti ? "another player" : "your opponent"} accepts.
            </p>
          </div>
        </div>
      </Modal>
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-5 py-3">
          <Badge tone="muted">
            Question {Math.min(data.current_index + 1, data.total_questions)} /{" "}
            {data.total_questions}
          </Badge>
          <div
            className={cx(
              "flex items-center gap-1.5 font-mono text-xs",
              allAnswered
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
              : allAnswered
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
                allAnswered
                  ? "var(--color-sky)"
                  : secondsLeft <= 5
                    ? "var(--color-danger)"
                    : "var(--color-lime)"
              }
              label="Time left for this question"
            />
            <QuestionText
              text={question.prompt}
              className="mt-5 text-base font-semibold leading-relaxed text-ink sm:text-lg"
            />
            <div className="mt-4 grid gap-2">
              {(question.options ?? []).map((option, index) => {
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
                    <InlineCodeText text={option} className="min-w-0 flex-1" />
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
              {!isSolo ? (
                isMulti ? (
                  <Badge tone={allAnswered ? "sky" : "muted"}>
                    {answeredCount}/{playerCount} answered
                  </Badge>
                ) : question.opponent_answered ? (
                  <Badge tone="sky">Opponent answered</Badge>
                ) : (
                  <Badge tone="muted">Opponent thinking…</Badge>
                )
              ) : null}
              {allAnswered ? (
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
        {isSolo
          ? "Solo-dolo uses the same questions and per-question clock without an opponent. It never affects flashcards, goals or streaks."
          : "Leaving this page for more than 30 seconds forfeits your place in the duel. This does not affect flashcards, goals or streaks."}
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
            challenged you to a {data.total_questions}-question{" "}
            {data.mode === "multi" ? "multi-versus" : ""} duel
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Badge tone="muted">{data.deck_title}</Badge>
            <Badge tone="muted">
              {data.mode === "multi"
                ? `Multi-versus · ${data.player_count}/${data.max_players} players`
                : "1v1 duel"}
            </Badge>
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
                {data.mode === "multi" ? (
                  <Users className="size-4" />
                ) : (
                  <Swords className="size-4" />
                )}{" "}
                Join lobby
              </Button>
            )}
            <Link to="/duels">
              <Button variant="ghost">Cancel</Button>
            </Link>
          </div>
          <p className="mt-4 max-w-sm text-[11px] leading-relaxed text-dim">
            {data.is_guest
              ? "This invite is already reserved for you."
              : data.mode === "multi"
                ? `You'll join the multi-versus lobby. Up to ${data.max_players} players can join before it starts.`
                : "The first classmate to join gets this one-time lobby link."}{" "}
            You'll enter the lobby and press Ready before the match can start.
            Duels do not change your flashcard schedule, daily goals or
            streaks.
          </p>
        </div>
      </Card>
    </div>
  );
}
