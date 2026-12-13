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

