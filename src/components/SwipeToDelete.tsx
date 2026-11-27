import { Trash2 } from "lucide-react";
import {
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { cx } from "./ui";

const DELETE_THRESHOLD = 80;
const MAX_OFFSET = 112;

/**
 * Touch-only swipe-left wrapper. The visible trash button remains the
 * accessible, discoverable action; swiping is a shortcut for the same delete.
 */
export function SwipeToDelete({
  children,
  onDelete,
  className = "",
}: {
  children: ReactNode;
  onDelete: () => void;
  className?: string;
}) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const origin = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const horizontal = useRef(false);
  const suppressClick = useRef(false);

  function pointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse") return;
    origin.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    horizontal.current = false;
  }

  function pointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = origin.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!horizontal.current) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        origin.current = null;
        return;
      }
      horizontal.current = true;
      setDragging(true);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* pointer ended before capture */
      }
    }
    setOffset(Math.max(-MAX_OFFSET, Math.min(0, dx)));
  }

  function finish(event: ReactPointerEvent<HTMLDivElement>) {
    const start = origin.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    origin.current = null;
    if (horizontal.current) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 350);
    }
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      /* already released */
    }
    setDragging(false);
    horizontal.current = false;
    if (dx <= -DELETE_THRESHOLD) {
      setOffset(-MAX_OFFSET);
      onDelete();
    } else {
      setOffset(0);
    }
  }

  function cancel() {
    origin.current = null;
    horizontal.current = false;
    setDragging(false);
    setOffset(0);
  }

  function clickCapture(event: ReactMouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div
      className={cx("relative overflow-hidden", className)}
      style={{ touchAction: "pan-y pinch-zoom" }}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={finish}
      onPointerCancel={cancel}
      onClickCapture={clickCapture}
    >
      <span
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute inset-y-0 right-0 flex w-28 items-center justify-center bg-danger/15 text-danger transition-opacity",
          offset < 0 ? "opacity-100" : "opacity-0",
        )}
      >
        <Trash2 className="size-4" />
      </span>
      <div
        className={cx(
          "relative bg-surface motion-reduce:transition-none",
          dragging && "select-none",
        )}
        style={{
          transform: `translate3d(${offset}px, 0, 0)`,
          transition: dragging ? "none" : "transform 180ms ease",
        }}
      >
        {children}
      </div>
    </div>
  );
}
