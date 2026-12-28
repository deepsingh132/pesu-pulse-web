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

export function ReplyHoverButton({
  mine,
  label,
  onClick,
}: {
  mine: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      data-tooltip="Reply"
      className={cx(
        "absolute top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-line bg-surface p-1.5 text-muted opacity-0 shadow-sm transition hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 sm:flex",
        mine ? "-left-9" : "-right-9",
      )}
    >
      <Reply className="size-3.5" aria-hidden="true" />
    </button>
  );
}

function replyText(reply: ChatReplyPreview): string {
  if (reply.deleted) return "This message was deleted";
  if (reply.kind === "gif") return "GIF";
  return reply.body;
}

export function QuotedChatReply({
  reply,
  mine,
  onJump,
}: {
  reply: ChatReplyPreview;
  mine: boolean;
  onJump: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onJump}
      className={cx(
        "mb-1.5 flex w-full flex-col items-start gap-0.5 rounded-md border-l-[3px] px-2 py-1 text-left",
        mine
          ? "border-on-primary/45 bg-on-primary/10"
          : "border-lime bg-black/10",
      )}
    >
      <span
        className={cx(
          "max-w-full truncate text-[10px] font-semibold",
          mine ? "text-on-primary/80" : "text-lime",
        )}
      >
        {reply.is_mine ? "You" : reply.author_name}
      </span>
      <span
        className={cx(
          "line-clamp-2 text-[11px] leading-snug",
          mine ? "text-on-primary/75" : "text-muted",
          reply.deleted && "italic opacity-80",
        )}
      >
        {replyText(reply)}
      </span>
    </button>
  );
}

export function ReplyComposerBar({
  reply,
  onCancel,
}: {
  reply: ChatReplyPreview;
  onCancel: () => void;
}) {
  return (
    <div className="flex items-start gap-2 border-b border-line/60 bg-elevated/40 px-3 py-2">
      <span
        aria-hidden="true"
        className="mt-0.5 h-9 w-1 shrink-0 rounded-full bg-lime"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[10px] font-semibold text-lime">
          Replying to {reply.is_mine ? "You" : reply.author_name}
        </p>
        <p className="line-clamp-1 text-[11px] leading-snug text-muted">
          {replyText(reply)}
        </p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancel reply"
        data-tooltip="Cancel reply"
        className="tap-target flex shrink-0 items-center justify-center rounded-lg text-dim transition hover:bg-elevated hover:text-ink"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
