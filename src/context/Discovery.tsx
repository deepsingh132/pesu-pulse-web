import { Sparkles, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { Jago } from "../components/Jago";
import { Button, Modal } from "../components/ui";
import { JagoCompanion } from "../components/JagoCompanion";
import { api } from "../lib/api";
import {
  featureKeyForPath,
  takeFeatureUsageReport,
} from "../lib/featureUsage";
import { FEATURES, featureByKey, type FeatureTour } from "../lib/features";
import { useJagoFocusMode } from "../lib/focusMode";
import { useJagoHidden } from "../lib/jago";
import { useAuth } from "./Auth";
import { usePlatformTour } from "./PlatformTour";

interface DiscoveryState {
  feature_key: string;
  seen_at: string | null;
  dismissed_at: string | null;
  completed_at: string | null;
}

interface Surface {
  feature: FeatureTour;
  method: "nudge" | "modal";
  reason?: string;
}

export interface DiscoveryContext {
  flashcard_due: number;
  at_risk_subjects: number;
  shared_items: number;
  indexed_pdfs: number;
  has_byok: boolean;
  ai_configured: boolean;
}

const EMPTY_CONTEXT: DiscoveryContext = {
  flashcard_due: 0,
  at_risk_subjects: 0,
  shared_items: 0,
  indexed_pdfs: 0,
  has_byok: false,
  ai_configured: false,
};

interface DiscoveryValue {
  features: FeatureTour[];
  states: Record<string, DiscoveryState>;
  startTour: (feature: FeatureTour) => void;
  markDismissed: (feature: FeatureTour) => void;
  markCompleted: (feature: FeatureTour) => void;
}

const DiscoveryContext = createContext<DiscoveryValue | null>(null);
const PENDING_KEY = "pesu-pulse-pending-tour";
const DAY_MS = 24 * 60 * 60 * 1000;

function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function seeded(seed: number): () => number {
  let value = seed;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function readTime(key: string): number {
  try {
    return Number(window.localStorage.getItem(key) || 0);
  } catch {
    return 0;
  }
}

function writeTime(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* private mode */
  }
}

export function DiscoveryProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const jagoFocusMode = useJagoFocusMode();
  const { hidden: jagoHidden } = useJagoHidden();
  const { active: platformTourActive } = usePlatformTour();
  const [states, setStates] = useState<Record<string, DiscoveryState>>({});
  const [context, setContext] = useState<DiscoveryContext>(EMPTY_CONTEXT);
  const [ready, setReady] = useState(false);
  const [surface, setSurface] = useState<Surface | null>(null);
  const [pending, setPending] = useState<FeatureTour | null>(null);
  const shownRef = useRef(false);

  // Basic last-used timestamps for the home discovery rotation.
  useEffect(() => {
    const userId = user?.id;
    if (!userId) return;
    const featureKey = featureKeyForPath(location.pathname);
    if (!featureKey || !takeFeatureUsageReport(userId, featureKey)) return;
    void api
      .post("/discovery/home/used", { feature_key: featureKey })
      .catch(() => undefined);
  }, [location.pathname, user?.id]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setReady(false);
    shownRef.current = false;
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem(PENDING_KEY);
    } catch {
      stored = null;
    }
    if (stored) {
      const feature = featureByKey(stored);
      if (feature) setPending(feature);
    }
    void Promise.all([
      api.get<{ items: DiscoveryState[] }>("/discovery"),
      api.get<DiscoveryContext>("/discovery/context").catch(() => EMPTY_CONTEXT),
    ])
      .then(([payload, counts]) => {
        if (cancelled) return;
        const map: Record<string, DiscoveryState> = {};
        for (const item of payload.items) map[item.feature_key] = item;
        setStates(map);
        setContext(counts);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const mark = useCallback(
    (key: string, action: "seen" | "dismissed" | "completed") => {
      setStates((previous) => {
        const current = previous[key] ?? {
          feature_key: key,
          seen_at: null,
          dismissed_at: null,
          completed_at: null,
        };
        const stamp = new Date().toISOString();
        return {
          ...previous,
          [key]: {
            ...current,
            ...(action === "seen" ? { seen_at: current.seen_at ?? stamp } : {}),
            ...(action === "dismissed"
              ? { dismissed_at: current.dismissed_at ?? stamp }
              : {}),
            ...(action === "completed"
              ? { completed_at: current.completed_at ?? stamp }
              : {}),
          },
        };
      });
      void api
        .post(`/discovery/${encodeURIComponent(key)}`, { action })
        .catch(() => undefined);
    },
    [],
  );

  const startTour = useCallback(
    (feature: FeatureTour) => {
      mark(feature.key, "seen");
      setSurface(null);
      setPending(feature);
      try {
        sessionStorage.setItem(PENDING_KEY, feature.key);
      } catch {
        /* private mode */
      }
      navigate(feature.href);
    },
    [mark, navigate],
  );

  const markDismissed = useCallback(
    (feature: FeatureTour) => {
      mark(feature.key, "dismissed");
      setSurface((current) =>
        current?.feature.key === feature.key ? null : current,
      );
      setPending((current) => (current?.key === feature.key ? null : current));
      try {
        sessionStorage.removeItem(PENDING_KEY);
      } catch {
        /* private mode */
      }
    },
    [mark],
  );

  const markCompleted = useCallback(
    (feature: FeatureTour) => {
      mark(feature.key, "completed");
      setPending((current) => (current?.key === feature.key ? null : current));
      try {
        sessionStorage.removeItem(PENDING_KEY);
      } catch {
        /* private mode */
      }
    },
    [mark],
  );

  // Hiding Jago (which is the default on phones) also clears any proactive
  // Jago tip already on screen. Explicit feature tours still work.
  useEffect(() => {
    if (jagoHidden) setSurface(null);
  }, [jagoHidden]);

  useEffect(() => {
    if (
      !user ||
      !ready ||
      shownRef.current ||
      pending ||
      surface ||
      jagoHidden ||
      jagoFocusMode ||
      platformTourActive
    ) {
      return;
    }
    const eligible = FEATURES.filter((feature) => {
      const state = states[feature.key];
      return !state?.seen_at && !state?.dismissed_at && !state?.completed_at;
    });
    if (!eligible.length) return;

    const now = Date.now();
    const nudgeKey = `pesu-pulse-discovery:${user.id}:nudge`;
    const modalKey = `pesu-pulse-discovery:${user.id}:modal`;
    const lastNudge = readTime(nudgeKey);
    const lastModal = readTime(modalKey);
    const canNudge = now - lastNudge > 12 * 60 * 60 * 1000;
    const canModal = now - lastModal > 3 * DAY_MS;
    if (!canNudge && !canModal) return;

    const day = new Date().toISOString().slice(0, 10);
    const random = seeded(hash(`${user.id}:${day}:discovery`));
    const method: "nudge" | "modal" =
      canModal && (!canNudge || random() < 0.3) ? "modal" : "nudge";
    const contextual: Array<{ key: string; reason: string }> = [];
    if (context.flashcard_due > 0) {
      contextual.push({
        key: "flashcards",
        reason: `You have ${context.flashcard_due} card${
          context.flashcard_due === 1 ? "" : "s"
        } due today. A short review would clear them.`,
      });
    }
    if (context.at_risk_subjects > 0) {
      contextual.push({
        key: "attendance_what_if",
        reason: `${context.at_risk_subjects} subject${
          context.at_risk_subjects === 1 ? " is" : "s are"
        } below your target. Test a bunk before you take it.`,
      });
    }
    if (context.shared_items > 0) {
      contextual.push({
        key: "shared_inbox",
        reason: `You have ${context.shared_items} shared item${
          context.shared_items === 1 ? "" : "s"
        } waiting in your inbox.`,
      });
    }
    if (context.indexed_pdfs > 0) {
      contextual.push({
        key: "pdf_search",
        reason: `You have ${context.indexed_pdfs} indexed PDF${
          context.indexed_pdfs === 1 ? "" : "s"
        }. Search inside them instead of opening each file.`,
      });
    }
    if (context.ai_configured && !context.has_byok) {
      contextual.push({
        key: "byok",
        reason: "You can add your own AI key and skip the shared daily quota.",
      });
    }
    const contextualKey = new Set(eligible.map((feature) => feature.key));
    const dataTip = contextual.find((tip) => contextualKey.has(tip.key));
    const feature = dataTip
      ? eligible.find((item) => item.key === dataTip.key)!
      : eligible[Math.floor(random() * eligible.length)];
    const delay = 9000 + Math.floor(random() * 19000);

    const timer = window.setTimeout(() => {
      shownRef.current = true;
      setSurface({ feature, method, reason: dataTip?.reason });
      mark(feature.key, "seen");
      if (method === "modal") writeTime(modalKey, Date.now());
      else writeTime(nudgeKey, Date.now());
    }, delay);
    return () => window.clearTimeout(timer);
  }, [
    user,
    ready,
    states,
    context,
    pending,
    surface,
    mark,
    jagoFocusMode,
    jagoHidden,
    platformTourActive,
  ]);

  const value = useMemo<DiscoveryValue>(
    () => ({
      features: FEATURES,
      states,
      startTour,
      markDismissed,
      markCompleted,
    }),
    [states, startTour, markDismissed, markCompleted],
  );

  const quiet =
    jagoFocusMode || platformTourActive;

  return (
    <DiscoveryContext.Provider value={value}>
      {children}
      {!quiet && surface?.method === "nudge" ? (
        <Nudge
          feature={surface.feature}
          reason={surface.reason}
          onShow={() => startTour(surface.feature)}
          onDismiss={() => markDismissed(surface.feature)}
        />
      ) : null}
      {!quiet && surface?.method === "modal" ? (
        <Modal
          open
          onClose={() => markDismissed(surface.feature)}
          title="A quick tip from Jago"
          subtitle="One feature, thirty seconds"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Jago className="size-[80px] shrink-0" mood="wave" animated />
              <p className="text-xs leading-relaxed text-muted">
                {surface.feature.mascot}
              </p>
            </div>
            <div>
              <h3 className="text-base font-semibold text-ink">
                {surface.feature.title}
              </h3>
              {surface.reason ? (
                <p className="mt-1 rounded-lg border border-sky/25 bg-sky/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-sky">
                  {surface.reason}
                </p>
              ) : null}
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {surface.feature.body}
              </p>
            </div>
            <ul className="space-y-1.5">
              {surface.feature.tips.map((tip) => (
                <li key={tip} className="flex gap-2 text-[11px] leading-relaxed text-muted">
                  <Sparkles className="mt-0.5 size-3 shrink-0 text-lime" />
                  {tip}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => markDismissed(surface.feature)}
              >
                Not now
              </Button>
              <Button onClick={() => startTour(surface.feature)}>
                Take me there
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
      {!quiet && pending ? (
        <TourCard
          feature={pending}
          onDone={() => markCompleted(pending)}
          onDismiss={() => markDismissed(pending)}
        />
      ) : null}
      {((!surface && !pending) || jagoFocusMode) && !platformTourActive ? (
        <JagoCompanion
          features={FEATURES}
          states={states}
          context={context}
          onStart={startTour}
          suppressed={jagoFocusMode || platformTourActive}
        />
      ) : null}
    </DiscoveryContext.Provider>
  );
}

export function useDiscovery(): DiscoveryValue {
  const value = useContext(DiscoveryContext);
  if (!value) throw new Error("useDiscovery must be used inside DiscoveryProvider");
  return value;
}

function Nudge({
  feature,
  reason,
  onShow,
  onDismiss,
}: {
  feature: FeatureTour;
  reason?: string;
  onShow: () => void;
  onDismiss: () => void;
}) {
  const Icon = feature.icon;
  return (
    <div
      role="status"
      className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-3 right-3 z-50 mx-auto max-w-md rounded-2xl border border-lime/30 bg-surface/95 p-3 shadow-2xl backdrop-blur lg:left-6 lg:right-auto lg:bottom-6 lg:mx-0 lg:w-[24rem]"
    >
      <div className="flex items-start gap-3">
        <Jago className="size-[56px] shrink-0" animated />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-lime">
            <Sparkles className="size-3" /> Jago found something
          </p>
          <p className="mt-0.5 text-xs font-semibold text-ink">{feature.title}</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            {reason ?? feature.short}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={onShow}>
              <Icon className="size-3.5" /> {feature.cta}
            </Button>
            <button
              type="button"
              onClick={onDismiss}
              className="text-[11px] text-dim hover:text-ink"
            >
              Not now
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss feature tip"
          className="rounded p-1 text-dim hover:text-ink"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function TourCard({
  feature,
  onDone,
  onDismiss,
}: {
  feature: FeatureTour;
  onDone: () => void;
  onDismiss: () => void;
}) {
  const Icon = feature.icon;
  return (
    <div className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-3 right-3 z-50 mx-auto max-w-lg rounded-2xl border border-line bg-surface/98 p-4 shadow-2xl backdrop-blur lg:bottom-6">
      <div className="flex items-start gap-3">
        <Jago className="size-[64px] shrink-0" mood="wave" animated />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-sky">
            <Icon className="size-3" /> Jago's tour
          </p>
          <h3 className="mt-0.5 text-sm font-semibold text-ink">{feature.title}</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">{feature.body}</p>
          <ul className="mt-2 space-y-1">
            {feature.tips.map((tip) => (
              <li key={tip} className="flex gap-1.5 text-[10px] leading-relaxed text-dim">
                <span className="mt-1 size-1 shrink-0 rounded-full bg-lime" />
                {tip}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={onDone}>
              Got it
            </Button>
            <button
              type="button"
              onClick={onDismiss}
              className="text-[11px] text-dim hover:text-ink"
            >
              Skip this feature
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
