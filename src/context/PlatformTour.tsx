import {
  X,
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";

import { Jago } from "../components/Jago";
import { Badge, Button } from "../components/ui";
import { api } from "../lib/api";
import { buildOnboardingSteps } from "../lib/onboarding";
import { clearPrefetchedApi, prefetchApi } from "../lib/useApi";
import { useAuth } from "./Auth";

interface PlatformTourValue {
  active: boolean;
  stepIndex: number;
  totalSteps: number;
  start: () => void;
  stop: () => void;
}

const PlatformTourContext = createContext<PlatformTourValue | null>(null);
const LOCAL_COMPLETE_PREFIX = "pesu-pulse:onboarding-complete:";

function localKey(userId: number | undefined): string {
  return userId ? `${LOCAL_COMPLETE_PREFIX}${userId}` : "";
}

function readLocal(key: string): boolean {
  if (!key) return false;
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeLocal(key: string) {
  if (!key) return;
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    /* private mode */
  }
}

function isVisible(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return false;
  const style = window.getComputedStyle(element);
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    Number(style.opacity || "1") > 0
  );
}

function findTarget(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    for (const element of Array.from(
      document.querySelectorAll<HTMLElement>(selector),
    )) {
      if (isVisible(element)) return element;
    }
  }
  return null;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const DEFAULT_SELECTORS = ["main header", "main h1", "main .panel"];

export function PlatformTourProvider({ children }: { children: ReactNode }) {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const steps = useMemo(() => buildOnboardingSteps(user), [user]);
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window === "undefined" ? 1280 : window.innerWidth,
    height: typeof window === "undefined" ? 800 : window.innerHeight,
  }));
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const autoStartedRef = useRef<number | null>(null);
  const step = active ? steps[index] ?? null : null;

  const finish = useCallback(async () => {
    setActive(false);
    setRect(null);
    clearPrefetchedApi();
    if (!user) return;
    writeLocal(localKey(user.id));
    if (user.onboarding_completed) return;
    try {
      await api.patch("/settings", { onboarding_completed: true });
      await refresh();
    } catch {
      // The local marker still prevents another automatic start this browser.
    }
  }, [refresh, user]);

  useEffect(() => {
    if (!user || user.access_status !== "active") return;
    if (autoStartedRef.current === user.id) return;
    if (readLocal(localKey(user.id))) {
      autoStartedRef.current = user.id;
      return;
    }
    // Start after the first successful PESU link so the spotlight visits real
    // attendance, timetable and result data instead of a row of skeletons.
    // Unlinked students can still replay the tour from the sidebar or Settings.
    if (user.onboarding_completed === false && user.linked) {
      autoStartedRef.current = user.id;
      setIndex(0);
      setActive(true);
    }
  }, [user?.id, user?.access_status, user?.onboarding_completed, user?.linked]);

  useEffect(() => {
    if (!active || index < steps.length) return;
    setIndex(Math.max(0, steps.length - 1));
  }, [active, index, steps.length]);

  useEffect(() => {
    if (!active || !step) return;
    if (location.pathname !== step.route) {
      navigate(step.route, { replace: true });
    }
  }, [active, location.pathname, navigate, step?.route]);

  useEffect(() => {
    if (!active) return;
    const next = steps[index + 1];
    if (next?.prefetch?.length) prefetchApi(next.prefetch);
  }, [active, index, steps]);

  useEffect(() => {
    if (!active) {
      setRect(null);
      return;
    }
    const root = document.getElementById("root");
    root?.setAttribute("inert", "");
    root?.setAttribute("aria-hidden", "true");
    return () => {
      root?.removeAttribute("inert");
      root?.removeAttribute("aria-hidden");
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const frame = window.requestAnimationFrame(() => {
      dialogRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [active, index]);

  const goBack = useCallback(() => {
    setRect(null);
    setIndex((current) => Math.max(0, current - 1));
  }, []);

  const goNext = useCallback(() => {
    if (index >= steps.length - 1) {
      void finish();
      return;
    }
    setRect(null);
    setIndex((current) => Math.min(steps.length - 1, current + 1));
  }, [finish, index, steps.length]);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        void finish();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goBack();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, finish, goBack, goNext]);

