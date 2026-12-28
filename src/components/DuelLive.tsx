import {
  Crown,
  Flame,
  MessageSquare,
  SendHorizontal,
  Smile,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { useToast } from "../context/Toast";
import { unlockDuelAudio, playDuelFx, type DuelFxTone } from "../lib/duelFx";
import { initials } from "../lib/format";
import type {
  DuelChatMessage,
  DuelChatState,
  DuelPlayer,
  DuelReactionEvent,
  DuelState,
} from "../lib/types";
import { Badge, Button, Card, cx } from "./ui";

type ReactionTone = "lime" | "sky" | "amber" | "danger";

interface ReactionVisual {
  id: string;
  kind: "quick" | "emote";
  text: string;
  emoji?: string;
  animated: boolean;
  tone: ReactionTone;
}

const QUICK_REACTIONS: ReactionVisual[] = [
  { id: "qc_gg", kind: "quick", text: "GG!", animated: false, tone: "lime" },
  { id: "qc_good_game", kind: "quick", text: "Good game!", animated: false, tone: "sky" },
  { id: "qc_well_played", kind: "quick", text: "Well played!", animated: false, tone: "amber" },
  { id: "qc_close_game", kind: "quick", text: "That was close!", animated: false, tone: "sky" },
  { id: "qc_rematch", kind: "quick", text: "Rematch?", animated: false, tone: "lime" },
  { id: "qc_thanks", kind: "quick", text: "Thanks for the game!", animated: false, tone: "amber" },
  { id: "qc_respect", kind: "quick", text: "Respect!", animated: false, tone: "lime" },
  { id: "qc_nice_one", kind: "quick", text: "Nice one!", animated: false, tone: "sky" },
  { id: "qc_my_bad", kind: "quick", text: "My bad!", animated: false, tone: "danger" },
  { id: "qc_next_time", kind: "quick", text: "Good luck next time!", animated: false, tone: "sky" },
  { id: "aq_gg_wp", kind: "quick", text: "GG WP! 🎉", animated: true, tone: "lime" },
  { id: "aq_clutch", kind: "quick", text: "CLUTCH! ⚡", animated: true, tone: "sky" },
  { id: "aq_what_a_game", kind: "quick", text: "What a game! 🔥", animated: true, tone: "amber" },
  { id: "aq_too_close", kind: "quick", text: "Too close! 😅", animated: true, tone: "sky" },
  { id: "aq_rematch_now", kind: "quick", text: "REMATCH! 🔁", animated: true, tone: "lime" },
  { id: "aq_goat", kind: "quick", text: "GOAT! 🐐", animated: true, tone: "amber" },
  { id: "aq_big_brain", kind: "quick", text: "Big brain! 🧠", animated: true, tone: "sky" },
  { id: "aq_oops", kind: "quick", text: "Oops! 💀", animated: true, tone: "danger" },
  { id: "aq_salute", kind: "quick", text: "o7 Salute!", animated: true, tone: "sky" },
  { id: "aq_podium", kind: "quick", text: "Podium time! 🏆", animated: true, tone: "amber" },
];

const EMOTE_REACTIONS: ReactionVisual[] = [
  { id: "em_gg", kind: "emote", emoji: "🤝", text: "GG", animated: false, tone: "lime" },
  { id: "em_trophy", kind: "emote", emoji: "🏆", text: "Champion", animated: false, tone: "amber" },
  { id: "em_clap", kind: "emote", emoji: "👏", text: "Clap", animated: false, tone: "sky" },
  { id: "em_fire", kind: "emote", emoji: "🔥", text: "Fire", animated: false, tone: "amber" },
  { id: "em_cool", kind: "emote", emoji: "😎", text: "Cool", animated: false, tone: "sky" },
  { id: "em_cry", kind: "emote", emoji: "😭", text: "Crying", animated: false, tone: "sky" },
  { id: "em_skull", kind: "emote", emoji: "💀", text: "Dead", animated: false, tone: "danger" },
  { id: "em_goat", kind: "emote", emoji: "🐐", text: "GOAT", animated: false, tone: "lime" },
  { id: "em_salute", kind: "emote", emoji: "🫡", text: "Salute", animated: false, tone: "sky" },
  { id: "em_heart", kind: "emote", emoji: "💚", text: "GGWP", animated: false, tone: "lime" },
  { id: "aem_gg", kind: "emote", emoji: "🎉🏆", text: "GG!", animated: true, tone: "amber" },
  { id: "aem_respect", kind: "emote", emoji: "🤜🤛", text: "Respect", animated: true, tone: "lime" },
  { id: "aem_clutch", kind: "emote", emoji: "⚡😤", text: "Clutch!", animated: true, tone: "sky" },
  { id: "aem_cooked", kind: "emote", emoji: "🔥😵", text: "Cooked!", animated: true, tone: "amber" },
  { id: "aem_big_brain", kind: "emote", emoji: "🧠✨", text: "Big brain", animated: true, tone: "sky" },
  { id: "aem_ice", kind: "emote", emoji: "🧊🥶", text: "Ice cold", animated: true, tone: "sky" },
  { id: "aem_melt", kind: "emote", emoji: "🫠", text: "Melted", animated: true, tone: "amber" },
  { id: "aem_rematch", kind: "emote", emoji: "🔁👀", text: "Rematch?", animated: true, tone: "lime" },
  { id: "aem_crown", kind: "emote", emoji: "👑🐐", text: "Crowned", animated: true, tone: "amber" },
  { id: "aem_8am", kind: "emote", emoji: "🥱☕", text: "8 AM energy", animated: true, tone: "sky" },
];

const CATALOG: Record<string, ReactionVisual> = Object.fromEntries(
  [...QUICK_REACTIONS, ...EMOTE_REACTIONS].map((item) => [item.id, item]),
);

const TONE_CHIP: Record<ReactionTone, string> = {
  lime: "border-lime/40 bg-lime/10 text-ink hover:border-lime/70",
  sky: "border-sky/40 bg-sky/10 text-ink hover:border-sky/70",
  amber: "border-amber/40 bg-amber/10 text-ink hover:border-amber/70",
  danger: "border-danger/40 bg-danger/10 text-ink hover:border-danger/70",
};

const TONE_BUBBLE: Record<ReactionTone, string> = {
  lime: "border-lime/45 bg-surface/95 text-ink",
  sky: "border-sky/45 bg-surface/95 text-ink",
  amber: "border-amber/45 bg-surface/95 text-ink",
  danger: "border-danger/45 bg-surface/95 text-ink",
};

const TONE_STRONG: Record<ReactionTone, string> = {
  lime: "text-lime",
  sky: "text-sky",
  amber: "text-amber",
  danger: "text-danger",
};

const CONTEXT_SECTIONS: Array<{
  key: "win" | "lose" | "draw" | "any";
  label: string;
}> = [
  { key: "win", label: "Winner roasts" },
  { key: "lose", label: "Self-roasts" },
  { key: "draw", label: "Draw roasts" },
  { key: "any", label: "Any outcome" },
];

function formatCooldown(seconds: number): string {
  const safe = Math.max(1, Math.ceil(seconds));
  if (safe < 60) return `${safe}s`;
  if (safe < 3600) return `${Math.ceil(safe / 60)}m`;
  return `${Math.ceil(safe / 3600)}h`;
}

function formatClock(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function bubbleSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function fxToneFor(reaction: DuelReactionEvent): DuelFxTone {
  if (reaction.kind === "context") return "context";
  if (reaction.kind === "emote") {
    return reaction.animated ? "anim_emote" : "emote";
  }
  return reaction.animated ? "anim_quick" : "quick";
}

function DuelAvatar({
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
        "flex shrink-0 items-center justify-center rounded-full border border-line bg-elevated text-xs font-semibold text-ink",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function LobbyChatPanel({
  matchId,
  messages,
  meId,
  chat,
  now,
  busy,
  onSend,
}: {
  matchId: number;
  messages: DuelChatMessage[];
  meId: number;
  chat?: DuelChatState;
  now: number;
  busy: boolean;
  onSend: (text: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const blockedRemaining = chat?.blocked_until
    ? Math.max(
        0,
        Math.ceil((new Date(chat.blocked_until).getTime() - now) / 1000),
      )
    : 0;
  const disabled = !chat?.enabled || blockedRemaining > 0;
  const inputId = `lobby-chat-${matchId}`;

  useEffect(() => {
    const log = logRef.current;
    if (!log) return;
    log.scrollTop = log.scrollHeight;
  }, [messages.length]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || disabled || busy) return;
    const ok = await onSend(text);
    if (ok) setDraft("");
  }

  return (
    <Card className="flex min-w-0 flex-col overflow-hidden">
      <div className="flex items-start gap-2.5 border-b border-line/70 px-4 py-3.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-success-bg text-lime">
          <MessageSquare className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[13px] font-semibold leading-5 text-ink">
            Lobby chat
          </h2>
          <p className="text-[10px] leading-[14px] text-dim">
            Only joined players · messages vanish when the match starts
          </p>
        </div>
        <Badge tone="muted" className="shrink-0">
          Ephemeral
        </Badge>
      </div>

      <div
        ref={logRef}
        role="log"
        aria-label="Lobby chat messages"
        aria-live="polite"
        aria-relevant="additions"
        tabIndex={0}
        className="flex max-h-[260px] min-h-[150px] flex-1 flex-col gap-2 overflow-y-auto px-4 py-3"
      >
        {messages.length === 0 ? (
          <div className="m-auto max-w-[240px] text-center">
            <p className="text-xs font-medium text-muted">
              No messages yet.
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-dim">
              Say hi while everyone gets ready. Nothing is saved — late joiners
              only see new messages, and the room closes at match start.
            </p>
          </div>
        ) : (
          messages.map((message) => {
            const isMe = message.user_id === meId;
            return (
              <div
                key={message.id}
                className={cx(
                  "flex min-w-0 flex-col gap-0.5",
                  isMe ? "items-end" : "items-start",
                )}
              >
                <div className="flex items-center gap-1.5 text-[10px] leading-4 text-dim">
                  <span className="font-medium text-muted">
                    {isMe ? "You" : message.name}
                  </span>
                  <time dateTime={message.created_at}>
                    {formatClock(message.created_at)}
                  </time>
                </div>
                <p
                  className={cx(
                    "max-w-[88%] whitespace-pre-wrap break-words rounded-xl border px-2.5 py-1.5 text-xs leading-relaxed",
                    isMe
                      ? "border-lime/30 bg-lime/[0.08] text-ink"
                      : "border-line bg-elevated/70 text-ink",
                  )}
                >
                  {message.text}
                </p>
              </div>
            );
          })
        )}
      </div>

      {blockedRemaining > 0 ? (
        <p
          role="status"
          className="mx-3 mb-2 rounded-lg border border-warning-border bg-warning-bg px-2.5 py-2 text-[11px] leading-relaxed text-warning"
        >
          Lobby chat is paused for {formatCooldown(blockedRemaining)} after a
          blocked message. Each repeat offense doubles the pause.
        </p>
      ) : null}

      <form
        onSubmit={(event) => void submit(event)}
        className="border-t border-line/70 p-3"
      >
        <div className="flex items-center gap-2">
          <label htmlFor={inputId} className="sr-only">
            Message the lobby
          </label>
          <input
            id={inputId}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={300}
            disabled={disabled}
            autoComplete="off"
            placeholder={
              disabled && blockedRemaining > 0
                ? `Chat paused · ${formatCooldown(blockedRemaining)}`
                : disabled
                  ? "Lobby chat is closed"
                  : "Message the lobby…"
            }
            className="h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-elevated px-3 text-[13px] text-ink outline-none transition placeholder:text-dim focus:border-lime/60 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <Button
            type="submit"
            size="sm"
            loading={busy}
            disabled={disabled || busy || !draft.trim()}
            className="h-10 shrink-0 px-3"
          >
            <SendHorizontal className="size-3.5" aria-hidden="true" />
            Send
          </Button>
        </div>
        <p className="mt-1.5 text-[10px] leading-[14px] text-dim">
          Plain text + emoji only · 300 characters · no history, export or
          notifications
        </p>
      </form>
    </Card>
  );
}

function Podium({
  data,
  players,
}: {
  data: DuelState;
  players: DuelPlayer[];
}) {
  const ranked = useMemo(() => {
    return [...players]
      .filter(
        (player) =>
          player.status === "joined" ||
          player.status === "forfeited" ||
          !player.status,
      )
      .sort((a, b) => b.score - a.score);
  }, [players]);

  if (ranked.length === 0) return null;

  const draw = data.result === "draw" || data.winner_id == null;
  const winner =
    ranked.find((player) => player.id === data.winner_id) ?? ranked[0];

  type Step = {
    player: DuelPlayer;
    place: 1 | 2 | 3 | "tie";
    delay: number;
  };
  let steps: Step[] = [];
  if (draw) {
    steps = ranked.slice(0, 2).map((player, index) => ({
      player,
      place: "tie",
      delay: index * 90,
    }));
  } else {
    const first = winner;
    const second = ranked.find((player) => player.id !== first.id);
    const third = ranked.find(
      (player) => player.id !== first.id && player.id !== second?.id,
    );
    steps = [
      ...(second ? [{ player: second, place: 2 as const, delay: 120 }] : []),
      { player: first, place: 1 as const, delay: 0 },
      ...(third ? [{ player: third, place: 3 as const, delay: 220 }] : []),
    ];
  }

  const confetti = Array.from({ length: 16 }, (_, index) => {
    const colors = [
      "var(--color-lime)",
      "var(--color-sky)",
      "var(--color-amber)",
      "var(--color-ink)",
    ];
    return {
      left: `${(index * 37 + 11) % 96}%`,
      delay: `${(index % 8) * 140}ms`,
      drift: `${((index % 5) - 2) * 18}px`,
      color: colors[index % colors.length],
      rotate: `${(index * 47) % 180}deg`,
    };
  });

  return (
    <div className="relative overflow-hidden rounded-[14px] border border-line bg-gradient-to-b from-lime/[0.06] via-surface to-surface p-4 sm:p-6">
      <div
        className="duel-spotlight pointer-events-none absolute left-1/2 top-0 h-44 w-80 -translate-x-1/2 rounded-full bg-lime/15 blur-3xl"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {confetti.map((piece, index) => (
          <span
            key={index}
            className="duel-confetti-piece"
            style={{
              left: piece.left,
              background: piece.color,
              animationDelay: piece.delay,
              ["--duel-drift" as string]: piece.drift,
              transform: `rotate(${piece.rotate})`,
            }}
          />
        ))}
      </div>

      <div className="relative">
        <p className="text-center text-[10px] font-semibold uppercase leading-3 tracking-[0.16em] text-dim">
          {draw ? "Tied finish" : "Final podium"}
        </p>
        <div className="mx-auto mt-4 flex max-w-[430px] items-end justify-center gap-2 sm:gap-4">
          {steps.map(({ player, place, delay }) => {
            const first = place === 1;
            const tie = place === "tie";
            const stepHeight = first
              ? "h-[74px] sm:h-[92px]"
              : place === 2
                ? "h-[54px] sm:h-[68px]"
                : tie
                  ? "h-[62px] sm:h-[74px]"
                  : "h-[42px] sm:h-[52px]";
            const stepTone = first
              ? "border-lime/45 bg-gradient-to-t from-lime/20 to-lime/[0.05] text-lime"
              : place === 2
                ? "border-sky/40 bg-gradient-to-t from-sky/15 to-sky/[0.04] text-sky"
                : tie
                  ? "border-line bg-gradient-to-t from-elevated to-elevated/40 text-ink"
                  : "border-amber/40 bg-gradient-to-t from-amber/15 to-amber/[0.04] text-amber";
            const rankLabel = first
              ? "1st"
              : place === 2
                ? "2nd"
                : place === 3
                  ? "3rd"
                  : "Tied";
            return (
              <div
                key={player.id}
                className="duel-podium-rise flex min-w-0 flex-1 flex-col items-center"
                style={{ animationDelay: `${delay}ms` }}
              >
                <div className="flex h-5 items-end justify-center">
                  {first ? (
                    <Crown
                      className="duel-crown size-5 text-amber"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
                <DuelAvatar
                  name={player.name}
                  photo={player.photo}
                  className={cx(
                    "mt-1 rounded-full border-2",
                    first
                      ? "size-11 border-lime/60 sm:size-12"
                      : "size-9 border-line sm:size-10",
                  )}
                />
                <p className="mt-1.5 max-w-full truncate text-[11px] font-semibold text-ink sm:text-xs">
                  {player.name}
                  {player.is_me ? " (You)" : ""}
                </p>
                <div
                  className={cx(
                    "mt-2 flex w-full flex-col items-center justify-end rounded-t-[12px] border border-b-0 px-1.5 pb-2 pt-1.5",
                    stepTone,
                    stepHeight,
                  )}
                >
                  <span className="text-[9px] font-semibold uppercase leading-3 tracking-[0.12em]">
                    {rankLabel}
                  </span>
                  <span className="font-mono text-xl font-semibold leading-6 sm:text-2xl">
                    {player.score}
                  </span>
                  <span className="text-[9px] uppercase tracking-[0.12em] text-dim">
                    pts
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function FloatingReaction({
  reaction,
  now,
}: {
  reaction: DuelReactionEvent;
  now: number;
}) {
  const visual = CATALOG[reaction.reaction_id];
  const tone = visual?.tone ?? "lime";
  const seed = bubbleSeed(reaction.event_id);
  const isContext = reaction.kind === "context";
  const left = isContext ? 4 + (seed % 26) : 6 + (seed % 58);
  const duration = isContext ? 5000 : reaction.animated ? 3900 : 3300;
  const sway = ((seed >> 5) % 41) - 20;
  const senderLabel = reaction.sender_name;
  const emoji = reaction.emoji || visual?.emoji || "";
  const text = reaction.text || visual?.text || "";
  const style = {
    left: `${left}%`,
    bottom: "8%",
    ["--duel-duration" as string]: `${duration}ms`,
    ["--duel-sway" as string]: `${sway}px`,
  };
  // Keep ESLint quiet about the intentional clock prop used for re-renders.
  void now;

  if (reaction.kind === "emote") {
    return (
      <div
        style={style}
        className="duel-floating-bubble absolute w-[112px] max-w-[40%]"
      >
        <div
          className={cx(
            "duel-pop-in flex flex-col items-center gap-1 rounded-2xl border bg-surface/95 px-3 py-2.5 text-center shadow-xl backdrop-blur",
            TONE_BUBBLE[tone],
          )}
        >
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-dim">
            {senderLabel}
          </span>
          <span
            className={cx(
              "text-[28px] leading-none",
              reaction.animated && "duel-sticker-animated",
            )}
            aria-hidden="true"
          >
            {emoji}
          </span>
          <span className="text-[10px] font-semibold leading-3 text-ink">
            {text}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      style={style}
      className={cx(
        "duel-floating-bubble absolute",
        isContext ? "w-[230px] max-w-[68%]" : "max-w-[210px]",
      )}
    >
      <div
        className={cx(
          "duel-pop-in rounded-2xl border bg-surface/95 px-3 py-2 text-left shadow-xl backdrop-blur",
          TONE_BUBBLE[tone],
          isContext && "rounded-bl-md",
        )}
      >
        <span className="mb-0.5 block text-[9px] font-semibold uppercase leading-3 tracking-[0.1em] text-dim">
          {senderLabel}
          {isContext ? " · roast" : reaction.animated ? " · animated" : ""}
        </span>
        <p
          className={cx(
            "break-words text-ink",
            isContext
              ? "text-[11px] leading-relaxed"
              : "text-xs font-semibold leading-4",
          )}
        >
          {text}
        </p>
      </div>
    </div>
  );
}

export function PostMatchCelebration({
  data,
  players,
  reactions,
  now,
  soundOn,
  onToggleSound,
  onSendReaction,
}: {
  data: DuelState;
  players: DuelPlayer[];
  reactions: DuelReactionEvent[];
  now: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onSendReaction: (reactionId: string) => Promise<boolean>;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<"quick" | "emote" | "context">("quick");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [squelched, setSquelched] = useState<Set<number>>(() => new Set());
  const seenRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(false);

  const contextLines = data.reactions?.context ?? [];
  const contextBySection = useMemo(() => {
    return CONTEXT_SECTIONS.map((section) => ({
      ...section,
      lines: contextLines.filter((line) => line.category === section.key),
    })).filter((section) => section.lines.length > 0);
  }, [contextLines]);

  const visibleReactions = useMemo(
    () => reactions.filter((reaction) => !squelched.has(reaction.sender_id)),
    [reactions, squelched],
  );
  const activeBubbles = visibleReactions.slice(-12);

  const stacked = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        text: string;
        emoji: string;
        kind: DuelReactionEvent["kind"];
        tone: ReactionTone;
        count: number;
        senders: string[];
      }
    >();
    for (const reaction of visibleReactions) {
      const visual = CATALOG[reaction.reaction_id];
      const existing = map.get(reaction.reaction_id);
      if (existing) {
        existing.count += 1;
        if (
          reaction.sender_name &&
          !existing.senders.includes(reaction.sender_name)
        ) {
          existing.senders.push(reaction.sender_name);
        }
      } else {
        map.set(reaction.reaction_id, {
          id: reaction.reaction_id,
          text: reaction.text,
          emoji: reaction.emoji || visual?.emoji || "",
          kind: reaction.kind,
          tone: visual?.tone ?? "lime",
          count: 1,
          senders: reaction.sender_name ? [reaction.sender_name] : [],
        });
      }
    }
    return Array.from(map.values());
  }, [visibleReactions]);

  const latestReaction = visibleReactions[visibleReactions.length - 1];
  const otherPlayers = players.filter(
    (player) =>
      player.id !== data.me.id &&
      (player.status === "joined" ||
        player.status === "forfeited" ||
        !player.status),
  );

  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;
    if (soundOn) {
      playDuelFx("podium");
    }
    // Play the podium flourish once when the result screen mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    for (const reaction of reactions) {
      if (seenRef.current.has(reaction.event_id)) continue;
      seenRef.current.add(reaction.event_id);
      if (squelched.has(reaction.sender_id)) continue;
      if (!reaction.animated || !soundOn) continue;
      const tone = fxToneFor(reaction);
      playDuelFx(tone, {
        haptic: reaction.sender_id !== data.me.id,
      });
    }
  }, [reactions, soundOn, squelched, data.me.id]);

  useEffect(() => {
    if (cooldownUntil <= now) return;
    // `now` updates from the room page every 250ms while this screen is open.
  }, [cooldownUntil, now]);

  const cooldownRemaining = Math.max(
    0,
    Math.ceil((cooldownUntil - now) / 1000),
  );
  const controlsDisabled = busyId !== null || cooldownRemaining > 0;

  async function send(reactionId: string) {
    if (busyId || cooldownRemaining > 0) return;
    setBusyId(reactionId);
    unlockDuelAudio();
    const ok = await onSendReaction(reactionId);
    if (ok) {
      setCooldownUntil(Date.now() + 2000);
    }
    setBusyId(null);
  }

  function toggleSquelch(playerId: number) {
    setSquelched((current) => {
      const next = new Set(current);
      if (next.has(playerId)) next.delete(playerId);
      else next.add(playerId);
      return next;
    });
    const player = players.find((item) => item.id === playerId);
    const currentlyMuted = squelched.has(playerId);
    toast.push(
      currentlyMuted
        ? `${player?.name ?? "Player"} unsquelched.`
        : `Reactions from ${player?.name ?? "player"} hidden for this match.`,
      "info",
    );
  }

  const tabs: Array<{
    key: "quick" | "emote" | "context";
    label: string;
    icon: typeof Sparkles;
  }> = [
    { key: "quick", label: "Quick chats", icon: MessageSquare },
    { key: "emote", label: "Emotes", icon: Smile },
    { key: "context", label: `Roasts (${contextLines.length})`, icon: Flame },
  ];

  return (
    <div className="space-y-4">
      <div className="relative">
        <Podium data={data} players={players} />
        <div
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
          aria-hidden="true"
        >
          {activeBubbles.map((reaction) => (
            <FloatingReaction
              key={reaction.event_id}
              reaction={reaction}
              now={now}
            />
          ))}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 px-4 py-3.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning-bg text-warning">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[13px] font-semibold leading-5 text-ink">
                Post-match reactions
              </h2>
              <p className="text-[10px] leading-[14px] text-dim">
                Preset only — no typing. Ephemeral; fades when you leave or
                rematch.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {cooldownRemaining > 0 ? (
              <Badge tone="muted">Next in {cooldownRemaining}s</Badge>
            ) : (
              <Badge tone="lime">Ready</Badge>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundOn}
              aria-label={
                soundOn
                  ? "Sound on — mute reaction sound and haptics"
                  : "Sound off — enable reaction sound and haptics"
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line bg-elevated px-2.5 text-[11px] font-medium text-muted transition hover:text-ink"
            >
              {soundOn ? (
                <Volume2 className="size-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="size-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {soundOn ? "Sound on" : "Sound off"}
              </span>
            </button>
          </div>
        </div>

        {otherPlayers.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-line/70 px-4 py-2.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-dim">
              <VolumeX className="size-3" aria-hidden="true" />
              Squelch reactions
            </span>
            {otherPlayers.map((player) => {
              const muted = squelched.has(player.id);
              return (
                <button
                  key={player.id}
                  type="button"
                  aria-pressed={muted}
                  onClick={() => toggleSquelch(player.id)}
                  className={cx(
                    "inline-flex h-7 max-w-[180px] items-center gap-1 rounded-full border px-2 text-[10px] font-medium transition",
                    muted
                      ? "border-warning-border bg-warning-bg text-warning"
                      : "border-line bg-elevated text-muted hover:text-ink",
                  )}
                >
                  <span className="truncate">{player.name}</span>
                  <span className="shrink-0">{muted ? "muted" : "mute"}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="border-b border-line/70 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-dim">
              Live reactions
            </p>
            <span className="text-[10px] text-dim">
              {visibleReactions.length} sent
            </span>
          </div>
          {stacked.length > 0 ? (
            <div className="mt-2 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
              {stacked.map((item) => (
                <span
                  key={item.id}
                  data-tooltip={
                    item.senders.length
                      ? `From ${item.senders.join(", ")}`
                      : undefined
                  } data-tooltip-variant="overflow"
                  className={cx(
                    "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-4",
                    TONE_CHIP[item.tone],
                  )}
                >
                  {item.emoji ? (
                    <span aria-hidden="true">{item.emoji}</span>
                  ) : null}
                  <span className="max-w-[180px] truncate">{item.text}</span>
                  <span className={cx("font-mono", TONE_STRONG[item.tone])}>
                    ×{item.count}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1.5 text-[11px] text-dim">
              No reactions yet — send the first one.
            </p>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Reaction types"
          className="flex flex-wrap gap-1.5 px-4 pt-3"
        >
          {tabs.map((item) => {
            const Icon = item.icon;
            const selected = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                id={`duel-reaction-tab-${item.key}`}
                aria-selected={selected}
                aria-controls={`duel-reaction-panel-${item.key}`}
                onClick={() => setTab(item.key)}
                className={cx(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition",
                  selected
                    ? "border-lime/45 bg-lime/[0.08] text-ink"
                    : "border-line bg-elevated text-muted hover:text-ink",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div
          id={`duel-reaction-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`duel-reaction-tab-${tab}`}
          tabIndex={0}
          className="max-h-[330px] overflow-y-auto px-4 pb-4 pt-3"
        >
          {tab === "quick" ? (
            <div className="space-y-3">
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-dim">
                  Normal
                </p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                  {QUICK_REACTIONS.filter((item) => !item.animated).map(
                    (item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={controlsDisabled}
                        aria-label={`Send ${item.text}`}
                        onClick={() => void send(item.id)}
                        className={cx(
                          "min-h-9 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold leading-4 transition disabled:cursor-not-allowed disabled:opacity-50",
                          TONE_CHIP[item.tone],
                          busyId === item.id && "opacity-60",
                        )}
                      >
                        {item.text}
                      </button>
                    ),
                  )}
                </div>
              </div>
              <div>
                <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-dim">
                  <Sparkles className="size-3 text-lime" aria-hidden="true" />
                  Animated · floating bubble + sound
                </p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                  {QUICK_REACTIONS.filter((item) => item.animated).map(
                    (item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={controlsDisabled}
                        aria-label={`Send ${item.text} (animated)`}
                        onClick={() => void send(item.id)}
                        className={cx(
                          "min-h-9 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold leading-4 transition disabled:cursor-not-allowed disabled:opacity-50",
                          TONE_CHIP[item.tone],
                          busyId === item.id && "opacity-60",
                        )}
                      >
                        {item.text}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {tab === "emote" ? (
            <div className="space-y-3">
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-dim">
                  Normal stickers
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {EMOTE_REACTIONS.filter((item) => !item.animated).map(
                    (item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={controlsDisabled}
                        aria-label={`Send sticker: ${item.text}`}
                        onClick={() => void send(item.id)}
                        className={cx(
                          "flex min-h-[78px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 transition disabled:cursor-not-allowed disabled:opacity-50",
                          TONE_CHIP[item.tone],
                        )}
                      >
                        <span className="text-[26px] leading-none" aria-hidden="true">
                          {item.emoji}
                        </span>
                        <span className="text-center text-[10px] font-semibold leading-3">
                          {item.text}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              </div>
              <div>
                <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-dim">
                  <Sparkles className="size-3 text-lime" aria-hidden="true" />
                  Animated · sound + haptic
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {EMOTE_REACTIONS.filter((item) => item.animated).map(
                    (item, index) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={controlsDisabled}
                        aria-label={`Send animated sticker: ${item.text}`}
                        onClick={() => void send(item.id)}
                        className={cx(
                          "flex min-h-[78px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 transition disabled:cursor-not-allowed disabled:opacity-50",
                          TONE_CHIP[item.tone],
                        )}
                      >
                        <span
                          className="duel-sticker-animated text-[26px] leading-none"
                          style={{ animationDelay: `${(index % 5) * 180}ms` }}
                          aria-hidden="true"
                        >
                          {item.emoji}
                        </span>
                        <span className="text-center text-[10px] font-semibold leading-3">
                          {item.text}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {tab === "context" ? (
            contextBySection.length > 0 ? (
              <div className="space-y-3">
                {contextBySection.map((section) => (
                  <div key={section.key}>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-dim">
                      {section.label}
                    </p>
                    <div className="grid gap-1.5">
                      {section.lines.map((line) => (
                        <button
                          key={line.id}
                          type="button"
                          disabled={controlsDisabled}
                          onClick={() => void send(line.id)}
                          className={cx(
                            "w-full rounded-xl border border-line bg-elevated/50 px-3 py-2 text-left text-[11px] leading-relaxed text-ink transition hover:border-lime/40 hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-50",
                            busyId === line.id && "opacity-60",
                          )}
                        >
                          {line.text}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-dim">
                No roasts available for this match.
              </p>
            )
          ) : null}
        </div>

        <div className="border-t border-line/70 px-4 py-2.5">
          <p className="text-[10px] leading-[14px] text-dim">
            2-second cooldown · max 25 reactions per player each match ·
            context lines use only match facts and players who kept their first
            name enabled.
          </p>
        </div>

        <p className="sr-only" aria-live="polite">
          {latestReaction
            ? `${latestReaction.sender_name}: ${latestReaction.text}`
            : ""}
        </p>
      </Card>
    </div>
  );
}
