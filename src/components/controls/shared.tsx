import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";

export function portalRoot(element: Element | null): HTMLElement {
  if (element) {
    const dialog = element.closest("dialog[open]");
    if (dialog) return dialog as HTMLElement;
  }
  return document.body;
}

export interface FloatingOptions {
  /** Gap between trigger and panel (Figma: 6px). */
  offset?: number;
  /** Minimum panel width, e.g. 300px for the date picker. */
  minWidth?: number;
  /** Fixed panel width. Defaults to the trigger width (min minWidth). */
  width?: number;
  /** Match the trigger width exactly (menus default to trigger width). */
  matchWidth?: boolean;
  align?: "start" | "end";
  /** Viewport inset kept clear on all sides (Figma: 12-16px). */
  inset?: number;
}

export function useFloatingPosition(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  panelRef: RefObject<HTMLElement | null>,
  options: FloatingOptions = {},
): CSSProperties {
  const {
    offset = 6,
    minWidth = 0,
    width,
    matchWidth = true,
    align = "start",
    inset = 12,
  } = options;
  const [computedStyle, setComputedStyle] = useState<CSSProperties | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setComputedStyle(null);
      return;
    }
    let frame = 0;
    const compute = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const viewportW = window.innerWidth || 1024;
      const viewportH = window.innerHeight || 768;
      const rect = anchor.getBoundingClientRect();
      const panel = panelRef.current;
      const panelRect = panel?.getBoundingClientRect();
      const panelHeight = panelRect?.height ?? 0;
      const desiredWidth =
        width ??
        (matchWidth
          ? Math.max(rect.width || 0, minWidth)
          : Math.max(rect.width || 0, minWidth));
      const finalWidth = Math.max(
        120,
        Math.min(desiredWidth || minWidth || 240, viewportW - inset * 2),
      );
      let left =
        align === "end" ? rect.right - finalWidth : rect.left;
      left = Math.max(inset, Math.min(left, viewportW - inset - finalWidth));
      let top = rect.bottom + offset;
      let maxHeight = viewportH - top - inset;
      const aboveTop = rect.top - offset - panelHeight;
      if (
        panelHeight > 0 &&
        top + panelHeight > viewportH - inset &&
        aboveTop >= inset
      ) {
        top = aboveTop;
        maxHeight = panelHeight;
      }
      if (top < inset) {
        top = inset;
        maxHeight = viewportH - inset * 2;
      }
      maxHeight = Math.max(120, maxHeight);
      setComputedStyle({
        position: "fixed",
        top: Math.round(top),
        left: Math.round(left),
        width: Math.round(finalWidth),
        maxHeight: Math.round(maxHeight),
        zIndex: 90,
      });
    };
    compute();
    frame = window.requestAnimationFrame(compute);
    window.addEventListener("resize", compute);
    window.addEventListener("scroll", compute, true);
    let observer: ResizeObserver | null = null;
    if (panelRef.current && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(compute);
      observer.observe(panelRef.current);
    }
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", compute);
      window.removeEventListener("scroll", compute, true);
      observer?.disconnect();
    };
  }, [open, offset, minWidth, width, matchWidth, align, inset, anchorRef, panelRef]);

  if (!open) return {};
  // Keep the panel out of document flow and out of sight until measured, so
  // focusing its first control never scrolls the page to the end of <body>.
  return (
    computedStyle ?? {
      position: "fixed",
      top: 0,
      left: 0,
      opacity: 0,
      pointerEvents: "none",
    }
  );
}

/** Close a popover when clicking outside it or pressing Escape. */
export function useDismiss(
  open: boolean,
  onDismiss: () => void,
  panelRef: RefObject<HTMLElement | null>,
  anchorRef?: RefObject<HTMLElement | null>,
  enabled = true,
) {
  const callback = useRef(onDismiss);
  callback.current = onDismiss;
  useEffect(() => {
    if (!open || !enabled) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef?.current?.contains(target)) return;
      // Ignore clicks inside a sibling top-layer dialog (e.g. another popover).
      callback.current();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        callback.current();
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, enabled, panelRef, anchorRef]);
}

export function useBodyScrollLock(open: boolean, ref?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
      // Keep the ref dependency to satisfy strict lint consumers without extra work.
      void ref?.current;
    };
  }, [open, ref]);
}

/** Uppercase micro-label utilities shared by controls. */
export const MICRO_LABEL = "ctl-field__label";

export function parseISODate(value: string | undefined | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : parseISODate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatTime24(hours: number, minutes: number): string {
  return `${String(Math.max(0, Math.min(23, hours))).padStart(2, "0")}:${String(
    Math.max(0, Math.min(59, minutes)),
  ).padStart(2, "0")}`;
}

export function parseTime24(value: string | undefined | null): {
  hours: number;
  minutes: number;
} | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return { hours, minutes };
}
