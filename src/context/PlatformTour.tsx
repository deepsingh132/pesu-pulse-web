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

  useEffect(() => {
    if (
      !active ||
      !step ||
      location.pathname !== step.route
    ) {
      setRect(null);
      return;
    }
    setRect(null);
    if (step.centered) {
      return;
    }
    let cancelled = false;
    let scrolled = false;
    let last = "";
    const selectors = step.selectors?.length ? step.selectors : DEFAULT_SELECTORS;

    const update = () => {
      if (cancelled) return;
      const nextViewport = {
        width: window.innerWidth,
        height: window.innerHeight,
      };
      setViewport((current) =>
        current.width === nextViewport.width &&
        current.height === nextViewport.height
          ? current
          : nextViewport,
      );
      const target = findTarget(selectors);
      if (!target) {
        setRect(null);
        return;
      }
      if (!scrolled) {
        scrolled = true;
        target.scrollIntoView({
          block: "center",
          inline: "nearest",
          behavior: "auto",
        });
      }
      const box = target.getBoundingClientRect();
      const pad = 10;
      const left = Math.max(8, box.left - pad);
      const top = Math.max(8, box.top - pad);
      const width = Math.min(
        window.innerWidth - 16,
        box.width + pad * 2,
        window.innerWidth - left - 8,
      );
      const height = Math.min(
        window.innerHeight - 16,
        box.height + pad * 2,
        window.innerHeight - top - 8,
      );
      if (width < 8 || height < 8) return;
      const key = `${Math.round(left)}:${Math.round(top)}:${Math.round(
        width,
      )}:${Math.round(height)}`;
      if (key === last) return;
      last = key;
      setRect({ left, top, width, height });
    };

    update();
    const timer = window.setInterval(update, 180);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [active, step, location.pathname]);

  const start = useCallback(() => {
    if (!steps.length) return;
    clearPrefetchedApi();
    setRect(null);
    setIndex(0);
    setActive(true);
  }, [steps.length]);

  const stop = useCallback(() => {
    void finish();
  }, [finish]);

  const value = useMemo<PlatformTourValue>(
    () => ({
      active,
      stepIndex: index,
      totalSteps: steps.length,
      start,
      stop,
    }),
    [active, index, start, steps.length, stop],
  );

  const tooltipStyle = useMemo<CSSProperties>(() => {
    const width = Math.min(400, viewport.width - 24);
    if (viewport.width < 760) {
      const putOnTop = rect
        ? rect.top + rect.height / 2 > viewport.height / 2
        : false;
      return {
        left: 12,
        right: 12,
        ...(putOnTop ? { top: 12 } : { bottom: 12 }),
        maxHeight: `${Math.min(viewport.height * 0.58, 460)}px`,
        overflowY: "auto",
      };
    }
    if (!rect || step?.centered) {
      return {
        left: "50%",
        top: "50%",
        transform: "translate(-50%, -50%)",
        width,
        maxHeight: `${Math.max(260, viewport.height - 40)}px`,
        overflowY: "auto",
      };
    }
    const below = viewport.height - (rect.top + rect.height) - 24;
    const above = rect.top - 24;
    const left = Math.min(
      Math.max(16, rect.left + rect.width / 2 - width / 2),
      viewport.width - width - 16,
    );
    if (below >= 230) {
      return {
        left,
        top: rect.top + rect.height + 14,
        width,
        maxHeight: `${Math.max(200, below)}px`,
        overflowY: "auto",
      };
    }
    if (above >= 230) {
      return {
        left,
        bottom: viewport.height - rect.top + 14,
        width,
        maxHeight: `${Math.max(200, above)}px`,
        overflowY: "auto",
      };
    }
    const rightSpace = viewport.width - (rect.left + rect.width) - 24;
    const leftSpace = rect.left - 24;
    if (rightSpace >= width) {
      return {
        left: rect.left + rect.width + 14,
        top: Math.max(16, Math.min(rect.top, viewport.height - 320)),
        width,
        maxHeight: `${Math.max(200, viewport.height - 32)}px`,
        overflowY: "auto",
      };
    }
    if (leftSpace >= width) {
      return {
        right: viewport.width - rect.left + 14,
        top: Math.max(16, Math.min(rect.top, viewport.height - 320)),
        width,
        maxHeight: `${Math.max(200, viewport.height - 32)}px`,
        overflowY: "auto",
      };
    }
    return {
      right: 16,
      bottom: 16,
      width,
      maxHeight: `${Math.min(viewport.height - 32, 520)}px`,
      overflowY: "auto",
    };
  }, [rect, step?.centered, viewport.height, viewport.width]);
  const StepIcon = step?.icon ?? Sparkles;

  return (
    <PlatformTourContext.Provider value={value}>
      {children}
      {active && step && typeof document !== "undefined"
        ? createPortal(
            <>
              {!step.centered && rect ? (
                <>
                  <div
                    aria-hidden="true"
                    className="fixed inset-0 z-[100]"
                  />
                  <div
                    aria-hidden="true"
                    data-tour-spotlight="true"
                    className="pointer-events-none fixed z-[101] rounded-2xl border-2 border-lime transition-[left,top,width,height] duration-200"
                    style={{
                      left: rect.left,
                      top: rect.top,
                      width: rect.width,
                      height: rect.height,
                      boxShadow:
                        "0 0 0 4px rgba(201,245,109,0.14), 0 0 0 9999px rgba(3,7,18,0.82)",
                    }}
                  />
                </>
              ) : (
                <div
                  aria-hidden="true"
                  className="fixed inset-0 z-[100] bg-[rgba(3,7,18,0.82)] backdrop-blur-[2px]"
                />
              )}
              <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="platform-tour-title"
                aria-describedby="platform-tour-body"
                tabIndex={-1}
                data-tour-card="true"
                className="fixed z-[110] rounded-2xl border border-lime/30 bg-surface/98 text-ink shadow-2xl backdrop-blur outline-none"
                style={tooltipStyle}
              >
                <div className="h-1 overflow-hidden rounded-t-2xl bg-line/60">
                  <div
                    className="h-full bg-lime transition-[width] duration-300"
                    style={{
                      width: `${((index + 1) / steps.length) * 100}%`,
                    }}
                  />
                </div>
                <div className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="lime">{step.chapter}</Badge>
                    <span className="text-[10px] text-dim">
                      {index + 1} of {steps.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => void finish()}
                      aria-label="Skip platform tour"
                      className="ml-auto rounded-lg p-1 text-dim transition hover:bg-elevated hover:text-ink"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-lime/25 bg-lime/10 text-lime">
                      <StepIcon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2
                          id="platform-tour-title"
                          className="text-base font-semibold tracking-tight text-ink"
                        >
                          {step.title}
                        </h2>
                        {step.key === "welcome" || step.key === "finish" ? (
                          <Jago className="size-7" animated mood="wave" />
                        ) : null}
                      </div>
                      <p
                        id="platform-tour-body"
                        className="mt-1 text-[13px] leading-relaxed text-muted"
                      >
                        {step.body}
                      </p>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {step.tips.map((tip) => (
                      <li
                        key={tip}
                        className="flex gap-2 text-[11px] leading-relaxed text-muted"
                      >
                        <Check className="mt-0.5 size-3 shrink-0 text-lime" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {index === 0 ? (
                      <span className="inline-flex items-center gap-1 text-[10px] text-dim">
                        <Sparkles className="size-3" /> Spotlight guided
                      </span>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={goBack}
                        aria-label="Previous tour step"
                      >
                        <ArrowLeft className="size-3.5" /> Back
                      </Button>
                    )}
                    <div className="ml-auto flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void finish()}
                        className="text-[11px] text-dim transition hover:text-ink"
                      >
                        Skip tour
                      </button>
                      <Button
                        size="sm"
                        onClick={goNext}
                        aria-label={
                          index === steps.length - 1
                            ? "Finish platform tour"
                            : "Next tour step"
                        }
                      >
                        {index === steps.length - 1 ? (
                          <>
                            Finish <Check className="size-3.5" />
                          </>
                        ) : (
                          <>
                            Next <ArrowRight className="size-3.5" />
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] text-dim">
                    Use the left and right arrow keys to move between steps · Esc
                    to skip. Replay any time from the sidebar, Explore, Settings
                    or the command palette.
                  </p>
                </div>
              </div>
            </>,
            document.body,
          )
        : null}
    </PlatformTourContext.Provider>
  );
}

export function usePlatformTour(): PlatformTourValue {
  const value = useContext(PlatformTourContext);
  if (!value) {
    throw new Error("usePlatformTour must be used inside PlatformTourProvider");
  }
  return value;
}
