import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock3,
  ExternalLink,
  Loader2,
  MessageCircle,
  PenLine,
  Search,
  Send,
  X,
} from "lucide-react";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { getReduceMotion } from "../lib/a11y";
import { ApiError, api } from "../lib/api";
import { initials, relativeTime } from "../lib/format";
import { useLowData } from "../lib/lowData";
import type {
  ChatMessage,
  ChatReceipt,
  ChatReplyPreview,
  ChatThread,
  SectionPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";
import { useDocumentVisible } from "../lib/useDocumentVisible";
import { useRealtime } from "../lib/useRealtime";
import { ChatGif, ChatGifButton, isDirectGifUrl } from "./ChatGif";
import { ChatText } from "./ChatText";
import { ChatEmojiPicker } from "./EmojiPicker";
import { FormattedChatInput } from "./FormattedChatInput";
import {
  ReplyComposerBar,
  ReplyHoverButton,
  SwipeToReply,
} from "./ChatReply";
import { cx } from "./ui";

/** Open a specific conversation in the floating mini messenger from anywhere. */
export const MINI_CHAT_OPEN_EVENT = "pesu:mini-chat-open";

const POLL_MS = 3000;
const MAX_DOCKED = 3;
const TYPING_TTL_MS = 6500;

interface ChatMessagesResponse {
  messages: ChatMessage[];
  typing: string[];
  receipts?: ChatReceipt[];
  deletions?: Array<{ id: number }>;
}

interface ThreadMessageState {
  messages: ChatMessage[];
  loaded: boolean;
  error: string | null;
}

interface ScrollMemory {
  top: number;
  atBottom: boolean;
}

type OverlayView = { kind: "list" } | { kind: "thread"; threadId: number };

function viewKey(view: OverlayView): string {
  return view.kind === "list" ? "list" : `thread:${view.threadId}`;
}

function viewFocusKey(view: OverlayView): string {
  return view.kind === "list" ? "list" : String(view.threadId);
}

function panelIdForView(view: OverlayView): string {
  return view.kind === "list"
    ? "mini-chat-panel-list"
    : `mini-chat-panel-${view.threadId}`;
}

function addDockedView(prev: OverlayView[], view: OverlayView): OverlayView[] {
  const key = viewKey(view);
  const without = prev.filter((item) => viewKey(item) !== key);
  return [...without, view].slice(-MAX_DOCKED);
}

type AvatarTone = "sky" | "lime" | "amber" | "muted";

const AVATAR_TONE_CLASSES: Record<AvatarTone, string> = {
  sky: "bg-sky/10 text-sky",
  lime: "bg-lime/10 text-lime",
  amber: "bg-amber/10 text-amber",
  muted: "bg-elevated text-muted",
};

const AUTHOR_TONES = [
  { key: "sky", text: "text-sky", avatar: "bg-sky/10 text-sky" },
  { key: "amber", text: "text-amber", avatar: "bg-amber/10 text-amber" },
  { key: "lime", text: "text-lime", avatar: "bg-lime/10 text-lime" },
] as const;

function mergeMessages(prev: ChatMessage[], batch: ChatMessage[]): ChatMessage[] {
  const updates = new Map(batch.map((message) => [message.id, message]));
  const seen = new Set(prev.map((message) => message.id));
  return [
    ...prev.map((message) =>
      updates.has(message.id) ? { ...message, ...updates.get(message.id) } : message,
    ),
    ...batch.filter((message) => !seen.has(message.id)),
  ];
}

function applyDeletions(
  messages: ChatMessage[],
  deletions: Array<{ id: number }> | undefined,
): ChatMessage[] {
  if (!deletions?.length) return messages;
  const ids = new Set(deletions.map((item) => item.id));
  return messages.map((message) => {
    const ownsDeletion = ids.has(message.id);
    const quoteDeletion = ids.has(message.reply_to?.id ?? -1);
    if (!ownsDeletion && !quoteDeletion) return message;
    return {
      ...message,
      ...(ownsDeletion ? { deleted: true, body: "", reply_to: null } : {}),
      ...(quoteDeletion && message.reply_to
        ? { reply_to: { ...message.reply_to, deleted: true, body: "" } }
        : {}),
    };
  });
}

function applyReceipts(
  messages: ChatMessage[],
  receipts: ChatReceipt[] | undefined,
): ChatMessage[] {
  if (!receipts?.length) return messages;
  const byId = new Map(receipts.map((receipt) => [receipt.message_id, receipt]));
  return messages.map((message) => {
    const receipt = byId.get(message.id);
    if (!receipt) return message;
    return {
      ...message,
      receipt: receipt.state,
      read_count: receipt.read_count,
      delivered_count: receipt.delivered_count,
    };
  });
}

function toDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const date = new Date(dateOnly || hasZone ? trimmed : `${trimmed}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function messageClock(iso: string | null | undefined): string {
  const date = toDate(iso);
  if (!date) return "";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function dayKey(iso: string | null | undefined): string {
  const date = toDate(iso);
  if (!date) return "";
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(iso: string | null | undefined): string {
  const date = toDate(iso);
  if (!date) return "";
  const today = new Date();
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  const dayStart = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const diff = Math.round((todayStart - dayStart) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function firstName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "Student";
  return trimmed.split(/\s+/)[0] || trimmed;
}

function sectionLabel(title: string): string {
  return (
    title
      .replace(/\s*·\s*Section room$/i, "")
      .replace(/\s+room$/i, "")
      .trim() || title
  );
}

function sectionAvatarLabel(title: string): string {
  const match = title.match(/\b(\d+[A-Za-z])\b/);
  if (match) return match[1].toUpperCase();
  return initials(sectionLabel(title));
}

function authorTone(name: string) {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return AUTHOR_TONES[hash % AUTHOR_TONES.length];
}

function avatarForThread(thread: ChatThread): {
  label: string;
  tone: AvatarTone;
} {
  if (thread.kind === "section") {
    return { label: sectionAvatarLabel(thread.title), tone: "lime" };
  }
  if (thread.kind === "club") {
    return { label: initials(thread.title), tone: "sky" };
  }
  if (thread.request_status === "pending" && !thread.requested_by_me) {
    return { label: initials(thread.title), tone: "amber" };
  }
  if (thread.blocked_by_me) {
    return { label: initials(thread.title), tone: "muted" };
  }
  return { label: initials(thread.title), tone: authorTone(thread.title).key };
}

function directStatus(thread: ChatThread): {
  label: string;
  dot: "lime" | "dim" | null;
} {
  if (thread.blocked_by_me) return { label: "Blocked", dot: null };
  if (thread.request_status === "pending") {
    return {
      label: thread.requested_by_me
        ? "Request sent"
        : thread.can_accept
          ? "Wants to message you"
          : "Request pending",
      dot: null,
    };
  }
  if (thread.online) return { label: "Active now", dot: "lime" };
  if (thread.last_seen_at) {
    return { label: `Last seen ${relativeTime(thread.last_seen_at)}`, dot: "dim" };
  }
  return { label: thread.subtitle?.trim() || "Direct message", dot: null };
}

function roomMeta(thread: ChatThread, sectionData: SectionPayload | null): string {
  if (thread.kind === "club") {
    return thread.subtitle?.trim() || "Club room";
  }
  if (sectionData) {
    const total = sectionData.total ?? sectionData.members.length;
    const online = sectionData.members.filter((member) => member.online).length;
    return `${total} member${total === 1 ? "" : "s"} · ${online} online`;
  }
  return thread.subtitle?.trim() || "Section room";
}

function shortAgo(iso: string | null | undefined): string {
  const date = toDate(iso);
  if (!date) return "";
  const diff = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const today = new Date();
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  const dateStart = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const days = Math.round((todayStart - dateStart) / 86_400_000);
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) {
    return date.toLocaleDateString("en-IN", { weekday: "short" });
  }
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function replyText(reply: ChatReplyPreview): string {
  if (reply.deleted) return "This message was deleted";
  if (reply.kind === "gif") return "GIF";
  return reply.body;
}

function messagePreviewText(message: ChatMessage): string {
  if (message.deleted) return "This message was deleted";
  if (message.kind === "gif") return "GIF";
  return message.body.replace(/\s+/g, " ").trim();
}

function threadPreview(
  thread: ChatThread,
  messages: ChatMessage[] | undefined,
): string {
  const latest = messages?.length ? messages[messages.length - 1] : null;
  if (latest) {
    const body = messagePreviewText(latest);
    if (thread.kind !== "dm") {
      return `${latest.is_mine ? "You" : firstName(latest.author_name)}: ${body}`;
    }
    return latest.is_mine ? `You: ${body}` : body;
  }
  if (thread.last_message) return thread.last_message;
  return thread.subtitle?.trim() || "No messages yet";
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return (
    getReduceMotion() ||
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

function scrollContainerTo(
  element: HTMLElement,
  top: number,
  smooth = false,
): void {
  const behavior: ScrollBehavior = smooth && !prefersReducedMotion() ? "smooth" : "auto";
  if (typeof element.scrollTo === "function") {
    element.scrollTo({ top, behavior });
  } else {
    element.scrollTop = top;
  }
}

function MiniAvatar({
  photo,
  label,
  tone,
  size,
  online = false,
}: {
  photo: string | null;
  label: string;
  tone: AvatarTone;
  size: "header" | "dock" | "row";
  online?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const dimension =
    size === "header"
      ? "size-8"
      : size === "row"
        ? "size-[38px]"
        : "size-[30px]";
  const dotSize =
    size === "header"
      ? "size-[9px]"
      : size === "row"
        ? "size-[10px]"
        : "size-[8px]";
  return (
    <span className="relative inline-flex shrink-0">
      {photo && !broken ? (
        <img
          src={photo}
          alt=""
          onError={() => setBroken(true)}
          className={cx(
            "rounded-full border border-line object-cover",
            dimension,
          )}
        />
      ) : (
        <span
          className={cx(
            "flex items-center justify-center rounded-full text-[11px] font-semibold leading-4 tracking-[0.02em]",
            dimension,
            AVATAR_TONE_CLASSES[tone],
          )}
        >
          {label}
        </span>
      )}
      {online ? (
        <span
          aria-hidden="true"
          className={cx(
            "absolute -bottom-px -right-px rounded-full bg-lime ring-2 ring-elevated",
            dotSize,
          )}
        />
      ) : null}
    </span>
  );
}

function MiniMessageAvatar({
  photo,
  name,
  toneClass,
}: {
  photo: string | null;
  name: string;
  toneClass: string;
}) {
  const [broken, setBroken] = useState(false);
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className="size-5 shrink-0 rounded-full border border-line object-cover"
      />
    );
  }
  return (
    <span
      className={cx(
        "flex size-5 shrink-0 items-center justify-center rounded-full text-[8px] font-semibold leading-4 tracking-[0.02em]",
        toneClass,
      )}
    >
      {initials(name)}
    </span>
  );
}

function MiniMessageTicks({
  message,
  section,
}: {
  message: ChatMessage;
  section: boolean;
}) {
  if (!message.is_mine) return null;
  const state = message.receipt ?? "sent";
  const readCount = message.read_count ?? 0;
  const deliveredCount = message.delivered_count ?? 0;
  const title =
    state === "read"
      ? section
        ? `Read by ${readCount} ${readCount === 1 ? "person" : "people"}`
        : "Read"
      : state === "delivered"
        ? section
          ? `Delivered to ${deliveredCount} ${
              deliveredCount === 1 ? "person" : "people"
            }`
          : "Delivered"
        : state === "sending"
          ? "Sending"
          : "Sent";

  if (state === "sending") {
    return (
      <span role="img" aria-label={title} data-tooltip={title}>
        <Clock3 className="size-[12.5px] text-on-primary/50" strokeWidth={1.5} aria-hidden="true" />
      </span>
    );
  }
  if (state === "sent") {
    return (
      <span role="img" aria-label={title} data-tooltip={title}>
        <Check className="size-[12.5px] text-on-primary/70" strokeWidth={1.5} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span role="img" aria-label={title} data-tooltip={title}>
      <CheckCheck
        className="size-[12.5px] text-on-primary/70"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    </span>
  );
}

function MiniQuote({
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
        "mb-[6px] flex w-full min-w-0 items-start gap-[6px] rounded-[8px] px-[8px] py-[6px] text-left",
        mine ? "bg-on-primary/10" : "bg-canvas",
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "h-7 w-[2px] shrink-0 rounded-[1px]",
          mine ? "bg-on-primary/50" : "bg-lime",
        )}
      />
      <span className="min-w-0 flex-1">
        <span
          className={cx(
            "block truncate text-[9.5px] font-semibold leading-4",
            mine ? "text-on-primary/80" : "text-lime",
          )}
        >
          {reply.is_mine ? "You" : reply.author_name}
        </span>
        <span
          className={cx(
            "block truncate text-[10.5px] leading-[14px]",
            mine ? "text-on-primary/70" : "text-muted",
            reply.deleted && "italic",
          )}
        >
          {replyText(reply)}
        </span>
      </span>
    </button>
  );
}

function MiniMessageRow({
  message,
  section,
  canSend,
  flash,
  onReply,
  onJump,
}: {
  message: ChatMessage;
  section: boolean;
  canSend: boolean;
  flash: boolean;
  onReply: (message: ChatMessage) => void;
  onJump: (id: number) => void;
}) {
  const mine = message.is_mine;
  const tone = authorTone(message.author_name);
  const showAuthor = section && !mine;
  return (
    <div
      className={cx(
        "flex w-full items-start",
        mine ? "justify-end" : "justify-start",
        showAuthor && "gap-[6px]",
      )}
    >
      {showAuthor ? (
        <MiniMessageAvatar
          photo={message.author_photo ?? null}
          name={message.author_name}
          toneClass={tone.avatar}
        />
      ) : null}
      <div
        className={cx(
          "flex min-w-0 flex-col items-start",
          showAuthor && "max-w-[254px] flex-1",
        )}
      >
        {showAuthor ? (
          <p
            className={cx(
              "mb-[2px] max-w-full truncate text-[10.5px] font-semibold leading-4",
              tone.text,
            )}
          >
            {message.author_name}
          </p>
        ) : null}
        <div
          className={cx(
            "group relative max-w-[254px]",
            mine ? "ml-auto" : "mr-auto",
          )}
        >
          {canSend && !message.deleted ? (
            <ReplyHoverButton
              mine={mine}
              label={`Reply to ${
                mine ? "your message" : message.author_name
              }`}
              onClick={() => onReply(message)}
            />
          ) : null}
          <SwipeToReply
            onReply={() => onReply(message)}
            disabled={!canSend || message.deleted}
          >
            <div
              className={cx(
                "flex flex-col gap-[2px] rounded-[14px] px-[11px] py-[8px]",
                mine
                  ? "bg-lime text-on-primary"
                  : "border border-line bg-elevated text-ink",
                flash && "ring-2 ring-sky/60 ring-offset-2 ring-offset-canvas",
              )}
            >
              {message.reply_to ? (
                <MiniQuote
                  reply={message.reply_to}
                  mine={mine}
                  onJump={() => onJump(message.reply_to!.id)}
                />
              ) : null}
              {message.deleted ? (
                <p className="text-[12.5px] italic leading-[1.45] opacity-65">
                  This message was deleted
                </p>
              ) : message.kind === "gif" ? (
                <ChatGif url={message.body} />
              ) : (
                <ChatText
                  body={message.body}
                  mine={mine}
                  className="text-[12.5px] leading-[1.45]"
                />
              )}
              <div
                className={cx(
                  "flex items-center gap-[3px] self-end",
                  mine ? "text-on-primary/70" : "text-dim",
                )}
              >
                <span className="text-[9.5px] font-normal leading-[14px]">
                  {message.created_at ? messageClock(message.created_at) : ""}
                </span>
                <MiniMessageTicks message={message} section={section} />
              </div>
            </div>
          </SwipeToReply>
        </div>
      </div>
    </div>
  );
}

function TypingPill({ names }: { names: string[] }) {
  const labels = names.map(firstName);
  const text =
    labels.length === 1
      ? `${labels[0]} is typing`
      : `${labels.slice(0, 2).join(", ")}${
          labels.length > 2 ? ` +${labels.length - 2}` : ""
        } are typing`;
  return (
    <div className="flex w-full items-center">
      <div className="flex items-center gap-[5px] rounded-full border border-line bg-elevated px-[9px] py-[5px]">
        <span className="flex h-1 w-[18px] items-center gap-[3px]" aria-hidden="true">
          <span className="size-1 rounded-full bg-lime opacity-95" />
          <span className="size-1 rounded-full bg-lime opacity-55" />
          <span className="size-1 rounded-full bg-lime opacity-25" />
        </span>
        <p className="text-[10.5px] font-normal leading-[14px] text-muted">
          {text}
        </p>
      </div>
    </div>
  );
}

function threadBadge(
  thread: ChatThread,
): { label: string; tone: "lime" | "amber" | "sky" } | null {
  if (thread.kind === "section") return { label: "ROOM", tone: "lime" };
  if (thread.kind === "club") return { label: "CLUB", tone: "lime" };
  if (thread.request_status === "pending") {
    return thread.requested_by_me
      ? { label: "SENT", tone: "sky" }
      : { label: "REQUEST", tone: "amber" };
  }
  return null;
}

const BADGE_TONE_CLASSES: Record<"lime" | "amber" | "sky", string> = {
  lime: "border-lime/25 bg-lime/10 text-lime",
  amber: "border-amber/25 bg-amber/10 text-amber",
  sky: "border-sky/25 bg-sky/10 text-sky",
};

function ChatListWindow({
  threads,
  totalUnread,
  typingByThread,
  previewFor,
  onPickThread,
  onCompose,
  onMinimize,
  onClose,
}: {
  threads: ChatThread[];
  totalUnread: number;
  typingByThread: Record<number, string[]>;
  previewFor: (thread: ChatThread) => string;
  onPickThread: (threadId: number) => void;
  onCompose: () => void;
  onMinimize: (focusToggle: boolean) => void;
  onClose: (focusToggle: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [scrollbar, setScrollbar] = useState({
    visible: false,
    top: 0,
    height: 0,
  });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const measureScrollbar = useCallback(() => {
    const el = listRef.current;
    if (!el) {
      setScrollbar((prev) =>
        prev.visible ? { visible: false, top: 0, height: 0 } : prev,
      );
      return;
    }
    const track = el.clientHeight - 16;
    const scrollable = el.scrollHeight > el.clientHeight + 1 && track > 0;
    if (!scrollable) {
      setScrollbar((prev) =>
        prev.visible ? { visible: false, top: 0, height: 0 } : prev,
      );
      return;
    }
    const thumbHeight = Math.max(
      28,
      Math.round((el.clientHeight / el.scrollHeight) * track),
    );
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const maxTop = Math.max(0, track - thumbHeight);
    const top = Math.round((el.scrollTop / maxScroll) * maxTop);
    setScrollbar((prev) =>
      prev.visible && prev.top === top && prev.height === thumbHeight
        ? prev
        : { visible: true, top, height: thumbHeight },
    );
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const rows = threads
    .map((thread) => ({
      thread,
      preview: previewFor(thread),
      typing: (typingByThread[thread.id]?.length ?? 0) > 0,
    }))
    .filter(({ thread, preview }) => {
      if (!normalizedQuery) return true;
      const haystack = `${thread.title} ${thread.subtitle ?? ""} ${
        thread.last_message ?? ""
      } ${preview}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    measureScrollbar();
  }, [measureScrollbar, rows.length, query]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => measureScrollbar());
    observer.observe(el);
    window.addEventListener("resize", measureScrollbar);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measureScrollbar);
    };
  }, [measureScrollbar]);

  return (
    <>
      <div className="flex h-[60px] w-full shrink-0 items-center gap-2 px-3">
        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-lime/10 text-lime">
          <MessageCircle
            className="size-[15px]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </span>
        <p className="shrink-0 text-[14px] font-semibold leading-4 text-ink">
          Chats
        </p>
        {totalUnread > 0 ? (
          <span className="inline-flex h-5 shrink-0 items-center justify-center rounded-full border border-lime/25 bg-lime/10 px-2 text-[10px] font-semibold leading-4 text-lime">
            {totalUnread} unread
          </span>
        ) : null}
        <span className="min-w-[1px] flex-1" aria-hidden="true" />
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onCompose}
            aria-label="New message"
            data-tooltip="New message"
            className="flex size-[30px] shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-elevated hover:text-ink"
          >
            <PenLine className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            id="mini-chat-toggle-list"
            onClick={(event) => onMinimize(event.detail === 0)}
            aria-label="Minimize conversation"
            data-tooltip="Minimize conversation"
            aria-expanded={true}
            aria-controls="mini-chat-panel-list"
            className="flex size-[30px] shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink transition hover:bg-hover"
          >
            <ChevronDown className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(event) => onClose(event.detail === 0)}
            aria-label="Close conversation"
            data-tooltip="Close conversation"
            className="flex size-[30px] shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-elevated hover:text-ink"
          >
            <X className="size-[15px]" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="mini-chat-window-body flex min-h-0 flex-1 flex-col">
        <div className="flex w-full shrink-0 flex-col px-3 pb-[10px]">
          <div className="flex h-[34px] w-full items-center gap-2 rounded-[10px] border border-line bg-surface px-[10px] transition focus-within:border-lime/50">
            <Search
              className="size-[15px] shrink-0 text-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              autoFocus
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && rows.length > 0) {
                  event.preventDefault();
                  onPickThread(rows[0].thread.id);
                }
              }}
              placeholder="Search chats and rooms"
              aria-label="Search chats and rooms"
              className="mini-chat-search h-full min-w-0 flex-1 bg-transparent text-[12px] leading-4 text-ink outline-none placeholder:text-muted focus:outline-none focus-visible:outline-none"
            />
          </div>
        </div>
        <div className="relative min-h-0 flex-1 bg-canvas">
          <div
            ref={listRef}
            onScroll={measureScrollbar}
            className="mini-chat-list-scroll h-full overflow-y-auto overscroll-contain"
          >
            {rows.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 text-center">
                <p className="text-[13px] font-semibold leading-4 text-ink">
                  No chats found
                </p>
                <p className="text-[11px] leading-relaxed text-muted">
                  {query.trim()
                    ? "Try another name or room."
                    : "Start a conversation with someone from your section or course."}
                </p>
                <button
                  type="button"
                  onClick={onCompose}
                  className="mt-1.5 inline-flex h-8 items-center justify-center gap-1.5 rounded-[10px] bg-lime px-3 text-[11px] font-semibold text-on-primary transition hover:bg-primary-hover"
                >
                  <PenLine
                    className="size-3.5"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  New message
                </button>
              </div>
            ) : (
              rows.map(({ thread, preview, typing }) => {
                const avatar = avatarForThread(thread);
                const badge = threadBadge(thread);
                const timeLabel = shortAgo(thread.last_message_at);
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => onPickThread(thread.id)}
                    className="flex h-[68px] w-full shrink-0 items-center gap-[10px] border-b border-line px-3 py-2.5 text-left transition hover:bg-elevated/40 focus-visible:outline-offset-[-2px]"
                  >
                    <MiniAvatar
                      photo={thread.photo}
                      label={avatar.label}
                      tone={avatar.tone}
                      size="row"
                      online={thread.kind === "dm" && thread.online === true}
                    />
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-[2px]">
                      <span className="flex w-full min-w-0 items-center gap-[5px]">
                        <span className="min-w-0 truncate text-[13px] font-semibold leading-4 text-ink">
                          {thread.title}
                        </span>
                        {badge ? (
                          <span
                            className={cx(
                              "inline-flex h-4 shrink-0 items-center justify-center rounded-[4px] border px-[5px] text-[8px] font-semibold leading-4 tracking-[0.06em] uppercase",
                              BADGE_TONE_CLASSES[badge.tone],
                            )}
                          >
                            {badge.label}
                          </span>
                        ) : null}
                        <span className="min-w-[1px] flex-1" aria-hidden="true" />
                        <span className="shrink-0 text-[10px] font-normal leading-[14px] text-dim">
                          {timeLabel}
                        </span>
                      </span>
                      <span className="flex w-full min-w-0 items-center gap-[6px]">
                        <span
                          className={cx(
                            "min-w-0 flex-1 truncate text-[11.5px] leading-4",
                            typing
                              ? "font-medium text-lime"
                              : "font-normal text-muted",
                          )}
                        >
                          {typing ? "typing…" : preview}
                        </span>
                        {thread.unread > 0 ? (
                          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-lime px-[6px] text-[10.5px] font-semibold leading-4 text-on-primary">
                            <span aria-hidden="true">
                              {thread.unread > 99 ? "99+" : thread.unread}
                            </span>
                            <span className="sr-only">
                              {thread.unread} unread message
                              {thread.unread === 1 ? "" : "s"}
                            </span>
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
          {scrollbar.visible ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 right-1 top-2 w-1 rounded-full bg-line/55"
            >
              <div
                className="absolute left-0 w-1 rounded-full bg-dim/75"
                style={{ top: scrollbar.top, height: scrollbar.height }}
              />
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}

function ChatsDockBar({
  unread,
  preview,
  onExpand,
  onClose,
}: {
  unread: number;
  preview: string;
  onExpand: (focusToggle: boolean) => void;
  onClose: (focusToggle: boolean) => void;
}) {
  return (
    <div className="mini-chat-dock pointer-events-auto flex h-[54px] w-full items-center gap-2 overflow-hidden rounded-[14px] border border-line bg-elevated pl-[10px] pr-2 shadow-[0_2px_8px_0_rgba(0,0,0,0.30),0_14px_36px_0_rgba(0,0,0,0.48)]">
      <button
        type="button"
        onClick={(event) => onExpand(event.detail === 0)}
        aria-label="Expand chats"
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-lime/10 text-lime">
          <MessageCircle
            className="size-[15px]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col items-start">
          <span className="block max-w-full truncate text-[12.5px] font-semibold leading-4 text-ink">
            Chats
          </span>
          <span className="block max-w-full truncate text-[10.5px] font-normal leading-[14px] text-muted">
            {preview}
          </span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-1">
        {unread > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-lime px-[6px] text-[10.5px] font-semibold leading-4 text-on-primary">
            <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>
            <span className="sr-only">
              {unread} unread message{unread === 1 ? "" : "s"}
            </span>
          </span>
        ) : null}
        <button
          type="button"
          id="mini-chat-toggle-list"
          onClick={(event) => onExpand(event.detail === 0)}
          aria-label="Expand conversation"
          data-tooltip="Expand conversation"
          aria-expanded={false}
          aria-controls="mini-chat-panel-list"
          className="flex size-[30px] shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink transition hover:bg-hover"
        >
          <ChevronUp className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={(event) => onClose(event.detail === 0)}
          aria-label="Close conversation"
          data-tooltip="Close conversation"
          className="flex size-[30px] shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-elevated hover:text-ink"
        >
          <X className="size-[15px]" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function WindowHeader({
  thread,
  sectionData,
  onBack,
  onPopOut,
  onMinimize,
  onClose,
}: {
  thread: ChatThread;
  sectionData: SectionPayload | null;
  onBack: () => void;
  onPopOut: () => void;
  onMinimize: (focusToggle: boolean) => void;
  onClose: (focusToggle: boolean) => void;
}) {
  const avatar = avatarForThread(thread);
  const isRoom = thread.kind !== "dm";
  const status = isRoom ? null : directStatus(thread);
  const roomBadge = thread.kind === "section" ? "ROOM" : "CLUB";
  const iconButton =
    "flex size-7 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-elevated hover:text-ink";
  return (
    <div className="flex h-[60px] w-full shrink-0 items-center gap-2 overflow-hidden px-[10px]">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back to chats"
        data-tooltip="Back to chats"
        className="flex size-7 shrink-0 items-center justify-center rounded-full text-ink transition hover:bg-elevated"
      >
        <ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </button>
      <MiniAvatar
        photo={thread.photo}
        label={avatar.label}
        tone={avatar.tone}
        size="header"
        online={thread.kind === "dm" && thread.online === true}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <p className="truncate text-[13px] font-semibold leading-4 text-ink">
          {thread.title}
        </p>
        {isRoom ? (
          <div className="flex min-w-0 items-center gap-[5px] overflow-hidden">
            <span className="inline-flex h-4 shrink-0 items-center justify-center rounded-[4px] border border-lime/25 bg-lime/10 px-[5px] text-[8px] font-semibold leading-4 tracking-[0.06em] text-lime">
              {roomBadge}
            </span>
            <p className="truncate text-[10.5px] font-normal leading-[14px] text-muted">
              {roomMeta(thread, sectionData)}
            </p>
          </div>
        ) : status ? (
          <div className="flex min-w-0 items-center gap-1 overflow-hidden">
            {status.dot ? (
              <span
                aria-hidden="true"
                className={cx(
                  "size-[5px] shrink-0 rounded-full",
                  status.dot === "lime" ? "bg-lime" : "bg-dim",
                )}
              />
            ) : null}
            <p className="truncate text-[10.5px] font-normal leading-[14px] text-muted">
              {status.label}
            </p>
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={onPopOut}
          aria-label="Open in Chat"
          data-tooltip="Open in Chat"
          className={iconButton}
        >
          <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button
          type="button"
          id={`mini-chat-toggle-${thread.id}`}
          onClick={(event) => onMinimize(event.detail === 0)}
          aria-label="Minimize conversation"
          data-tooltip="Minimize conversation"
          aria-expanded={true}
          aria-controls={`mini-chat-panel-${thread.id}`}
          className="flex size-[30px] shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink transition hover:bg-hover"
        >
          <ChevronDown className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={(event) => onClose(event.detail === 0)}
          aria-label="Close conversation"
          data-tooltip="Close conversation"
          className={iconButton}
        >
          <X className="size-[15px]" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function DockBar({
  thread,
  preview,
  typing,
  unread,
  onExpand,
  onClose,
}: {
  thread: ChatThread;
  preview: string;
  typing: string[];
  unread: number;
  onExpand: (focusToggle: boolean) => void;
  onClose: (focusToggle: boolean) => void;
}) {
  const avatar = avatarForThread(thread);
  const isTyping = typing.length > 0;
  return (
    <div className="mini-chat-dock pointer-events-auto flex h-[54px] w-full items-center gap-2 overflow-hidden rounded-[14px] border border-line bg-elevated pl-[10px] pr-2 shadow-[0_2px_8px_0_rgba(0,0,0,0.30),0_14px_36px_0_rgba(0,0,0,0.48)]">
      <button
        type="button"
        onClick={(event) => onExpand(event.detail === 0)}
        aria-label={`Expand conversation with ${thread.title}`}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <MiniAvatar
          photo={thread.photo}
          label={avatar.label}
          tone={avatar.tone}
          size="dock"
          online={thread.kind === "dm" && thread.online === true}
        />
        <span className="flex min-w-0 flex-1 flex-col items-start">
          <span className="block max-w-full truncate text-[12.5px] font-semibold leading-4 text-ink">
            {thread.title}
          </span>
          {isTyping ? (
            <span className="block max-w-full truncate text-[10.5px] font-medium leading-[14px] text-lime">
              typing…
            </span>
          ) : (
            <span className="block max-w-full truncate text-[10.5px] font-normal leading-[14px] text-muted">
              {preview}
            </span>
          )}
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-1">
        {unread > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-lime px-[6px] text-[10.5px] font-semibold leading-4 text-on-primary">
            <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>
            <span className="sr-only">
              {unread} unread message{unread === 1 ? "" : "s"}
            </span>
          </span>
        ) : null}
        <button
          type="button"
          id={`mini-chat-toggle-${thread.id}`}
          onClick={(event) => onExpand(event.detail === 0)}
          aria-label="Expand conversation"
          data-tooltip="Expand conversation"
          aria-expanded={false}
          aria-controls={`mini-chat-panel-${thread.id}`}
          className="flex size-[30px] shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink transition hover:bg-hover"
        >
          <ChevronUp className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={(event) => onClose(event.detail === 0)}
          aria-label="Close conversation"
          data-tooltip="Close conversation"
          className="flex size-[30px] shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-elevated hover:text-ink"
        >
          <X className="size-[15px]" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Launcher({
  unread,
  onClick,
  buttonRef,
}: {
  unread: number;
  onClick: (focusToggle: boolean) => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={(event) => onClick(event.detail === 0)}
      data-tooltip="Open chats"
      className="mini-chat-launcher pointer-events-auto inline-flex h-12 min-w-[132px] items-center gap-2 rounded-full border border-lime/25 bg-elevated pl-[7px] pr-3 text-left shadow-[0_2px_4px_0_rgba(0,0,0,0.30),0_14px_18px_0_rgba(0,0,0,0.48)] transition hover:border-lime/40"
    >
      <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full border border-lime/25 bg-lime/10 text-lime">
        <MessageCircle className="size-[17px]" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <span className="text-[13px] font-semibold leading-[18px] text-ink">
        Chats
      </span>
      {unread > 0 ? (
        <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-lime px-[6px] text-[10.5px] font-semibold leading-4 text-on-primary">
          <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>
          <span className="sr-only">
            {unread} unread message{unread === 1 ? "" : "s"}
          </span>
        </span>
      ) : null}
    </button>
  );
}

export function MiniMessenger({
  threads,
  threadsReady,
  refetchThreads,
}: {
  threads: ChatThread[];
  threadsReady: boolean;
  refetchThreads: (silent?: boolean) => void | Promise<void>;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { enabled: lowData } = useLowData();
  const visible = useDocumentVisible();

  const [expanded, setExpanded] = useState<OverlayView | null>(null);
  const [docked, setDocked] = useState<OverlayView[]>([]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [replyTargets, setReplyTargets] = useState<
    Record<number, ChatReplyPreview | null>
  >({});
  const [typingByThread, setTypingByThread] = useState<Record<number, string[]>>({});
  const [messageState, setMessageState] = useState<Record<number, ThreadMessageState>>({});
  const [sendingByThread, setSendingByThread] = useState<Record<number, boolean>>({});
  const [flashId, setFlashId] = useState<number | null>(null);

  const threadById = useMemo(
    () => new Map(threads.map((thread) => [thread.id, thread])),
    [threads],
  );
  const threadByIdRef = useRef(threadById);
  threadByIdRef.current = threadById;
  const refetchRef = useRef(refetchThreads);
  refetchRef.current = refetchThreads;

  const expandedRef = useRef<OverlayView | null>(expanded);
  expandedRef.current = expanded;
  const dockedRef = useRef<OverlayView[]>(docked);
  dockedRef.current = docked;
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const replyTargetsRef = useRef(replyTargets);
  replyTargetsRef.current = replyTargets;
  const sendingRef = useRef(sendingByThread);
  sendingRef.current = sendingByThread;
  const messageStateRef = useRef(messageState);
  messageStateRef.current = messageState;
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const inFlightRef = useRef<Map<number, Promise<void>>>(new Map());
  const lastIdByThread = useRef<Map<number, number>>(new Map());
  const readSyncedUnreadRef = useRef<Map<number, number>>(new Map());
  const typingTimersRef = useRef<Map<string, number>>(new Map());
  const lastTypingSentRef = useRef<Map<number, number>>(new Map());
  const scrollMemoryRef = useRef<Map<number, ScrollMemory>>(new Map());
  const restoredThreadRef = useRef<number | null>(null);
  const nearBottomRef = useRef(true);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const focusToggleRef = useRef<string | null>(null);
  const focusLauncherRef = useRef(false);

  const expandedThreadId =
    expanded?.kind === "thread" ? expanded.threadId : null;
  const expandedThread =
    expandedThreadId !== null
      ? threadById.get(expandedThreadId) ?? null
      : null;
  const effectiveExpanded: OverlayView | null =
    expanded?.kind === "list"
      ? expanded
      : expanded && expandedThread
        ? expanded
        : null;
  const visibleDocked = useMemo(
    () =>
      docked.filter(
        (view) => view.kind === "list" || threadById.has(view.threadId),
      ),
    [docked, threadById],
  );
  const totalUnread = useMemo(
    () => threads.reduce((total, thread) => total + thread.unread, 0),
    [threads],
  );
  const openThreadIds = useMemo(() => {
    const ids = new Set<number>();
    if (expandedThreadId !== null) ids.add(expandedThreadId);
    for (const view of visibleDocked) {
      if (view.kind === "thread") ids.add(view.threadId);
    }
    return ids;
  }, [expandedThreadId, visibleDocked]);
  const sectionOpen = useMemo(
    () =>
      threads.some(
        (thread) => thread.kind === "section" && openThreadIds.has(thread.id),
      ),
    [threads, openThreadIds],
  );
  const { data: sectionData } = useApi<SectionPayload>(
    sectionOpen ? "/section" : null,
    { pollMs: 60_000 },
  );

  const mutedUntil = user?.chat_muted_until ? toDate(user.chat_muted_until) : null;
  const isChatMuted = Boolean(mutedUntil && mutedUntil.getTime() > Date.now());

  const pullThread = useCallback(
    async (threadId: number, options: { markRead?: boolean } = {}) => {
      const existing = inFlightRef.current.get(threadId);
      if (existing) return existing;
      const initial = !messageStateRef.current[threadId];
      const afterId = initial ? 0 : lastIdByThread.current.get(threadId) ?? 0;
      const task = (async () => {
        try {
          const res = await api.get<ChatMessagesResponse>(
            `/chat/threads/${threadId}/messages?after_id=${afterId}&limit=200`,
          );
          const batch = res.messages ?? [];
          if (batch.length) {
            const maxId = batch.reduce(
              (max, item) => Math.max(max, item.id),
              0,
            );
            lastIdByThread.current.set(
              threadId,
              Math.max(lastIdByThread.current.get(threadId) ?? 0, maxId),
            );
          }
          setMessageState((prev) => {
            const previous = prev[threadId];
            const merged = applyDeletions(
              applyReceipts(
                mergeMessages(previous?.messages ?? [], batch),
                res.receipts,
              ),
              res.deletions,
            );
            return {
              ...prev,
              [threadId]: { messages: merged, loaded: true, error: null },
            };
          });
          if (Array.isArray(res.typing)) {
            setTypingByThread((prev) => ({ ...prev, [threadId]: res.typing }));
          }
          if (options.markRead && document.visibilityState !== "hidden") {
            await api
              .post(`/chat/threads/${threadId}/read`)
              .catch(() => undefined);
            const thread = threadByIdRef.current.get(threadId);
            if (thread && thread.unread > 0) {
              if (readSyncedUnreadRef.current.get(threadId) !== thread.unread) {
                readSyncedUnreadRef.current.set(threadId, thread.unread);
                void refetchRef.current(true);
              }
            } else if (thread && thread.unread === 0) {
              readSyncedUnreadRef.current.delete(threadId);
            }
          }
        } catch (err) {
          setMessageState((prev) => ({
            ...prev,
            [threadId]: {
              messages: prev[threadId]?.messages ?? [],
              loaded: true,
              error:
                err instanceof ApiError
                  ? err.message
                  : "Could not load messages.",
            },
          }));
        } finally {
          inFlightRef.current.delete(threadId);
        }
      })();
      inFlightRef.current.set(threadId, task);
      await task;
    },
    [],
  );

  // Poll the expanded conversation while the tab is visible.
  const wsConnected = useRealtime("chat", (event) => {
    const payload = event.data as {
      thread_id?: number;
      name?: string;
    };
    const threadId = Number(payload.thread_id);
    if (!Number.isFinite(threadId)) return;
    if (event.type === "chat.message") {
      void refetchRef.current(true);
      const currentExpanded =
        expandedRef.current?.kind === "thread"
          ? expandedRef.current.threadId
          : null;
      const openInDock = dockedRef.current.some(
        (view) => view.kind === "thread" && view.threadId === threadId,
      );
      if (threadId === currentExpanded || openInDock) {
        void pullThread(threadId, {
          markRead: threadId === currentExpanded && visibleRef.current,
        });
      }
    } else if (event.type === "chat.typing") {
      const name = typeof payload.name === "string" ? payload.name.trim() : "";
      if (!name || !threadByIdRef.current.has(threadId)) return;
      setTypingByThread((prev) => {
        const current = prev[threadId] ?? [];
        return {
          ...prev,
          [threadId]: current.includes(name) ? current : [...current, name],
        };
      });
      const key = `${threadId}:${name}`;
      const existingTimer = typingTimersRef.current.get(key);
      if (existingTimer) window.clearTimeout(existingTimer);
      const timer = window.setTimeout(() => {
        typingTimersRef.current.delete(key);
        setTypingByThread((prev) => {
          const current = prev[threadId] ?? [];
          const next = current.filter((item) => item !== name);
          const copy = { ...prev };
          if (next.length) copy[threadId] = next;
          else delete copy[threadId];
          return copy;
        });
      }, TYPING_TTL_MS);
      typingTimersRef.current.set(key, timer);
    } else if (event.type === "chat.presence") {
      void refetchRef.current(true);
    }
  });

  useEffect(() => {
    if (expandedThreadId === null || !visible) return;
    const id = expandedThreadId;
    let cancelled = false;
    const pollMs = lowData ? 15_000 : wsConnected ? 15_000 : POLL_MS;
    const tick = () => {
      if (!cancelled) void pullThread(id, { markRead: true });
    };
    tick();
    const timer = window.setInterval(tick, pollMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [expandedThreadId, visible, lowData, wsConnected, pullThread]);

  // Catch up open docks if the 30s thread list poll is fresher than the cache.
  useEffect(() => {
    for (const id of openThreadIds) {
      const thread = threadById.get(id);
      if (!thread) continue;
      const known = lastIdByThread.current.get(id) ?? 0;
      if (thread.last_id > known && !inFlightRef.current.has(id)) {
        void pullThread(id, {
          markRead: id === expandedThreadId && visible,
        });
      }
    }
  }, [
    threads,
    expandedThreadId,
    openThreadIds,
    visible,
    pullThread,
    threadById,
  ]);

  useEffect(() => {
    if (!threadsReady) return;
    const ids = new Set(threads.map((thread) => thread.id));
    if (
      expanded?.kind === "thread" &&
      !ids.has(expanded.threadId)
    ) {
      setExpanded(null);
    }
    if (
      docked.some(
        (view) => view.kind === "thread" && !ids.has(view.threadId),
      )
    ) {
      setDocked((prev) =>
        prev.filter((view) => view.kind === "list" || ids.has(view.threadId)),
      );
    }
  }, [threadsReady, threads, expanded, docked]);

  useEffect(() => {
    return () => {
      for (const timer of typingTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      typingTimersRef.current.clear();
    };
  }, []);

  // Keep the app's floating companion out of the mini messenger's corner.
  const mode = effectiveExpanded
    ? "window"
    : visibleDocked.length > 0
      ? "dock"
      : "launcher";
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.miniChat = mode;
    return () => {
      if (root.dataset.miniChat === mode) delete root.dataset.miniChat;
    };
  }, [mode]);

  // Focus management: return focus to the matching header toggle after a
  // collapse/expand, or to the launcher when the last conversation closes.
  useEffect(() => {
    if (focusToggleRef.current !== null) {
      const suffix = focusToggleRef.current;
      focusToggleRef.current = null;
      const toggle = document.getElementById(`mini-chat-toggle-${suffix}`);
      if (toggle instanceof HTMLElement) {
        toggle.focus();
      }
      return;
    }
    if (focusLauncherRef.current) {
      focusLauncherRef.current = false;
      if (effectiveExpanded === null && visibleDocked.length === 0) {
        launcherRef.current?.focus();
      }
    }
  }, [expanded, docked, effectiveExpanded, visibleDocked.length]);

  const expandView = useCallback(
    (
      view: OverlayView,
      options: { focusToggle?: boolean; replaceCurrent?: boolean } = {},
    ) => {
      if (view.kind === "thread" && !threadByIdRef.current.has(view.threadId)) {
        return;
      }
      const current = expandedRef.current;
      if (current?.kind === "thread" && viewKey(current) !== viewKey(view)) {
        const container = messagesRef.current;
        if (container) {
          const atBottom =
            container.scrollHeight -
              container.scrollTop -
              container.clientHeight <=
            80;
          scrollMemoryRef.current.set(current.threadId, {
            top: container.scrollTop,
            atBottom,
          });
        }
      }
      if (current && viewKey(current) !== viewKey(view) && !options.replaceCurrent) {
        setDocked((prev) => addDockedView(prev, current));
      }
      setDocked((prev) =>
        prev.filter((item) => viewKey(item) !== viewKey(view)),
      );
      setExpanded(view);
      if (options.focusToggle) {
        focusToggleRef.current = viewFocusKey(view);
      } else if (view.kind === "thread") {
        window.requestAnimationFrame(() => {
          sectionRef.current?.focus({ preventScroll: true });
        });
      }
    },
    [],
  );

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ threadId?: number }>).detail;
      const threadId = Number(detail?.threadId);
      if (!Number.isFinite(threadId)) return;
      const current = expandedRef.current;
      expandView(
        { kind: "thread", threadId },
        { replaceCurrent: current?.kind === "list" },
      );
    };
    window.addEventListener(MINI_CHAT_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(MINI_CHAT_OPEN_EVENT, onOpen);
  }, [expandView]);

  function captureScrollPosition(threadId: number) {
    const container = messagesRef.current;
    if (!container) return;
    const atBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight <= 80;
    scrollMemoryRef.current.set(threadId, {
      top: container.scrollTop,
      atBottom,
    });
  }

  function minimizeView(view: OverlayView, focusToggle = true) {
    const current = expandedRef.current;
    if (!current || viewKey(current) !== viewKey(view)) return;
    if (view.kind === "thread") captureScrollPosition(view.threadId);
    setExpanded(null);
    setDocked((prev) => addDockedView(prev, view));
    restoredThreadRef.current = null;
    if (focusToggle) focusToggleRef.current = viewFocusKey(view);
  }

  function closeView(view: OverlayView, focusToggle = false) {
    const key = viewKey(view);
    const wasExpanded =
      expandedRef.current !== null && viewKey(expandedRef.current) === key;
    const remainingDocks = dockedRef.current.filter(
      (item) => viewKey(item) !== key,
    );
    setDocked(remainingDocks);
    if (wasExpanded) {
      setExpanded(null);
      restoredThreadRef.current = null;
    }
    if (!focusToggle) return;
    const expandedStillOpen = wasExpanded ? null : expandedRef.current;
    if (expandedStillOpen) {
      focusToggleRef.current = viewFocusKey(expandedStillOpen);
    } else if (remainingDocks.length > 0) {
      focusToggleRef.current = viewFocusKey(
        remainingDocks[remainingDocks.length - 1],
      );
    } else {
      focusLauncherRef.current = true;
    }
  }

  function backToChatList() {
    const current = expandedRef.current;
    if (current?.kind === "thread") captureScrollPosition(current.threadId);
    setDocked((prev) => prev.filter((view) => view.kind !== "list"));
    setExpanded({ kind: "list" });
  }

  function handleLauncherClick(_focusToggle: boolean) {
    expandView({ kind: "list" }, { replaceCurrent: true });
  }

  function handleCompose() {
    navigate("/chat?compose=1");
  }

  function updateDraft(threadId: number, value: string) {
    setDrafts((prev) => ({ ...prev, [threadId]: value }));
  }

  function startReply(threadId: number, message: ChatMessage) {
    if (message.id < 1 || message.deleted) return;
    const thread = threadByIdRef.current.get(threadId);
    if (!thread || thread.can_send === false) return;
    setReplyTargets((prev) => ({
      ...prev,
      [threadId]: {
        id: message.id,
        body: message.body,
        kind: message.kind,
        deleted: false,
        author_id: message.author_id,
        author_name: message.is_mine ? "You" : message.author_name,
        is_mine: message.is_mine,
      },
    }));
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function noteTyping(threadId: number, value: string) {
    if (!value.trim() || isChatMuted) return;
    const now = Date.now();
    const last = lastTypingSentRef.current.get(threadId) ?? 0;
    if (now - last <= 3000) return;
    lastTypingSentRef.current.set(threadId, now);
    void api.post(`/chat/threads/${threadId}/typing`).catch(() => undefined);
  }

  async function deliver(
    threadId: number,
    bodyText: string,
    kind: "text" | "gif",
  ): Promise<boolean> {
    const body = bodyText.trim();
    const thread = threadByIdRef.current.get(threadId);
    if (
      !body ||
      !thread ||
      thread.can_send === false ||
      sendingRef.current[threadId]
    ) {
      return false;
    }
    if (mutedUntil && mutedUntil.getTime() > Date.now()) {
      toast.push("Chat access is muted", "error");
      return false;
    }
    const resolvedKind = kind === "text" && isDirectGifUrl(body) ? "gif" : kind;
    const replyingTo = replyTargetsRef.current[threadId] ?? null;
    setSendingByThread((prev) => ({ ...prev, [threadId]: true }));
    const optimistic: ChatMessage = {
      id: -Date.now(),
      body,
      kind: resolvedKind,
      deleted: false,
      author_id: user?.id ?? -1,
      author_name: "You",
      created_at: new Date().toISOString(),
      is_mine: true,
      reply_to: replyingTo,
      receipt: "sending",
    };
    setMessageState((prev) => {
      const current = prev[threadId] ?? { messages: [], loaded: true, error: null };
      return {
        ...prev,
        [threadId]: {
          ...current,
          messages: [...current.messages, optimistic],
          loaded: true,
          error: null,
        },
      };
    });
    if (kind === "text") updateDraft(threadId, "");
    setReplyTargets((prev) => ({ ...prev, [threadId]: null }));
    try {
      const saved = await api.post<ChatMessage>(
        `/chat/threads/${threadId}/messages`,
        { body, kind: resolvedKind, reply_to_id: replyingTo?.id ?? null },
      );
      lastIdByThread.current.set(
        threadId,
        Math.max(lastIdByThread.current.get(threadId) ?? 0, saved.id),
      );
      setMessageState((prev) => {
        const existing = prev[threadId] ?? {
          messages: [],
          loaded: true,
          error: null,
        };
        return {
          ...prev,
          [threadId]: {
            ...existing,
            messages: mergeMessages(
              existing.messages.filter((message) => message.id !== optimistic.id),
              [saved],
            ),
            loaded: true,
            error: null,
          },
        };
      });
      void refetchThreads(true);
      return true;
    } catch (err) {
      setMessageState((prev) => {
        const existing = prev[threadId] ?? {
          messages: [],
          loaded: true,
          error: null,
        };
        return {
          ...prev,
          [threadId]: {
            ...existing,
            messages: existing.messages.filter(
              (message) => message.id !== optimistic.id,
            ),
          },
        };
      });
      if (kind === "text") updateDraft(threadId, body);
      setReplyTargets((prev) => ({ ...prev, [threadId]: replyingTo }));
      toast.push(
        err instanceof ApiError ? err.message : "Could not send",
        "error",
      );
      return false;
    } finally {
      setSendingByThread((prev) => {
        const next = { ...prev };
        delete next[threadId];
        return next;
      });
    }
  }

  const activeMessages = expandedThread
    ? messageState[expandedThread.id]?.messages ?? []
    : [];
  const activeLoaded = expandedThread
    ? Boolean(messageState[expandedThread.id]?.loaded)
    : false;
  const activeError = expandedThread
    ? messageState[expandedThread.id]?.error ?? null
    : null;
  const activeTyping = expandedThread
    ? typingByThread[expandedThread.id] ?? []
    : [];
  const activeDraft = expandedThread ? drafts[expandedThread.id] ?? "" : "";
  const activeReply = expandedThread ? replyTargets[expandedThread.id] ?? null : null;
  const activeSending = expandedThread
    ? Boolean(sendingByThread[expandedThread.id])
    : false;
  const lastActiveId = activeMessages.length
    ? activeMessages[activeMessages.length - 1].id
    : 0;

  useEffect(() => {
    if (expandedThreadId === null) restoredThreadRef.current = null;
  }, [expandedThreadId]);

  useLayoutEffect(() => {
    if (!expandedThread || !activeLoaded) return;
    const container = messagesRef.current;
    if (!container) return;
    if (restoredThreadRef.current !== expandedThread.id) {
      restoredThreadRef.current = expandedThread.id;
      const memory = scrollMemoryRef.current.get(expandedThread.id);
      if (memory && !memory.atBottom) {
        scrollContainerTo(container, memory.top);
        nearBottomRef.current = false;
      } else {
        scrollContainerTo(container, container.scrollHeight);
        nearBottomRef.current = true;
      }
      return;
    }
    if (nearBottomRef.current || lastActiveId < 0) {
      scrollContainerTo(container, container.scrollHeight, true);
    }
  }, [
    expandedThread,
    activeLoaded,
    activeMessages.length,
    lastActiveId,
  ]);

  function handleMessagesScroll() {
    if (!expandedThread) return;
    const container = messagesRef.current;
    if (!container) return;
    const atBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight <= 80;
    scrollMemoryRef.current.set(expandedThread.id, {
      top: container.scrollTop,
      atBottom,
    });
    nearBottomRef.current = atBottom;
  }

  function jumpToMessage(id: number) {
    const container = messagesRef.current;
    if (!container) return;
    const node = document.getElementById(`mini-chat-message-${id}`);
    if (!node) return;
    const containerRect = container.getBoundingClientRect();
    const nodeRect = node.getBoundingClientRect();
    const targetTop =
      container.scrollTop +
      nodeRect.top -
      containerRect.top -
      container.clientHeight / 2 +
      nodeRect.height / 2;
    scrollContainerTo(container, Math.max(0, targetTop), true);
    setFlashId(id);
    window.setTimeout(() => {
      setFlashId((current) => (current === id ? null : current));
    }, 1500);
  }

  const dockedSpace = visibleDocked.length * 62;
  const containerStyle = {
    "--mini-dock-space": `${dockedSpace}px`,
  } as CSSProperties;

  const composerPlaceholder = expandedThread
    ? expandedThread.kind !== "dm"
      ? `Message ${sectionLabel(expandedThread.title)}…`
      : `Message ${firstName(expandedThread.title)}…`
    : "";
  const typingThread = threads.find(
    (thread) => (typingByThread[thread.id]?.length ?? 0) > 0,
  );
  const chatsDockPreview =
    [
      totalUnread > 0 ? `${totalUnread} unread` : null,
      typingThread
        ? `${firstName(typingByThread[typingThread.id][0])} is typing…`
        : null,
    ]
      .filter(Boolean)
      .join(" · ") || "All caught up";

  return (
    <div
      className="mini-messenger pointer-events-none fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] right-[15px] z-[75] flex w-[min(360px,calc(100vw-30px))] flex-col items-end gap-2 lg:bottom-6 lg:right-6 lg:w-[360px]"
      style={containerStyle}
    >
      {effectiveExpanded ? (
        <section
          ref={sectionRef}
          tabIndex={-1}
          id={panelIdForView(effectiveExpanded)}
          role="region"
          aria-label={
            effectiveExpanded.kind === "list"
              ? "Chats"
              : `Chat with ${expandedThread?.title ?? ""}`
          }
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            const target = event.target as HTMLElement | null;
            if (
              target?.closest('[role="dialog"]') ||
              document.querySelector("dialog[open]")
            ) {
              return;
            }
            event.preventDefault();
            event.stopPropagation();
            minimizeView(effectiveExpanded, true);
          }}
          className="mini-chat-window pointer-events-auto flex h-[600px] w-full flex-col overflow-hidden rounded-[16px] border border-line bg-elevated shadow-[0_4px_12px_0_rgba(0,0,0,0.32),0_24px_64px_0_rgba(0,0,0,0.55)] outline-none"
        >
          {effectiveExpanded.kind === "list" ? (
            <ChatListWindow
              threads={threads}
              totalUnread={totalUnread}
              typingByThread={typingByThread}
              previewFor={(thread) =>
                threadPreview(thread, messageState[thread.id]?.messages)
              }
              onPickThread={(threadId) =>
                expandView(
                  { kind: "thread", threadId },
                  { replaceCurrent: true },
                )
              }
              onCompose={handleCompose}
              onMinimize={(focusToggle) =>
                minimizeView({ kind: "list" }, focusToggle)
              }
              onClose={(focusToggle) =>
                closeView({ kind: "list" }, focusToggle)
              }
            />
          ) : expandedThread ? (
            <>
          <WindowHeader
            thread={expandedThread}
            sectionData={sectionData}
            onBack={backToChatList}
            onPopOut={() =>
              navigate(
                expandedThread.kind === "club" && expandedThread.club_id
                  ? `/clubs?club=${expandedThread.club_id}`
                  : `/chat?thread=${expandedThread.id}`,
              )
            }
            onMinimize={(focusToggle) =>
              minimizeView(
                { kind: "thread", threadId: expandedThread.id },
                focusToggle,
              )
            }
            onClose={(focusToggle) =>
              closeView(
                { kind: "thread", threadId: expandedThread.id },
                focusToggle,
              )
            }
          />
          <div className="mini-chat-window-body flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 flex-col bg-canvas">
              <div
                ref={messagesRef}
                onScroll={handleMessagesScroll}
                aria-label={`Messages in ${expandedThread.title}`}
                className={cx(
                  "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 pb-[10px] pt-3",
                  expandedThread.kind !== "dm" ? "gap-[9px]" : "gap-[7px]",
                )}
              >
                {!activeLoaded ? (
                  <div
                    role="status"
                    aria-label="Loading messages"
                    className="flex flex-1 items-center justify-center py-10"
                  >
                    <Loader2
                      className="size-5 animate-spin text-lime"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Loading messages…</span>
                  </div>
                ) : activeMessages.length === 0 && activeError ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
                    <p className="text-xs text-dim">Could not load messages.</p>
                    <button
                      type="button"
                      onClick={() =>
                        void pullThread(expandedThread.id, {
                          markRead: visible,
                        })
                      }
                      className="rounded-lg border border-line bg-elevated px-2.5 py-1 text-[10.5px] font-medium text-ink transition hover:bg-hover"
                    >
                      Try again
                    </button>
                  </div>
                ) : activeMessages.length === 0 ? (
                  <p className="py-10 text-center text-xs text-dim">
                    No messages yet. Say hi.
                  </p>
                ) : (
                  activeMessages.map((message, index) => {
                    const previous = index > 0 ? activeMessages[index - 1] : null;
                    const key = dayKey(message.created_at);
                    const showDay =
                      key !== "" && key !== dayKey(previous?.created_at);
                    return (
                      <Fragment key={message.id}>
                        {showDay ? (
                          <div className="flex justify-center">
                            <span className="rounded-full bg-elevated px-[10px] py-1 text-[9px] font-semibold uppercase leading-3 tracking-[0.1em] text-dim">
                              {dayLabel(message.created_at)}
                            </span>
                          </div>
                        ) : null}
                        <div id={`mini-chat-message-${message.id}`}>
                          <MiniMessageRow
                            message={message}
                            section={expandedThread.kind !== "dm"}
                            canSend={expandedThread.can_send !== false}
                            flash={flashId === message.id}
                            onReply={(target) =>
                              startReply(expandedThread.id, target)
                            }
                            onJump={jumpToMessage}
                          />
                        </div>
                      </Fragment>
                    );
                  })
                )}
                {activeLoaded && activeTyping.length > 0 ? (
                  <TypingPill names={activeTyping} />
                ) : null}
              </div>
            </div>

            {expandedThread.can_send === false ? (
              <div className="shrink-0 bg-elevated">
                <div className="h-px w-full bg-line" aria-hidden="true" />
                <div className="flex items-center justify-center px-3 py-3 text-center text-[10.5px] leading-relaxed text-muted">
                  {expandedThread.blocked_by_me
                    ? "Unblock this student in Chat to send messages."
                    : expandedThread.request_status === "pending"
                      ? expandedThread.can_accept
                        ? "Accept the chat request in Chat to reply."
                        : "Waiting for them to accept your chat request."
                      : "You can't send messages in this conversation."}
                </div>
              </div>
            ) : isChatMuted ? (
              <div className="shrink-0 bg-elevated">
                <div className="h-px w-full bg-line" aria-hidden="true" />
                <p className="px-3 py-3 text-center text-[10.5px] leading-relaxed text-amber">
                  Chat access is muted until{" "}
                  {mutedUntil ? mutedUntil.toLocaleString() : "later"}
                  {user?.chat_mute_reason ? ` · ${user.chat_mute_reason}` : ""}.
                </p>
              </div>
            ) : (
              <div className="shrink-0 bg-elevated">
                <div className="h-px w-full bg-line" aria-hidden="true" />
                {activeReply ? (
                  <ReplyComposerBar
                    reply={activeReply}
                    onCancel={() => {
                      setReplyTargets((prev) => ({
                        ...prev,
                        [expandedThread.id]: null,
                      }));
                      window.requestAnimationFrame(() =>
                        textareaRef.current?.focus(),
                      );
                    }}
                  />
                ) : null}
                <form
                  className="flex w-full items-center gap-[6px] px-[10px] py-[9px]"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void deliver(expandedThread.id, activeDraft, "text");
                  }}
                >
                  <div className="shrink-0 [&>div>button]:size-[26px] [&>div>button]:min-h-0 [&>div>button]:min-w-0 [&>div>button]:rounded-full [&>div>button]:border-0 [&>div>button]:bg-transparent [&>div>button]:p-0 [&>div>button]:text-muted [&>div>button:hover]:text-ink [&>div>button_svg]:size-[17px]">
                    <ChatEmojiPicker
                      value={activeDraft}
                      onChange={(value) => {
                        updateDraft(expandedThread.id, value);
                        noteTyping(expandedThread.id, value);
                      }}
                      textareaRef={textareaRef}
                    />
                  </div>
                  <div className="shrink-0">
                    <ChatGifButton
                      compact
                      disabled={activeSending}
                      onSend={(url) =>
                        deliver(expandedThread.id, url, "gif")
                      }
                    />
                  </div>
                  <div className="min-w-0 flex-1 [&>div]:min-h-[34px] [&>div]:rounded-full [&>div]:border-line [&>div]:bg-surface [&>div>div]:px-3 [&>div>div]:py-2 [&>div>div]:text-[12px] [&>div>div]:leading-4 [&>div>div>span]:text-[12px] [&>div>div>span]:leading-4 [&_textarea]:min-h-[32px] [&_textarea]:px-3 [&_textarea]:py-2 [&_textarea]:text-[12px] [&_textarea]:leading-4 [&_textarea]:placeholder:text-muted">
                    <FormattedChatInput
                      textareaRef={textareaRef}
                      value={activeDraft}
                      onValueChange={(value) => {
                        updateDraft(expandedThread.id, value);
                        noteTyping(expandedThread.id, value);
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          void deliver(expandedThread.id, activeDraft, "text");
                        }
                      }}
                      placeholder={composerPlaceholder}
                      ariaLabel={`Message ${expandedThread.title}`}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={activeSending || !activeDraft.trim()}
                    aria-label="Send message"
                    data-tooltip="Send message"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-lime text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed"
                  >
                    {activeSending ? (
                      <Loader2
                        className="size-[15px] animate-spin"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    ) : (
                      <Send
                        className="size-[15px]"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
            </>
          ) : null}
        </section>
      ) : null}

      {visibleDocked.map((view) => {
        if (view.kind === "list") {
          return (
            <ChatsDockBar
              key="list"
              unread={totalUnread}
              preview={chatsDockPreview}
              onExpand={() =>
                expandView({ kind: "list" }, { focusToggle: false })
              }
              onClose={(focusToggle) =>
                closeView({ kind: "list" }, focusToggle)
              }
            />
          );
        }
        const thread = threadById.get(view.threadId);
        if (!thread) return null;
        return (
          <DockBar
            key={`thread-${thread.id}`}
            thread={thread}
            preview={threadPreview(thread, messageState[thread.id]?.messages)}
            typing={typingByThread[thread.id] ?? []}
            unread={thread.unread}
            onExpand={(focusToggle) =>
              expandView(
                { kind: "thread", threadId: thread.id },
                { focusToggle },
              )
            }
            onClose={(focusToggle) =>
              closeView(
                { kind: "thread", threadId: thread.id },
                focusToggle,
              )
            }
          />
        );
      })}

      {effectiveExpanded === null && visibleDocked.length === 0 ? (
        <Launcher
          unread={totalUnread}
          onClick={handleLauncherClick}
          buttonRef={launcherRef}
        />
      ) : null}
    </div>
  );
}
