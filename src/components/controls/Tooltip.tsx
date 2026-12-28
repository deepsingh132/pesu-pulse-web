import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";

import { cx } from "../ui";
import { portalRoot } from "./shared";

export type TooltipVariant = "compact" | "overflow" | "shortcut" | "rich";
export type TooltipSide = "top" | "bottom";

export interface TooltipOptions {
  variant?: TooltipVariant;
  side?: TooltipSide;
  /** Rich tooltip heading shown above the body. */
  title?: string;
  /** Keyboard chips for the shortcut variant, e.g. ["⌘K", "Ctrl K"]. */
  shortcut?: string[];
}

/**
 * Builds the data attributes consumed by <ControlTooltipLayer />. Use this for
 * rich/shortcut tooltips; plain JSX can pass data-tooltip directly.
 */
export interface TooltipDataAttributes {
  "data-tooltip": string;
  "data-tooltip-variant"?: TooltipVariant;
  "data-tooltip-side"?: TooltipSide;
  "data-tooltip-title"?: string;
  "data-tooltip-shortcut"?: string;
}

export function tooltipProps(
  label: string,
  options: TooltipOptions = {},
): TooltipDataAttributes {
  return {
    "data-tooltip": label,
    "data-tooltip-variant": options.variant,
    "data-tooltip-side": options.side,
    "data-tooltip-title": options.title,
    "data-tooltip-shortcut": options.shortcut?.join("|"),
  };
}

interface ResolvedTooltip {
  label: string;
  title?: string;
  variant: TooltipVariant;
  side: TooltipSide;
  shortcut: string[];
}

interface ActiveTooltip {
  anchor: HTMLElement;
  spec: ResolvedTooltip;
}

interface TooltipCoords {
  left: number;
  top: number;
  side: TooltipSide;
  arrowLeft: number;
}

const TOOLTIP_ID = "pesu-control-tooltip";
const MOBILE_QUERY = "(max-width: 639px)";
const HOVER_DELAY_MS = 300;
const OFFSET_PX = 8;
const VIEWPORT_INSET = 8;

function resolveTooltip(anchor: HTMLElement): ResolvedTooltip | null {
  const dataset = anchor.dataset;
  const rawLabel = dataset.tooltip;
  const label = rawLabel?.trim();
  if (!label) return null;
  const shortcut = dataset.tooltipShortcut
    ? dataset.tooltipShortcut.split("|").filter(Boolean)
    : [];
  let variant = dataset.tooltipVariant as TooltipVariant | undefined;
  if (!variant) {
    if (shortcut.length) variant = "shortcut";
    else if (label.length > 60 || label.includes("\n")) variant = "rich";
    else variant = "compact";
  }
  let side = dataset.tooltipSide as TooltipSide | undefined;
  if (!side) {
    side = variant === "overflow" || variant === "shortcut" ? "bottom" : "top";
  }
  return {
    label,
    title: dataset.tooltipTitle?.trim() || undefined,
    variant,
    side,
    shortcut,
  };
}

function isFocusVisible(element: HTMLElement): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    return false;
  }
}

function isMobileViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(MOBILE_QUERY).matches
  );
}

function arrowSvg(left: number | null) {
  return (
    <svg
      className="ctl-tooltip__arrow"
      width="14"
      height="8"
      viewBox="0 0 14 8"
      fill="none"
      aria-hidden="true"
      style={{
        left: left === null ? "calc(50% - 7px)" : `${Math.round(left - 7)}px`,
      }}
    >
      <path
        d="M1 0.5L7 6.5L13 0.5H1Z"
        fill="var(--color-elevated)"
        stroke="var(--color-line)"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Renders the Figma tooltip for any platform element that declares
 * `data-tooltip` (compact / overflow / shortcut / rich). Mount once at app
 * root. Existing custom tooltips (Jago tips, .pulse-tooltip, PlatformTour)
 * are not affected.
 */
export function ControlTooltipLayer() {
  const { pathname } = useLocation();
  const [active, setActive] = useState<ActiveTooltip | null>(null);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<ActiveTooltip | null>(null);
  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<HTMLElement | null>(null);
  const dismissedRef = useRef<HTMLElement | null>(null);
  const lastPointerTypeRef = useRef<string>("mouse");
  const previousDescribedRef = useRef<Map<HTMLElement, string | null>>(
    new Map(),
  );

  const restoreDescribedBy = useCallback((anchor: HTMLElement) => {
    const previous = previousDescribedRef.current.get(anchor);
    if (previous === undefined) return;
    if (previous === null) anchor.removeAttribute("aria-describedby");
    else anchor.setAttribute("aria-describedby", previous);
    previousDescribedRef.current.delete(anchor);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingRef.current = null;
  }, []);

  const hide = useCallback(() => {
    clearTimer();
    const current = activeRef.current;
    if (current) {
      restoreDescribedBy(current.anchor);
      activeRef.current = null;
    }
    setActive(null);
    setCoords(null);
  }, [clearTimer, restoreDescribedBy]);

  const show = useCallback(
    (anchor: HTMLElement, resolved?: ResolvedTooltip | null) => {
      if (dismissedRef.current === anchor) return;
      const spec = resolved ?? resolveTooltip(anchor);
      if (!spec) return;
      if (!anchor.isConnected) return;
      clearTimer();
      const current = activeRef.current;
      if (current?.anchor === anchor) {
        const same =
          current.spec.label === spec.label &&
          current.spec.title === spec.title &&
          current.spec.variant === spec.variant &&
          current.spec.side === spec.side &&
          current.spec.shortcut.join("|") === spec.shortcut.join("|");
        if (!same) {
          const next: ActiveTooltip = { anchor, spec };
          activeRef.current = next;
          setActive(next);
        }
        return;
      }
      if (current) restoreDescribedBy(current.anchor);
      const previous = anchor.getAttribute("aria-describedby");
      previousDescribedRef.current.set(anchor, previous);
      anchor.setAttribute(
        "aria-describedby",
        previous ? `${previous} ${TOOLTIP_ID}` : TOOLTIP_ID,
      );
      const next: ActiveTooltip = { anchor, spec };
      activeRef.current = next;
      setActive(next);
      setCoords(null);
    },
    [clearTimer, restoreDescribedBy],
  );

  const schedule = useCallback(
    (anchor: HTMLElement) => {
      if (dismissedRef.current === anchor) return;
      if (activeRef.current?.anchor === anchor) return;
      clearTimer();
      pendingRef.current = anchor;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (pendingRef.current === anchor) pendingRef.current = null;
        show(anchor);
      }, HOVER_DELAY_MS);
    },
    [clearTimer, show],
  );

  const findAnchor = useCallback((target: EventTarget | null): HTMLElement | null => {
    if (!(target instanceof Element)) return null;
    const anchor = target.closest<HTMLElement>("[data-tooltip]");
    if (!anchor) return null;
    return anchor.dataset.tooltip?.trim() ? anchor : null;
  }, []);

  useEffect(() => {
    hide();
  }, [pathname, hide]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      lastPointerTypeRef.current = event.pointerType || "mouse";
      dismissedRef.current = null;
      const anchor = findAnchor(event.target);
      if (activeRef.current && activeRef.current.anchor !== anchor) {
        hide();
      }
    };
    const onPointerOver = (event: PointerEvent) => {
      lastPointerTypeRef.current = event.pointerType || "mouse";
      const anchor = findAnchor(event.target);
      if (!anchor) return;
      if (
        event.relatedTarget instanceof Node &&
        anchor.contains(event.relatedTarget)
      ) {
        return;
      }
      if (activeRef.current?.anchor === anchor) return;
      schedule(anchor);
    };
    const onPointerOut = (event: PointerEvent) => {
      const anchor = findAnchor(event.target);
      if (!anchor) return;
      if (
        event.relatedTarget instanceof Node &&
        anchor.contains(event.relatedTarget)
      ) {
        return;
      }
      if (pendingRef.current === anchor) clearTimer();
      if (activeRef.current?.anchor === anchor) {
        // Touch long-press keeps the docked tooltip until the next tap;
        // mouse/pen hides as soon as the pointer leaves the trigger.
        if (event.pointerType !== "touch") hide();
      }
      if (dismissedRef.current === anchor) dismissedRef.current = null;
    };
    const onPointerCancel = () => {
      clearTimer();
      if (activeRef.current) hide();
    };
    const onFocusIn = (event: FocusEvent) => {
      const anchor = findAnchor(event.target);
      if (!anchor) return;
      if (!isFocusVisible(anchor)) return;
      show(anchor);
    };
    const onFocusOut = (event: FocusEvent) => {
      const anchor = findAnchor(event.target);
      if (!anchor) return;
      if (
        event.relatedTarget instanceof Node &&
        anchor.contains(event.relatedTarget)
      ) {
        return;
      }
      if (pendingRef.current === anchor) clearTimer();
      if (activeRef.current?.anchor === anchor) hide();
      if (dismissedRef.current === anchor) dismissedRef.current = null;
    };
    const onClick = () => {
      // Mouse clicks dismiss the hover hint; a touch long-press keeps it.
      if (lastPointerTypeRef.current !== "touch" && activeRef.current) {
        hide();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (activeRef.current) {
        dismissedRef.current = activeRef.current.anchor;
        hide();
      }
    };
    const onScrollOrResize = () => {
      if (activeRef.current) {
        // Re-anchor after scrolls triggered by keyboard focus instead of
        // discarding the tooltip that focus-visible just opened.
        setLayoutTick((value) => value + 1);
      } else if (pendingRef.current) {
        clearTimer();
      }
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerover", onPointerOver, true);
    document.addEventListener("pointerout", onPointerOut, true);
    document.addEventListener("pointercancel", onPointerCancel, true);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", onFocusOut, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerover", onPointerOver, true);
      document.removeEventListener("pointerout", onPointerOut, true);
      document.removeEventListener("pointercancel", onPointerCancel, true);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
      clearTimer();
      const current = activeRef.current;
      if (current) restoreDescribedBy(current.anchor);
      activeRef.current = null;
    };
  }, [clearTimer, findAnchor, hide, restoreDescribedBy, schedule, show]);

  useLayoutEffect(() => {
    if (!active) return;
    const bubble = bubbleRef.current;
    if (!bubble) return;
    if (!active.anchor.isConnected) {
      hide();
      return;
    }
    const anchorRect = active.anchor.getBoundingClientRect();
    const viewportW = window.innerWidth || 1024;
    const viewportH = window.innerHeight || 768;
    const hasBox = anchorRect.width > 0 || anchorRect.height > 0;
    if (
      hasBox &&
      (anchorRect.bottom <= 0 ||
        anchorRect.top >= viewportH ||
        anchorRect.right <= 0 ||
        anchorRect.left >= viewportW)
    ) {
      hide();
      return;
    }
    if (anchorRect.width === 0 && anchorRect.height === 0 && isMobileViewport()) {
      setCoords({ left: 0, top: 0, side: active.spec.side, arrowLeft: 0 });
      return;
    }
    const bubbleRect = bubble.getBoundingClientRect();
    const bubbleW = bubbleRect.width || 0;
    const bubbleH = bubbleRect.height || 0;
    let side = active.spec.side;
    if (side === "top") {
      const fitsAbove = anchorRect.top - OFFSET_PX - bubbleH >= VIEWPORT_INSET;
      const fitsBelow =
        anchorRect.bottom + OFFSET_PX + bubbleH <= viewportH - VIEWPORT_INSET;
      if (!fitsAbove && fitsBelow) side = "bottom";
    } else {
      const fitsBelow =
        anchorRect.bottom + OFFSET_PX + bubbleH <= viewportH - VIEWPORT_INSET;
      const fitsAbove = anchorRect.top - OFFSET_PX - bubbleH >= VIEWPORT_INSET;
      if (!fitsBelow && fitsAbove) side = "top";
    }
    let top =
      side === "top"
        ? anchorRect.top - OFFSET_PX - bubbleH
        : anchorRect.bottom + OFFSET_PX;
    top = Math.max(VIEWPORT_INSET, Math.min(top, viewportH - VIEWPORT_INSET - bubbleH));
    let left = anchorRect.left + anchorRect.width / 2 - bubbleW / 2;
    left = Math.max(VIEWPORT_INSET, Math.min(left, viewportW - VIEWPORT_INSET - bubbleW));
    const anchorCenter = anchorRect.left + anchorRect.width / 2;
    const arrowLeft = Math.max(
      14,
      Math.min(bubbleW - 14, anchorCenter - left),
    );
    setCoords({ left, top, side, arrowLeft });
  }, [active, hide, layoutTick]);

  if (!active || typeof document === "undefined") return null;

  const { spec, anchor } = active;
  const mobile = isMobileViewport();
  const style: CSSProperties = coords
    ? {
        position: "fixed",
        left: Math.round(coords.left),
        top: Math.round(coords.top),
      }
    : {
        position: "fixed",
        left: 0,
        top: 0,
        visibility: "hidden",
      };

  const bubble = (
    <div
      ref={bubbleRef}
      id={TOOLTIP_ID}
      role="tooltip"
      data-side={coords?.side ?? spec.side}
      data-variant={spec.variant}
      className={cx(
        "ctl-tooltip",
        `ctl-tooltip--${spec.variant}`,
        mobile && "ctl-tooltip--mobile",
      )}
      style={style}
    >
      {spec.variant === "shortcut" ? (
        <span className="ctl-tooltip__row">
          <span className="ctl-tooltip__label">{spec.label}</span>
          {spec.shortcut.map((key) => (
            <kbd key={key} className="ctl-tooltip__kbd">
              {key}
            </kbd>
          ))}
        </span>
      ) : spec.variant === "rich" ? (
        <>
          {spec.title ? (
            <span className="ctl-tooltip__title">{spec.title}</span>
          ) : null}
          <span className="ctl-tooltip__body">{spec.label}</span>
        </>
      ) : (
        <span className="ctl-tooltip__label">{spec.label}</span>
      )}
      {arrowSvg(coords?.arrowLeft ?? null)}
    </div>
  );

  return createPortal(bubble, portalRoot(anchor));
}
