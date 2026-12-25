import { useEffect, useRef, useState } from "react";

import { JAGO_ASSETS } from "./jagoAssets";
import { JagoFullBody, type JagoBodyAnimation } from "./JagoFullBody";
import { useAuth } from "../context/Auth";
import type { FeatureTour } from "../lib/features";
import { getReduceMotion } from "../lib/a11y";
import { useJagoHidden, useJagoThoughts } from "../lib/jago";
import { pickJagoThought, type JagoThoughtContext } from "../lib/jagoThoughts";
import { useLowData } from "../lib/lowData";
import { holidayThemeEnabled } from "../lib/holiday";
import { isEmbedded, useTheme } from "../lib/theme";
import { cx } from "./ui";

interface DiscoveryState {
  seen_at: string | null;
  dismissed_at: string | null;
  completed_at: string | null;
}

const REACTIONS: JagoBodyAnimation[] = [
  "wave",
  "jump",
  "walk",
  "cheer",
  "trumpet",
  "eat",
];

const IDLE_ACTIONS: JagoBodyAnimation[] = [
  "thinking",
  "look",
  "trumpet",
  "wave",
  "cheer",
];

const ANIMATION_DURATION: Record<JagoBodyAnimation, number> = {
  idle: 0,
  wave: 2800,
  jump: 1400,
  walk: 1600,
  cheer: 2400,
  eat: 4200,
  trumpet: 2400,
  look: 2200,
  thinking: 3000,
};

const THOUGHT_DOTS = [
  JAGO_ASSETS.thoughtDot1,
  JAGO_ASSETS.thoughtDot2,
  JAGO_ASSETS.thoughtDot3,
];

type Presence = "here" | "leaving" | "away" | "returning";

/** Soft amber halo behind Jago's holiday companion frame (Figma 2269:290). */
export function JagoHolidayHalo({ light }: { light: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-jago-halo=""
      className="pointer-events-none absolute left-1/2 top-1/2 size-[140px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5C451] blur-[36px] lg:size-40"
      style={{ opacity: light ? 0.15 : 0.1 }}
    />
  );
}

function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  return (
    !getReduceMotion() &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function JagoCompanion({
  features,
  states,
  context,
  onStart,
  suppressed = false,
}: {
  features: FeatureTour[];
  states: Record<string, DiscoveryState>;
  context?: JagoThoughtContext;
  onStart: (feature: FeatureTour) => void;
  suppressed?: boolean;
}) {
  const { hidden } = useJagoHidden();
  const { enabled: thoughtsEnabled } = useJagoThoughts();
  const { enabled: lowData } = useLowData();
  const { user } = useAuth();
  const { resolved: resolvedTheme } = useTheme();
  const holiday = !isEmbedded() && holidayThemeEnabled();
  const light = resolvedTheme === "light";
  const cosmetic =
    user?.gamification_enabled && (user.platform_features.rewards ?? false)
      ? (user.jago_cosmetic ?? "none")
      : "none";
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState<FeatureTour | null>(null);
  const [animation, setAnimation] = useState<JagoBodyAnimation>("idle");
  const [sugarcane, setSugarcane] = useState(false);
  const [thought, setThought] = useState<string | null>(null);
  const [presence, setPresence] = useState<Presence>("here");
  const timer = useRef<number | undefined>(undefined);
  const tripTimer = useRef<number | undefined>(undefined);
  const presenceTimer = useRef<number | undefined>(undefined);
  const idleTimer = useRef<number | undefined>(undefined);
  const thoughtTimer = useRef<number | undefined>(undefined);
  const thoughtHideTimer = useRef<number | undefined>(undefined);
  const lastThought = useRef<string | undefined>(undefined);
  const suppressedRef = useRef(suppressed);
  const presenceRef = useRef<Presence>(presence);
  presenceRef.current = presence;

  function clearTimers() {
    for (const ref of [
      timer,
      tripTimer,
      presenceTimer,
      idleTimer,
      thoughtTimer,
      thoughtHideTimer,
    ]) {
      if (ref.current !== undefined) window.clearTimeout(ref.current);
    }
  }

  function settle() {
    setAnimation("idle");
    setSugarcane(false);
  }

  function closeTip() {
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    setOpen(false);
    settle();
  }

  useEffect(() => {
    return clearTimers;
  }, []);

  // Focus modes (duel, ISA paper, flashcard review) take Jago off the screen
  // using his normal walk-off transition. He stays away until the route is done.
  useEffect(() => {
    const wasSuppressed = suppressedRef.current;
    suppressedRef.current = suppressed;
    if (suppressed) {
      clearTimers();
      setOpen(false);
      setTip(null);
      setThought(null);
      setSugarcane(false);
      if (presenceRef.current === "away") return;
      setPresence("leaving");
      setAnimation("walk");
      const leave = window.setTimeout(() => {
        if (suppressedRef.current) setPresence("away");
      }, 1250);
      presenceTimer.current = leave;
      return () => window.clearTimeout(leave);
    }
    if (!wasSuppressed) return;

    clearTimers();
    setSugarcane(false);
    setPresence("returning");
    setAnimation("walk");
    const enter = window.setTimeout(() => {
      setPresence("here");
      setAnimation("walk");
      const settleTimer = window.setTimeout(() => setAnimation("idle"), 1400);
      idleTimer.current = settleTimer;
    }, 80);
    presenceTimer.current = enter;
    return () => window.clearTimeout(enter);
  }, [suppressed]);

  useEffect(() => {
    if (hidden || suppressed || open || presence !== "here" || !motionAllowed()) return;
    const delay = 16000 + Math.floor(Math.random() * 20000);
    const id = window.setTimeout(() => {
      setPresence("leaving");
      setAnimation("walk");
      setSugarcane(false);
      setThought(null);
      presenceTimer.current = window.setTimeout(() => {
        setPresence("away");
        tripTimer.current = window.setTimeout(
          () => {
            setSugarcane(true);
            setPresence("returning");
            setAnimation("walk");
            presenceTimer.current = window.setTimeout(() => {
              setPresence("here");
              setAnimation("walk");
              window.setTimeout(() => {
                setAnimation("eat");
                window.setTimeout(() => {
                  setAnimation("idle");
                  setSugarcane(false);
                }, ANIMATION_DURATION.eat);
              }, 1400);
            }, 80);
          },
          7000 + Math.floor(Math.random() * 9000),
        );
      }, 1250);
    }, delay);
    idleTimer.current = id;
    return () => window.clearTimeout(id);
  }, [hidden, suppressed, open, presence]);

  useEffect(() => {
    if (
      hidden ||
      suppressed ||
      open ||
      presence !== "here" ||
      animation !== "idle" ||
      !motionAllowed()
    ) {
      return;
    }
    const id = window.setTimeout(() => {
      const next =
        IDLE_ACTIONS[Math.floor(Math.random() * IDLE_ACTIONS.length)];
      setAnimation(next);
      setSugarcane(next === "eat");
      window.setTimeout(() => {
        setAnimation("idle");
        setSugarcane(false);
      }, ANIMATION_DURATION[next] ?? 2100);
    }, 6000 + Math.floor(Math.random() * 9000));
    idleTimer.current = id;
    return () => window.clearTimeout(id);
  }, [hidden, suppressed, open, presence, animation]);

  useEffect(() => {
    if (
      hidden ||
      suppressed ||
      !thoughtsEnabled ||
      open ||
      presence !== "here" ||
      animation !== "idle" ||
      thought
    ) {
      return;
    }
    const id = window.setTimeout(() => {
      const next = pickJagoThought(context, lastThought.current);
      lastThought.current = next;
      setThought(next);
      thoughtHideTimer.current = window.setTimeout(() => setThought(null), 6500);
    }, 14000 + Math.floor(Math.random() * 22000));
    thoughtTimer.current = id;
    return () => window.clearTimeout(id);
  }, [
    hidden,
    suppressed,
    thoughtsEnabled,
    open,
    presence,
    animation,
    thought,
    context,
  ]);

  if (hidden) return null;

  const unseen = features.filter((feature) => {
    const state = states[feature.key];
    return !state?.seen_at && !state?.dismissed_at && !state?.completed_at;
  });
  const pool = unseen.length ? unseen : features;

  function poke() {
    if (suppressed) return;
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    const next = motionAllowed()
      ? REACTIONS[Math.floor(Math.random() * REACTIONS.length)]
      : "idle";
    setAnimation(next);
    setSugarcane(next === "eat");
    setThought(null);
    setTip(pool[Math.floor(Math.random() * pool.length)] ?? null);
    setOpen(true);
    if (next !== "idle") {
      timer.current = window.setTimeout(() => {
        settle();
      }, ANIMATION_DURATION[next] ?? 2200);
    }
  }

  const offstage =
    presence === "leaving" || presence === "away" || presence === "returning";
  return (
    <div
      data-jago-companion=""
      data-jago-state={presence}
      data-jago-suppressed={suppressed ? "true" : "false"}
      data-jago-holiday={holiday ? "true" : "false"}
      className={`fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] right-3 z-40 transition-[translate,opacity] duration-[1400ms] ease-in-out will-change-transform lg:bottom-6 lg:right-6 ${
        offstage
          ? "pointer-events-none translate-x-[150%] opacity-0"
          : "translate-x-0 opacity-100"
      }`}
      aria-hidden={offstage}
    >
      {thought && !open && animation !== "thinking" ? (
        <div
          aria-hidden="true"
          className="jago-thought relative mb-2 ml-auto w-[min(19rem,calc(100vw-1.5rem))] rounded-[14px] border border-line bg-elevated/95 px-3.5 py-2.5 text-xs leading-[1.5] text-ink shadow-[0_3px_8px_0_rgba(0,0,0,0.3),0_14px_36px_0_rgba(0,0,0,0.5)] backdrop-blur"
        >
          <span className="mb-1 inline-flex h-5 items-center rounded-full border border-lime/25 bg-lime/[0.08] px-2 text-[10px] font-medium leading-3 text-lime">
            JAGO
          </span>
          <p>{thought}</p>
          <span
            aria-hidden="true"
            className="absolute -bottom-1 right-6 size-2 rotate-45 border-b border-r border-line bg-elevated"
          />
        </div>
      ) : null}

      {animation === "thinking" && !open ? (
        <div
          aria-hidden="true"
          className="jago2-thought-pop pointer-events-none mb-1 flex w-full justify-end"
        >
          <div className="jago2-thought-cloud relative h-[72px] w-[142px]">
            <span className="jago2-cloud-puff jago2-cloud-puff-small" />
            <span className="jago2-cloud-puff" />
            <div className="jago2-cloud-bubble">
              {THOUGHT_DOTS.map((src, index) => (
                <img
                  key={src}
                  src={src}
                  alt=""
                  draggable={false}
                  className={`jago2-cloud-dot jago2-cloud-dot-${index + 1} block size-[11px] max-w-none`}
                />
              ))}
            </div>
            <img
              src={JAGO_ASSETS.ideaSparkle}
              alt=""
              draggable={false}
              className="jago2-idea-sparkle absolute right-0 top-0 size-[18px] max-w-none"
            />
          </div>
        </div>
      ) : null}

      {open && tip ? (
        <div
          role="dialog"
          aria-label="Jago feature tip"
          className="jago-tip-card mb-2 w-[min(19rem,calc(100vw-1.5rem))] rounded-[14px] border border-line bg-elevated/95 p-3.5 text-ink shadow-[0_3px_8px_0_rgba(0,0,0,0.3),0_14px_36px_0_rgba(0,0,0,0.5)] backdrop-blur"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 items-center rounded-full border border-lime/25 bg-lime/[0.08] px-2 text-[10px] font-medium leading-3 text-lime">
              JAGO
            </span>
            <span className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
              Quick tip
            </span>
            <span className="min-w-0 flex-1" />
            <button
              type="button"
              onClick={closeTip}
              aria-label="Close Jago tip"
              className="rounded p-0.5 text-dim transition hover:text-ink"
            >
              <img
                src={JAGO_ASSETS.tipClose}
                alt=""
                className="block size-3 max-w-none"
              />
            </button>
          </div>
          <p className="mt-2.5 break-words text-[12px] leading-[1.5] text-ink sm:text-[13px]">
            <span className="font-semibold">{tip.title}.</span>{" "}
            <span className="text-muted">{tip.short}</span>
          </p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                closeTip();
                onStart(tip);
              }}
              className="jago-tip-cta inline-flex h-8 items-center gap-[5px] rounded-lg bg-lime px-3 text-[13px] font-semibold leading-4 text-on-primary transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
            >
              Show me
              <img
                src={JAGO_ASSETS.tipArrow}
                alt=""
                className="block size-[11px] max-w-none"
              />
            </button>
            <button
              type="button"
              onClick={closeTip}
              className="text-[13px] font-medium leading-4 text-muted transition hover:text-ink"
            >
              Not now
            </button>
          </div>
        </div>
      ) : null}

      <div className="relative ml-auto w-fit">
        {holiday ? <JagoHolidayHalo light={light} /> : null}
        <button
          type="button"
          onClick={poke}
          aria-label="Jago: tap for a feature tip"
          tabIndex={offstage ? -1 : 0}
          className={cx(
            "relative flex items-end justify-center rounded-2xl bg-transparent transition hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-lime-ink)]",
            holiday
              ? "h-[112px] w-[97px] lg:h-[125px] lg:w-[108px]"
              : "h-[96px] w-[80px]",
          )}
        >
          <JagoFullBody
            className={
              holiday
                ? "h-[112px] w-[97px] lg:h-[125px] lg:w-[108px]"
                : "h-[84px] w-auto"
            }
            animated={!lowData}
            animation={animation}
            sugarcane={sugarcane}
            cosmetic={cosmetic}
            holiday={holiday}
          />
        </button>
      </div>
    </div>
  );
}
