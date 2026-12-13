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
import { useNavigate } from "react-router-dom";

import { Jago } from "../components/Jago";
import { Button, Modal } from "../components/ui";
import { JagoCompanion } from "../components/JagoCompanion";
import { api } from "../lib/api";
import { FEATURES, featureByKey, type FeatureTour } from "../lib/features";
import { useJagoFocusMode } from "../lib/focusMode";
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
  ai_configured: boolean;
}

const EMPTY_CONTEXT: DiscoveryContext = {
  flashcard_due: 0,
  at_risk_subjects: 0,
  shared_items: 0,
  indexed_pdfs: 0,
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
  const jagoFocusMode = useJagoFocusMode();
  const { active: platformTourActive } = usePlatformTour();
  const [states, setStates] = useState<Record<string, DiscoveryState>>({});
  const [context, setContext] = useState<DiscoveryContext>(EMPTY_CONTEXT);
  const [ready, setReady] = useState(false);
  const [surface, setSurface] = useState<Surface | null>(null);
  const [pending, setPending] = useState<FeatureTour | null>(null);
  const shownRef = useRef(false);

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

