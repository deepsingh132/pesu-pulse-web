import { ArrowRight, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { JagoFullBody, type JagoBodyAnimation } from "./JagoFullBody";
import { Button } from "./ui";
import { useAuth } from "../context/Auth";
import type { FeatureTour } from "../lib/features";
import { getReduceMotion } from "../lib/a11y";
import { useJagoHidden, useJagoThoughts } from "../lib/jago";
import { pickJagoThought, type JagoThoughtContext } from "../lib/jagoThoughts";
import { useLowData } from "../lib/lowData";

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

const IDLE_ACTIONS: JagoBodyAnimation[] = ["look", "trumpet", "wave", "cheer"];

type Presence = "here" | "leaving" | "away" | "returning";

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
  const { hidden, setHidden } = useJagoHidden();
  const { enabled: thoughtsEnabled } = useJagoThoughts();
  const { enabled: lowData } = useLowData();
  const { user } = useAuth();
  const cosmetic =
    user?.gamification_enabled && (user.platform_features.rewards ?? false)
      ? (user.jago_cosmetic ?? "none")
      : "none";
  const location = useLocation();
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
      const settle = window.setTimeout(() => setAnimation("idle"), 1400);
      idleTimer.current = settle;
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
                }, 4200);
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
      }, 2100);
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
  }, [hidden, suppressed, thoughtsEnabled, open, presence, thought, context]);

  if (hidden) return null;

  const unseen = features.filter((feature) => {
    const state = states[feature.key];
    return !state?.seen_at && !state?.dismissed_at && !state?.completed_at;
  });
  const pool = unseen.length ? unseen : features;
  const embedded = new URLSearchParams(location.search).has("embed");
  const exploreHref = embedded ? "/explore?embed=1" : "/explore";

  function poke() {
    if (suppressed) return;
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    const next = REACTIONS[Math.floor(Math.random() * REACTIONS.length)];
    setAnimation(next);
    setSugarcane(next === "eat");
    setThought(null);
    setTip(pool[Math.floor(Math.random() * pool.length)] ?? null);
    setOpen(true);
    timer.current = window.setTimeout(() => {
      setAnimation("idle");
      setSugarcane(false);
    }, next === "eat" ? 4200 : 2200);
  }

