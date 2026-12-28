import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { cx } from "../ui";
import { useBodyScrollLock } from "./shared";

/**
 * Native <dialog> rendered as a phone bottom sheet (grabber, 20px top radius,
 * safe-area inset, backdrop tap, Escape and swipe-down dismissal).
 */
export function SheetDialog({
  open,
  onClose,
  children,
  className,
  labelledBy,
  ariaLabel,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  labelledBy?: string;
  ariaLabel?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [dragY, setDragY] = useState(0);
  const dragState = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocity: number;
  } | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        restoreRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (open) return;
    setDragY(0);
    draggingRef.current = false;
    const trigger = restoreRef.current;
    restoreRef.current = null;
    if (trigger?.isConnected) trigger.focus();
  }, [open]);

  useEffect(() => {
    return () => {
      const trigger = restoreRef.current;
      restoreRef.current = null;
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (event: Event) => {
      event.preventDefault();
      closeRef.current();
    };
    const onClick = (event: MouseEvent) => {
      if (event.target === dialog) closeRef.current();
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("click", onClick);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("click", onClick);
    };
  }, []);

  useBodyScrollLock(open);

  function onDragStart(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragState.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: performance.now(),
      velocity: 0,
    };
    draggingRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function onDragMove(event: ReactPointerEvent<HTMLDivElement>) {
    const state = dragState.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const now = performance.now();
    const dy = event.clientY - state.startY;
    const dt = Math.max(1, now - state.lastTime);
    state.velocity = (event.clientY - state.lastY) / dt;
    state.lastY = event.clientY;
    state.lastTime = now;
    if (dy > 0) setDragY(dy);
  }

  function onDragEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const state = dragState.current;
    if (!state || state.pointerId !== event.pointerId) return;
    dragState.current = null;
    draggingRef.current = false;
    if (dragY > 64 || (state.velocity > 0.55 && dragY > 20)) {
      setDragY(0);
      closeRef.current();
    } else {
      setDragY(0);
    }
  }

  const innerStyle: CSSProperties | undefined = dragY
    ? { transform: `translateY(${dragY}px)`, transition: "none" }
    : undefined;

  if (typeof document === "undefined") return null;

  return createPortal(
    <dialog
      ref={dialogRef}
      className={cx("ctl-sheet-dialog", className)}
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
    >
      <div
        className="ctl-sheet__inner"
        style={innerStyle}
        onTransitionEnd={() => {
          if (!draggingRef.current) setDragY(0);
        }}
      >
        <div
          className="ctl-sheet__grabber"
          aria-hidden="true"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        />
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
