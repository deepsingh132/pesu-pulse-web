import { Reply, X } from "lucide-react";
import { useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";

import { cx } from "./ui";
import type { ChatReplyPreview } from "../lib/types";

export function SwipeToReply({
  children,
  onReply,
  disabled,
}: {
  children: ReactNode;
  onReply: () => void;
  disabled?: boolean;
}) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const origin = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const horizontal = useRef(false);
  const suppressClick = useRef(false);

  function down(event: PointerEvent<HTMLDivElement>) {
    if (disabled || event.pointerType === "mouse") return;
    origin.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    horizontal.current = false;
  }

  function move(event: PointerEvent<HTMLDivElement>) {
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
    setOffset(Math.max(0, Math.min(76, dx)));
  }

  function up(event: PointerEvent<HTMLDivElement>) {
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
    setOffset(0);
    if (dx >= 52) onReply();
  }

  function cancel() {
    origin.current = null;
    horizontal.current = false;
    setDragging(false);
    setOffset(0);
  }

  function clickCapture(event: MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div
      className="relative"
      style={{ touchAction: "pan-y pinch-zoom" }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onClickCapture={clickCapture}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 rounded-full bg-elevated p-1.5 text-muted"
        style={{ opacity: Math.min(1, offset / 40) }}
      >
        <Reply className="size-3.5" />
      </span>
      <div
        className={cx(dragging && "select-none")}
        style={{
          transform: `translate3d(${offset}px, 0, 0)`,
          transition: dragging ? "none" : "transform 160ms ease",
        }}
      >
        {children}
      </div>
    </div>
  );
}

