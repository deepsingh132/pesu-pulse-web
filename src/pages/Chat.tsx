import {
  ArrowLeft,
  BellRing,
  Check,
  CheckCheck,
  ChevronRight,
  Clock3,
  Flag,
  Inbox,
  Info,
  Loader2,
  MessageCircle,
  MessageCirclePlus,
  MoreHorizontal,
  Palette,
  Search,
  Send,
  ShieldCheck,
  ShieldOff,
  Trash2,
  TriangleAlert,
  UserX,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  ModalButton,
  Skeleton,
} from "../components/ui";
import {
  ChatGif,
  ChatGifButton,
  isDirectGifUrl,
} from "../components/ChatGif";
import { ChatText } from "../components/ChatText";
import { ChatEmojiPicker } from "../components/EmojiPicker";
import { FormattedChatInput } from "../components/FormattedChatInput";
import {
  ChatWallpaper,
  DEFAULT_CHAT_WALLPAPER,
} from "../components/ChatWallpaper";
import { ChatWallpaperSettings } from "../components/ChatWallpaperSettings";
import {
  QuotedChatReply,
  ReplyComposerBar,
  ReplyHoverButton,
  SwipeToReply,
} from "../components/ChatReply";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import {
  enableChatNotifications,
  notificationState,
  type NotificationState,
} from "../lib/chatNotifications";
import { initials, relativeTime } from "../lib/format";
import type {
  BlockedUser,
  ChatMessage,
  ChatReceipt,
  ChatReplyPreview,
  ChatThread,
  ChatWallpaper as ChatWallpaperConfig,
  CourseDirectoryPayload,
  SectionPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";
import { useDocumentVisible } from "../lib/useDocumentVisible";
import { useRealtime } from "../lib/useRealtime";
import { useLowData } from "../lib/lowData";
import { cx } from "../components/ui";

const POLL_MS = 3000;
const CHAT_PREFETCH_COUNT = 5;
const CHAT_MESSAGE_CACHE_TTL_MS = 5 * 60_000;

/** Merge by id so overlapping polls or a poll racing an optimistic send can
 *  never render the same message twice, while still refreshing fields such as
 *  the receipt state on messages that are already on screen. */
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
      ...(ownsDeletion
        ? { deleted: true, body: "", reply_to: null }
        : {}),
      ...(quoteDeletion && message.reply_to
        ? {
            reply_to: {
              ...message.reply_to,
              deleted: true,
              body: "",
            },
          }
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

interface ChatMessagesResponse {
  messages: ChatMessage[];
  typing: string[];
  receipts?: ChatReceipt[];
  deletions?: Array<{ id: number }>;
}

interface CachedChatMessages {
  messages: ChatMessage[];
  typing: string[];
  at: number;
}

const chatMessageCache = new Map<string, CachedChatMessages>();
const chatMessageRequests = new Map<string, Promise<ChatMessagesResponse>>();

function chatCacheKey(userId: number | undefined, threadId: number): string {
  return `${userId ?? 0}:${threadId}`;
}

function readCachedChatMessages(
  userId: number | undefined,
  threadId: number,
): CachedChatMessages | null {
  const key = chatCacheKey(userId, threadId);
  const entry = chatMessageCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > CHAT_MESSAGE_CACHE_TTL_MS) {
    chatMessageCache.delete(key);
    return null;
  }
  return entry;
}

function writeCachedChatMessages(
  userId: number | undefined,
  threadId: number,
  messages: ChatMessage[],
  typing: string[],
): void {
  const now = Date.now();
  for (const [key, entry] of chatMessageCache) {
    if (now - entry.at > CHAT_MESSAGE_CACHE_TTL_MS) {
      chatMessageCache.delete(key);
    }
  }
  chatMessageCache.set(chatCacheKey(userId, threadId), {
    messages,
    typing,
    at: now,
  });
}

function fetchChatMessagesPage(
  threadId: number,
  afterId: number,
  limit = 200,
): Promise<ChatMessagesResponse> {
  const key = `${threadId}:${afterId}:${limit}`;
  const existing = chatMessageRequests.get(key);
  if (existing) return existing;
  const request = api
    .get<ChatMessagesResponse>(
      `/chat/threads/${threadId}/messages?after_id=${afterId}&limit=${limit}`,
    )
    .finally(() => {
      if (chatMessageRequests.get(key) === request) {
        chatMessageRequests.delete(key);
      }
    });
  chatMessageRequests.set(key, request);
  return request;
}

function normalizeChatMessages(res: ChatMessagesResponse): {
  messages: ChatMessage[];
  typing: string[];
} {
  return {
    messages: applyDeletions(
      applyReceipts(mergeMessages([], res.messages ?? []), res.receipts),
      res.deletions,
    ),
    typing: res.typing ?? [],
  };
}

async function prefetchThreadMessages(
  userId: number | undefined,
  threadId: number,
): Promise<void> {
  if (readCachedChatMessages(userId, threadId)) return;
  try {
    const res = await fetchChatMessagesPage(threadId, 0, 200);
    const normalized = normalizeChatMessages(res);
    writeCachedChatMessages(
      userId,
      threadId,
      normalized.messages,
      normalized.typing,
    );
  } catch {
    /* best-effort background prefetch */
  }
}

function MessageTicks({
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
        <Clock3 className="size-3 text-on-primary/45" />
      </span>
    );
  }
  if (state === "sent") {
    return (
      <span role="img" aria-label={title} data-tooltip={title}>
        <Check className="size-3 text-on-primary/55" />
      </span>
    );
  }
  if (state === "delivered") {
    return (
      <span role="img" aria-label={title} data-tooltip={title}>
        <CheckCheck className="size-3 text-on-primary/55" />
      </span>
    );
  }
  return (
    <span role="img" aria-label={title} data-tooltip={title}>
      <CheckCheck className="size-3 text-[#075985] drop-shadow-[0_0_3px_rgba(124,199,255,0.9)]" />
    </span>
  );
}

type AvatarTone = "default" | "section" | "amber" | "sky" | "muted";
type TagTone = "lime" | "amber" | "sky" | "danger" | "muted";

function sectionAvatarLabel(title: string): string {
  const match = title.match(/\b(\d+[A-Za-z])\b/);
  if (match) return match[1].toUpperCase();
  return initials(title.replace(/section room/gi, "").trim() || title);
}

function threadAvatar(thread: ChatThread): {
  label: string;
  tone: AvatarTone;
} {
  if (thread.kind === "section") {
    return { label: sectionAvatarLabel(thread.title), tone: "section" };
  }
  if (thread.request_status === "pending" && !thread.requested_by_me) {
    return { label: initials(thread.title), tone: "amber" };
  }
  if (thread.blocked_by_me) {
    return { label: initials(thread.title), tone: "muted" };
  }
  return { label: initials(thread.title), tone: "default" };
}

function Avatar({
  photo,
  name,
  label,
  tone = "default",
  size = "md",
}: {
  photo: string | null;
  name: string;
  label?: string;
  tone?: AvatarTone;
  size?: "sm" | "md";
}) {
  const [broken, setBroken] = useState(false);
  const dims = size === "sm" ? "size-8 text-[10px]" : "size-9 text-[11px]";
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className={cx(
          "shrink-0 rounded-full border border-line object-cover",
          dims,
        )}
      />
    );
  }
  const tones: Record<AvatarTone, string> = {
    default: "bg-elevated text-sky",
    section: "bg-lime/15 text-lime",
    amber: "bg-amber/15 text-amber",
    sky: "bg-sky/15 text-sky",
    muted: "bg-elevated text-muted",
  };
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center rounded-full font-semibold",
        dims,
        tones[tone],
      )}
    >
      {label ?? initials(name)}
    </span>
  );
}

function MessageAvatar({ photo, name }: { photo: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className="size-6 shrink-0 rounded-full border border-line object-cover"
      />
    );
  }
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-elevated text-[9px] font-semibold text-sky">
      {initials(name)}
    </span>
  );
}

function Tag({
  tone,
  children,
  className,
}: {
  tone: TagTone;
  children: ReactNode;
  className?: string;
}) {
  const tones: Record<TagTone, string> = {
    lime: "bg-lime/15 text-lime",
    amber: "bg-amber/15 text-amber",
    sky: "bg-sky/15 text-sky",
    danger: "bg-danger/15 text-danger",
    muted: "bg-elevated text-muted",
  };
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[9px] font-semibold leading-none",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

function HeaderAction({
  icon,
  label,
  onClick,
  primary,
  className,
  hint,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  primary?: boolean;
  className?: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-tooltip={hint}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[11px] transition",
        primary
          ? "h-9 bg-lime font-semibold text-on-primary hover:bg-primary-hover md:h-8"
          : "h-8 border border-line bg-elevated font-medium text-ink hover:bg-elevated/70",
        className,
      )}
    >
      {icon}
      {label}
    </button>
  );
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

function shortAgo(iso: string | null | undefined): string {
  const date = toDate(iso);
  if (!date) return "";
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 60_000),
  );
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function elapsedAgo(iso: string | null | undefined): string {
  const date = toDate(iso);
  if (!date) return "just now";
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 60_000),
  );
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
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

function messagePreviewStamp(iso: string | null | undefined): string {
  const date = toDate(iso);
  if (!date) return "";
  const today = new Date();
  const day =
    date.toDateString() === today.toDateString()
      ? "Today"
      : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return `${day} · ${messageClock(iso)}`;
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
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

const AUTHOR_TONES = ["text-sky", "text-amber", "text-lime"];

function authorNameTone(name: string): string {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return AUTHOR_TONES[hash % AUTHOR_TONES.length];
}

function conversationStatusLine(thread: ChatThread): string {
  const base = thread.subtitle?.trim();
  if (thread.kind === "section") return base || "Everyone in your division";
  if (thread.request_status === "pending") {
    const label = thread.requested_by_me
      ? "Request sent"
      : thread.can_accept
        ? "Course-mate"
        : "Request pending";
    return base ? `${base} · ${label}` : label;
  }
  if (thread.blocked_by_me) return base ? `${base} · Blocked` : "Blocked";
  if (thread.online) return base ? `${base} · online` : "online";
  if (thread.last_seen_at) {
    const seen = relativeTime(thread.last_seen_at);
    return base ? `${base} · last seen ${seen}` : `last seen ${seen}`;
  }
  return base || "Direct message";
}

export function ChatPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { enabled: lowData } = useLowData();
  const visible = useDocumentVisible();
  const embedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("embed");
  const [params, setParams] = useSearchParams();
  const {
    data,
    loading,
    error,
    refetch: refetchThreads,
  } = useApi<{ threads: ChatThread[] }>("/chat/threads", {
    pollMs: 15_000,
  });
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesThreadId, setMessagesThreadId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ChatReplyPreview | null>(null);
  const [flashId, setFlashId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);
  const [reportTarget, setReportTarget] = useState<ChatMessage | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reporting, setReporting] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const [savingWallpaper, setSavingWallpaper] = useState(false);
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState<string[]>([]);
  const [notifyPermission, setNotifyPermission] =
    useState<NotificationState>(notificationState());
  const lastTypingSent = useRef(0);
  const pullRef = useRef<(() => void) | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [listTab, setListTab] = useState<"chats" | "requests">("chats");
  const [blockedOpen, setBlockedOpen] = useState(false);
  const [requestBusy, setRequestBusy] = useState<{
    id: number;
    action: "accept" | "decline" | "cancel";
  } | null>(null);
  const [blockBusy, setBlockBusy] = useState(false);
  const { data: wallpaperData, setData: setWallpaperData } =
    useApi<ChatWallpaperConfig>("/chat/wallpaper");
  const wallpaper = wallpaperData ?? DEFAULT_CHAT_WALLPAPER;
  const [declineTarget, setDeclineTarget] = useState<ChatThread | null>(null);
  const [blockConfirm, setBlockConfirm] = useState<{
    thread: ChatThread;
    blocking: boolean;
  } | null>(null);
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [messageQuery, setMessageQuery] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const { data: blockedData, refetch: refetchBlocks } = useApi<{
    users: BlockedUser[];
  }>(listTab === "requests" ? "/chat/blocks" : null);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastIdRef = useRef(0);

  useEffect(() => {
    setReplyTo(null);
    setDeleteTarget(null);
    setMessageSearchOpen(false);
    setMessageQuery("");
    setMoreOpen(false);
  }, [activeId]);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest("[data-chat-more-menu]")
      ) {
        return;
      }
      setMoreOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const wsConnected = useRealtime("chat", (event) => {
    const payload = event.data as {
      thread_id?: number;
      name?: string;
      user_id?: number;
    };
    if (event.type === "chat.message") {
      if (payload.thread_id === activeId) pullRef.current?.();
      void refetchThreads();
    } else if (
      event.type === "chat.typing" &&
      payload.thread_id === activeId &&
      payload.name
    ) {
      const name = payload.name;
      setTyping((previous) =>
        previous.includes(name) ? previous : [...previous, name],
      );
      window.setTimeout(() => {
        setTyping((previous) => previous.filter((item) => item !== name));
      }, 6500);
    } else if (event.type === "chat.presence") {
      void refetchThreads();
    }
  });

  // Presence heartbeat: 30 s while the tab is visible.
  useEffect(() => {
    if (!visible) return;
    const beat = () => void api.post("/chat/ping").catch(() => undefined);
    beat();
    const timer = window.setInterval(beat, 30_000);
    return () => window.clearInterval(timer);
  }, [visible]);

  const threads = (data?.threads ?? []).filter(
    (thread) => thread.kind !== "club",
  );
  const requests = threads.filter(
    (thread) => thread.kind === "dm" && thread.request_status === "pending",
  );
  const chats = threads.filter(
    (thread) => !(thread.kind === "dm" && thread.request_status === "pending"),
  );
  const visibleThreads = listTab === "requests" ? requests : chats;
  const active = threads.find((thread) => thread.id === activeId) ?? null;
  // Tolerate a web build reaching an older backend during a rolling deploy.
  const activeCanSend = active ? active.can_send !== false : false;
  const prefetchKey = chats
    .slice(0, CHAT_PREFETCH_COUNT)
    .map((thread) => thread.id)
    .join(",");
  // Show a prefetched snapshot synchronously before the effect copies it into
  // state, so opening a warm conversation never flashes a spinner.
  const cachedActiveMessages =
    activeId !== null && messagesThreadId !== activeId
      ? readCachedChatMessages(user?.id, activeId)
      : null;
  const displayedMessages =
    activeId !== null && messagesThreadId === activeId
      ? messages
      : cachedActiveMessages?.messages ?? [];
  const displayedTyping =
    activeId !== null && messagesThreadId === activeId
      ? typing
      : cachedActiveMessages?.typing ?? [];
  const messagesInitialLoading =
    activeId !== null &&
    messagesThreadId !== activeId &&
    cachedActiveMessages === null;

  useEffect(() => {
    if (chats.length === 0 && requests.length > 0) setListTab("requests");
    if (requests.length === 0 && chats.length > 0) setListTab("chats");
  }, [chats.length, requests.length]);

  useEffect(() => {
    if (active?.request_status === "pending") setListTab("requests");
  }, [active?.id, active?.request_status]);

  useEffect(() => {
    if (listTab === "requests" && activeId === null && requests.length > 0) {
      setActiveId(requests[0].id);
    }
  }, [listTab, activeId, requests]);

  // Warm the top conversations so switching between them is instant.
  useEffect(() => {
    if (!visible || lowData || !user?.id || !prefetchKey) return;
    const ids = prefetchKey.split(",").map(Number);
    let cancelled = false;
    void (async () => {
      for (const id of ids) {
        if (cancelled) return;
        await prefetchThreadMessages(user.id, id);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, lowData, user?.id, prefetchKey]);

  // ?dm=<user id> opens (or creates) a conversation with that student.
  useEffect(() => {
    const dm = params.get("dm");
    if (!dm) return;
    let cancelled = false;
    (async () => {
      try {
        const created = await api.post<{
          id: number;
          request_status?: "active" | "pending" | "declined";
        }>("/chat/threads", {
          user_id: Number(dm),
        });
        if (!cancelled) {
          setListTab(
            created.request_status === "pending" ? "requests" : "chats",
          );
          await refetchThreads(true);
          setActiveId(created.id);
          setMobileOpen(true);
        }
      } catch (err) {
        if (!cancelled) {
          toast.push(
            err instanceof ApiError ? err.message : "Could not open that chat",
            "error",
          );
        }
      } finally {
        const next = new URLSearchParams(params);
        next.delete("dm");
        setParams(next, { replace: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params, refetchThreads, setParams, toast]);

  // ?compose=1 opens the new-message picker (used by the mini chat list).
  useEffect(() => {
    if (params.get("compose") !== "1") return;
    setPickerOpen(true);
    const next = new URLSearchParams(params);
    next.delete("compose");
    setParams(next, { replace: true });
  }, [params, setParams]);

  // First conversation by default; pending requests stay in their own tab.
  useEffect(() => {
    if (activeId === null && chats.length > 0) {
      setActiveId(chats[0].id);
    }
  }, [chats, activeId]);

  // Deep link: /chat?thread=<id> opens that conversation once threads load.
  // Runs after the default-selection effect so it wins on initial mount.
  useEffect(() => {
    const threadParam = params.get("thread");
    if (!threadParam || !data?.threads) return;
    const id = Number(threadParam);
    if (Number.isFinite(id) && threads.some((thread) => thread.id === id)) {
      setActiveId(id);
      setMobileOpen(true);
    }
    const next = new URLSearchParams(params);
    next.delete("thread");
    setParams(next, { replace: true });
  }, [data, params, setParams, threads]);

  // Keep the message pane pinned to the newest message without moving the page.
  useEffect(() => {
    const container = messagesRef.current;
    if (!container) return;
    if (messageSearchOpen && messageQuery.trim()) return;
    const frame = window.requestAnimationFrame(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeId, messages, mobileOpen, messageSearchOpen, messageQuery]);

  // Poll messages for the open conversation. Prefetched snapshots render
  // immediately, then a quiet background pull catches up new messages/ticks.
  useEffect(() => {
    if (activeId === null) return;
    const threadId = activeId;
    let cancelled = false;
    let inFlight = false;
    let timer: number | undefined;
    const cached = readCachedChatMessages(user?.id, threadId);
    if (cached) {
      setMessages(cached.messages);
      setTyping(cached.typing);
      lastIdRef.current = cached.messages.reduce(
        (max, message) => Math.max(max, message.id),
        0,
      );
      setMessagesThreadId(threadId);
    } else {
      setMessages([]);
      setTyping([]);
      lastIdRef.current = 0;
      setMessagesThreadId(null);
    }

    async function pull(first = false) {
      if (inFlight || cancelled) return;
      inFlight = true;
      try {
        const res = await fetchChatMessagesPage(
          threadId,
          first ? 0 : lastIdRef.current,
          200,
        );
        if (cancelled) return;
        setTyping(res.typing ?? []);
        const batch = res.messages ?? [];
        if (batch.length > 0) {
          lastIdRef.current = Math.max(
            lastIdRef.current,
            ...batch.map((message) => message.id),
          );
        }
        if (first) {
          setMessages(normalizeChatMessages(res).messages);
          setMessagesThreadId(threadId);
        } else if (
          batch.length > 0 ||
          res.receipts?.length ||
          res.deletions?.length
        ) {
          setMessages((prev) =>
            applyDeletions(
              applyReceipts(mergeMessages(prev, batch), res.receipts),
              res.deletions,
            ),
          );
        }
        void api
          .post(`/chat/threads/${threadId}/read`)
          .catch(() => undefined);
      } catch {
        /* keep the last good state */
        if (first && !cancelled) setMessagesThreadId(threadId);
      } finally {
        inFlight = false;
      }
    }

    // Poll only after the first page has landed, so a slow cold request cannot
    // be fetched twice in parallel. WebSocket events trigger immediate pulls;
    // the interval is only a fallback (and low-data mode backs off further).
    if (!visible) {
      return () => {
        cancelled = true;
        pullRef.current = null;
      };
    }
    pullRef.current = () => void pull(false);
    const pollMs = lowData ? 15_000 : wsConnected ? 15_000 : POLL_MS;
    const initialPull = cached ? pull(false) : pull(true);
    void initialPull.then(() => {
      if (!cancelled) timer = window.setInterval(() => void pull(false), pollMs);
    });
    return () => {
      cancelled = true;
      pullRef.current = null;
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [activeId, lowData, visible, wsConnected]);

  useEffect(() => {
    if (activeId === null || messagesThreadId !== activeId) return;
    writeCachedChatMessages(user?.id, activeId, messages, typing);
  }, [activeId, messages, typing, messagesThreadId, user?.id]);

  async function enableAlerts() {
    const result = await enableChatNotifications();
    setNotifyPermission(result);
    if (result === "granted") {
      toast.push("Message notifications enabled", "success");
    } else if (result === "denied") {
      toast.push("Notifications are blocked in your browser settings", "error");
    }
  }

  async function acceptRequest(target?: ChatThread | null) {
    const thread = target ?? active;
    if (!thread) return;
    setRequestBusy({ id: thread.id, action: "accept" });
    try {
      await api.post(`/chat/threads/${thread.id}/accept`);
      await refetchThreads(true);
      setListTab("chats");
      toast.push("Chat request accepted", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not accept the request",
        "error",
      );
    } finally {
      setRequestBusy(null);
    }
  }

  async function performDecline() {
    const thread = declineTarget ?? active;
    if (!thread) return;
    setRequestBusy({ id: thread.id, action: "decline" });
    try {
      await api.post(`/chat/threads/${thread.id}/decline`);
      setDeclineTarget(null);
      if (activeId === thread.id) {
        setActiveId(null);
        setMobileOpen(false);
      }
      await refetchThreads(true);
      toast.push("Chat request declined", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not decline the request",
        "error",
      );
    } finally {
      setRequestBusy(null);
    }
  }

  async function cancelRequest(thread: ChatThread) {
    setRequestBusy({ id: thread.id, action: "cancel" });
    try {
      await api.post(`/chat/threads/${thread.id}/decline`);
      await refetchThreads(true);
      toast.push("Chat request cancelled", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not cancel the request",
        "error",
      );
    } finally {
      setRequestBusy(null);
    }
  }

  function toggleBlock() {
    if (!active || active.kind !== "dm" || !active.peer_id) return;
    setBlockConfirm({
      thread: active,
      blocking: !active.blocked_by_me,
    });
  }

  async function performBlock() {
    if (!blockConfirm) return;
    const { thread, blocking } = blockConfirm;
    if (!thread.peer_id) return;
    setBlockBusy(true);
    try {
      if (blocking) {
        await api.post(`/chat/blocks/${thread.peer_id}`);
      } else {
        await api.del(`/chat/blocks/${thread.peer_id}`);
      }
      if (blocking && thread.request_status === "pending") {
        setActiveId(null);
        setMobileOpen(false);
      }
      setBlockConfirm(null);
      await refetchThreads(true);
      void refetchBlocks(true);
      toast.push(blocking ? "Student blocked" : "Student unblocked", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not update the block",
        "error",
      );
    } finally {
      setBlockBusy(false);
    }
  }

  async function saveWallpaper(next: ChatWallpaperConfig) {
    setSavingWallpaper(true);
    try {
      const saved = await api.patch<ChatWallpaperConfig>(
        "/chat/wallpaper",
        next,
      );
      setWallpaperData(saved);
      setWallpaperOpen(false);
      toast.push("Chat wallpaper saved", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not save the wallpaper",
        "error",
      );
    } finally {
      setSavingWallpaper(false);
    }
  }

  function canDeleteMessage(message: ChatMessage): boolean {
    if (!message.is_mine || message.deleted || message.id < 1) return false;
    if (!message.created_at) return false;
    return (
      now - new Date(message.created_at).getTime() <
      24 * 60 * 60 * 1000
    );
  }

  async function submitReport() {
    if (!reportTarget || reporting) return;
    const reason = reportReason.trim();
    if (!reason) return;
    setReporting(true);
    try {
      const result = await api.post<{ already_reported: boolean }>(
        `/chat/messages/${reportTarget.id}/report`,
        { reason },
      );
      toast.push(
        result.already_reported
          ? "You already reported this message."
          : "Report sent to moderators.",
        "success",
      );
      setReportTarget(null);
      setReportReason("");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not report message",
        "error",
      );
    } finally {
      setReporting(false);
    }
  }

  const mutedUntil = user?.chat_muted_until
    ? new Date(user.chat_muted_until)
    : null;
  const isChatMuted = Boolean(mutedUntil && mutedUntil.getTime() > now);

  async function removeMessage() {
    if (!deleteTarget || activeId === null) return;
    setDeletingMessage(true);
    try {
      await api.del(
        `/chat/threads/${activeId}/messages/${deleteTarget.id}`,
      );
      setMessages((prev) =>
        prev.map((message) => {
          if (message.id === deleteTarget.id) {
            return {
              ...message,
              deleted: true,
              body: "",
              reply_to: null,
            };
          }
          if (message.reply_to?.id === deleteTarget.id) {
            return {
              ...message,
              reply_to: { ...message.reply_to, deleted: true, body: "" },
            };
          }
          return message;
        }),
      );
      if (replyTo?.id === deleteTarget.id) setReplyTo(null);
      setDeleteTarget(null);
      toast.push("Message deleted", "success");
      void refetchThreads(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not delete the message",
        "error",
      );
    } finally {
      setDeletingMessage(false);
    }
  }

  function startReply(message: ChatMessage) {
    if (message.id < 1 || message.deleted || !activeCanSend) return;
    setReplyTo({
      id: message.id,
      body: message.body,
      kind: message.kind,
      deleted: false,
      author_id: message.author_id,
      author_name: message.is_mine ? "You" : message.author_name,
      is_mine: message.is_mine,
    });
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function jumpToMessage(id: number) {
    const node = document.getElementById(`chat-message-${id}`);
    const container = messagesRef.current;
    if (!node) return;
    if (container) {
      const containerRect = container.getBoundingClientRect();
      const nodeRect = node.getBoundingClientRect();
      container.scrollTo({
        top:
          container.scrollTop +
          nodeRect.top -
          containerRect.top -
          container.clientHeight / 2 +
          nodeRect.height / 2,
        behavior: "smooth",
      });
    }
    setFlashId(id);
    window.setTimeout(() => {
      setFlashId((current) => (current === id ? null : current));
    }, 1500);
  }

  async function deliver(
    bodyText: string,
    kind: "text" | "gif",
  ): Promise<boolean> {
    const body = bodyText.trim();
    if (!body || activeId === null || sending || !activeCanSend) return false;
    const resolvedKind =
      kind === "text" && isDirectGifUrl(body) ? "gif" : kind;
    const replyingTo = replyTo;
    setSending(true);
    const optimistic: ChatMessage = {
      id: -Date.now(),
      body,
      kind: resolvedKind,
      deleted: false,
      author_id: -1,
      author_name: "You",
      created_at: new Date().toISOString(),
      is_mine: true,
      reply_to: replyingTo,
      receipt: "sending",
    };
    setMessages((prev) => [...prev, optimistic]);
    if (kind === "text") setDraft("");
    setReplyTo(null);
    try {
      const saved = await api.post<ChatMessage>(
        `/chat/threads/${activeId}/messages`,
        { body, kind: resolvedKind, reply_to_id: replyingTo?.id ?? null },
      );
      setMessages((prev) =>
        mergeMessages(
          prev.filter((message) => message.id !== optimistic.id),
          [saved],
        ),
      );
      lastIdRef.current = Math.max(lastIdRef.current, saved.id);
      void refetchThreads(true);
      return true;
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      if (kind === "text") setDraft(body);
      setReplyTo(replyingTo);
      toast.push(err instanceof ApiError ? err.message : "Could not send", "error");
      return false;
    } finally {
      setSending(false);
    }
  }

  function send() {
    void deliver(draft, "text");
  }

  async function sendGif(url: string): Promise<boolean> {
    return deliver(url, "gif");
  }

  const sectionRoom = useMemo(() => threads.find((t) => t.kind === "section"), [threads]);

  function selectListTab(tab: "chats" | "requests") {
    setListTab(tab);
    if (tab === "requests" && requests.length > 0) {
      if (!active || active.request_status !== "pending") {
        setActiveId(requests[0].id);
      }
    } else if (tab === "chats" && chats.length > 0) {
      if (!active || (active.kind === "dm" && active.request_status === "pending")) {
        setActiveId(chats[0].id);
      }
    }
  }

  const searchTerm = messageQuery.trim().toLowerCase();
  const filteredMessages = searchTerm
    ? displayedMessages.filter((message) => {
        const haystack = `${message.author_name} ${
          message.deleted ? "this message was deleted" : message.body
        }`.toLowerCase();
        return haystack.includes(searchTerm);
      })
    : displayedMessages;
  const activeAvatar = active ? threadAvatar(active) : null;
  const sectionLabel =
    active?.kind === "section"
      ? active.title
          .replace(/\s*·\s*Section room$/i, "")
          .replace(/\s+room$/i, "")
          .trim() || active.title
      : active?.title ?? "";
  const incomingRequests = requests.filter((thread) => !thread.requested_by_me);
  const sentRequests = requests.filter((thread) => thread.requested_by_me);
  const blockedCount = blockedData?.users?.length ?? 0;
  const requestBusyOn = (
    threadId: number,
    action: "accept" | "decline" | "cancel",
  ) => requestBusy?.id === threadId && requestBusy.action === action;

  const renderConversationHeader = (mobile: boolean) => {
    if (!active || !activeAvatar) return null;
    const iconButton =
      "flex size-8 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-muted transition hover:bg-elevated hover:text-ink disabled:opacity-50";
    const badge =
      active.kind === "section" ? (
        <Tag tone="lime" className="uppercase md:normal-case">
          section
        </Tag>
      ) : active.request_status === "pending" ? (
        <Tag
          tone={active.requested_by_me ? "sky" : "amber"}
          className="uppercase md:normal-case"
        >
          {active.requested_by_me ? "sent" : "request"}
        </Tag>
      ) : active.blocked_by_me ? (
        <Tag tone="danger" className="uppercase md:normal-case">
          blocked
        </Tag>
      ) : null;
    const actions = (
      <div
        className="relative flex shrink-0 items-center gap-1.5"
        data-chat-more-menu
      >
        {active.kind === "section" ? (
          <>
            {!mobile ? (
              <button
                type="button"
                onClick={() => setMessageSearchOpen((value) => !value)}
                aria-label="Search in conversation"
                data-tooltip="Search messages"
                className={cx(
                  iconButton,
                  messageSearchOpen && "border-lime/40 bg-lime/10 text-lime",
                )}
              >
                <Search className="size-4" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setMoreOpen((value) => !value)}
              aria-label="Conversation options"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              data-tooltip="More options"
              className={iconButton}
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </button>
            {moreOpen ? (
              <div
                role="menu"
                aria-label="Conversation options"
                className="absolute right-0 top-full z-40 mt-1 w-48 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    setMessageSearchOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] font-medium text-muted transition hover:bg-elevated hover:text-ink"
                >
                  <Search className="size-3.5" aria-hidden="true" />
                  Search messages
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    setWallpaperOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] font-medium text-muted transition hover:bg-elevated hover:text-ink"
                >
                  <Palette className="size-3.5" aria-hidden="true" />
                  Wallpaper
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    setBlockedOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] font-medium text-muted transition hover:bg-elevated hover:text-ink"
                >
                  <UserX className="size-3.5" aria-hidden="true" />
                  Blocked students
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            onClick={() => void toggleBlock()}
            disabled={blockBusy}
            data-tooltip={
              active.blocked_by_me
                ? `Unblock ${active.title}`
                : `Block ${active.title}`
            }
            aria-label={
              active.blocked_by_me
                ? `Unblock ${active.title}`
                : `Block ${active.title}`
            }
            className={cx(
              iconButton,
              active.blocked_by_me && "text-danger hover:text-danger",
            )}
          >
            {active.blocked_by_me ? (
              <ShieldCheck className="size-4" aria-hidden="true" />
            ) : (
              <ShieldOff className="size-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    );

    if (mobile) {
      return (
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Back to conversations"
            className={iconButton}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
          <Avatar
            photo={active.photo}
            name={active.title}
            label={activeAvatar.label}
            tone={activeAvatar.tone}
          />
          <div className="min-w-0 flex-1">
            <p className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-[13px] font-semibold leading-4 text-ink">
                {active.title}
              </span>
              {badge}
            </p>
            <p className="mt-0.5 truncate text-[10px] text-dim">
              {conversationStatusLine(active)}
            </p>
          </div>
          {actions}
        </div>
      );
    }

    return (
      <div className="hidden shrink-0 items-center gap-3 border-b border-line/70 px-4 py-3 md:flex">
        <Avatar
          photo={active.photo}
          name={active.title}
          label={activeAvatar.label}
          tone={activeAvatar.tone}
        />
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold leading-4 text-ink">
              {active.title}
            </span>
            {badge}
          </p>
          <p className="mt-0.5 truncate text-[10px] text-dim">
            {conversationStatusLine(active)}
          </p>
        </div>
        {actions}
      </div>
    );
  };

  return (
    <div
      className={cx(
        "flex min-h-0 flex-col overflow-hidden",
        embedded
          ? "h-[calc(100dvh-8rem)] gap-3"
          : "h-[calc(100dvh-8.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] gap-2.5 max-md:-mt-3 md:h-[calc(100dvh-13.5rem)] md:gap-3.5 lg:h-[calc(100dvh-4.25rem)] lg:-mb-9",
      )}
    >
      {embedded ? (
        <Link
          to="/section?embed=1"
          className="inline-flex items-center gap-1 text-xs text-sky hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to section
        </Link>
      ) : null}

      <header
        className={cx(
          "shrink-0 flex-col gap-3 md:flex md:flex-row md:items-center md:justify-between md:gap-3",
          mobileOpen || listTab === "requests" ? "hidden md:flex" : "flex",
        )}
      >
        <div className="flex min-w-0 items-start justify-between gap-3 md:flex-1 md:items-center">
          <div className="min-w-0">
            <h1 className="text-[26px] font-semibold leading-7 tracking-tight text-ink">
              Chat
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              <span className="md:hidden">
                Section room, course-mates and DMs — private to your account.
              </span>
              <span className="hidden md:inline">
                Section room, course-mates and direct messages — private to your
                account.
              </span>
            </p>
          </div>
          <HeaderAction
            primary
            className="md:hidden"
            icon={<MessageCirclePlus className="size-4" aria-hidden="true" />}
            label="New message"
            onClick={() => setPickerOpen(true)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 md:hidden">
          <HeaderAction
            icon={<BellRing className="size-3.5" aria-hidden="true" />}
            label="Alerts"
            hint={
              notifyPermission === "granted"
                ? "Message notifications are enabled"
                : notifyPermission === "denied"
                  ? "Notifications are blocked in your browser settings"
                  : "Enable message notifications"
            }
            onClick={() => void enableAlerts()}
          />
          <HeaderAction
            icon={<Palette className="size-3.5" aria-hidden="true" />}
            label="Wallpaper"
            onClick={() => setWallpaperOpen(true)}
          />
          <HeaderAction
            icon={<UserX className="size-3.5" aria-hidden="true" />}
            label="Blocked"
            onClick={() => setBlockedOpen(true)}
          />
        </div>
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <HeaderAction
            icon={<BellRing className="size-3.5" aria-hidden="true" />}
            label="Alerts"
            hint={
              notifyPermission === "granted"
                ? "Message notifications are enabled"
                : notifyPermission === "denied"
                  ? "Notifications are blocked in your browser settings"
                  : "Enable message notifications"
            }
            onClick={() => void enableAlerts()}
          />
          <HeaderAction
            icon={<Palette className="size-3.5" aria-hidden="true" />}
            label="Wallpaper"
            onClick={() => setWallpaperOpen(true)}
          />
          <HeaderAction
            icon={<UserX className="size-3.5" aria-hidden="true" />}
            label="Blocked"
            onClick={() => setBlockedOpen(true)}
          />
          <HeaderAction
            primary
            icon={<MessageCirclePlus className="size-3.5" aria-hidden="true" />}
            label="New message"
            onClick={() => setPickerOpen(true)}
          />
        </div>
      </header>

      {error && !data ? (
        <Card>
          <ErrorState
            title="Could not load conversations"
            body={error}
            onRetry={() => void refetchThreads()}
          />
        </Card>
      ) : null}

      {/* Mobile requests screen */}
      <div
        className={cx(
          "min-h-0 flex-1 overflow-y-auto md:hidden",
          listTab === "requests" && !mobileOpen ? "block" : "hidden",
        )}
      >
        <div className="flex flex-col gap-3 pb-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-1">
              <button
                type="button"
                onClick={() => selectListTab("chats")}
                aria-label="Back to chats"
                className="-ml-1 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-elevated hover:text-ink"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h2 className="text-[26px] font-semibold leading-7 tracking-tight text-ink">
                  Requests
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  People who want to message you — accept to reply, or decline to
                  remove.
                </p>
              </div>
            </div>
            {requests.length > 0 ? (
              <span className="mt-1 shrink-0 rounded-full bg-amber/15 px-2.5 py-1 text-[10px] font-semibold leading-none text-amber">
                {requests.length} pending
              </span>
            ) : null}
          </div>

          {loading && !data ? (
            <>
              <Skeleton className="h-48 w-full rounded-2xl" />
              <Skeleton className="h-36 w-full rounded-2xl" />
            </>
          ) : requests.length === 0 ? (
            <Card>
              <EmptyState
                title="No chat requests"
                body="When someone new wants to message you, their request appears here."
              />
            </Card>
          ) : (
            <>
              {incomingRequests.map((thread) => {
                const avatar = threadAvatar(thread);
                return (
                  <Card key={thread.id} className="rounded-2xl p-0">
                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        <Avatar
                          photo={thread.photo}
                          name={thread.title}
                          label={avatar.label}
                          tone={avatar.tone}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold leading-4 text-ink">
                            {thread.title}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-dim">
                            {thread.subtitle ? `${thread.subtitle} · ` : ""}
                            Wants to message you
                          </p>
                        </div>
                        <span className="shrink-0 text-[10px] text-dim">
                          {shortAgo(thread.last_message_at)}
                        </span>
                      </div>
                      <div className="mt-3 rounded-xl border border-line/70 bg-elevated px-3 py-2.5">
                        <p className="whitespace-pre-wrap break-words text-[12px] leading-relaxed text-ink">
                          {thread.last_message || "No introductory message yet."}
                        </p>
                        <p className="mt-1.5 text-[9px] text-dim">
                          Introductory message
                          {thread.last_message_at
                            ? ` · ${messageClock(thread.last_message_at)}`
                            : ""}
                        </p>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setDeclineTarget(thread)}
                          loading={requestBusyOn(thread.id, "decline")}
                        >
                          <X className="size-3.5" aria-hidden="true" />
                          Decline
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => void acceptRequest(thread)}
                          loading={requestBusyOn(thread.id, "accept")}
                        >
                          <Check className="size-3.5" aria-hidden="true" />
                          Accept
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}

              {sentRequests.map((thread) => {
                const avatar = threadAvatar(thread);
                const firstName = thread.title.split(" ")[0] || "them";
                const subtitle = [
                  thread.subtitle,
                  thread.last_message_at
                    ? `Request sent ${elapsedAgo(thread.last_message_at)}`
                    : "Request sent",
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <Card key={thread.id} className="rounded-2xl p-0">
                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        <Avatar
                          photo={thread.photo}
                          name={thread.title}
                          label={avatar.label}
                          tone={avatar.tone}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate text-[13px] font-semibold leading-4 text-ink">
                              {thread.title}
                            </span>
                            <Tag tone="sky" className="normal-case">
                              sent
                            </Tag>
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-dim">
                            {subtitle}
                          </p>
                        </div>
                      </div>
                      {thread.last_message ? (
                        <p className="mt-3 text-[11px] leading-relaxed text-muted">
                          {thread.last_message}
                        </p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] text-dim">
                          Waiting for {firstName} to accept
                        </p>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void cancelRequest(thread)}
                          loading={requestBusyOn(thread.id, "cancel")}
                        >
                          Cancel request
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </>
          )}

          <button
            type="button"
            onClick={() => setBlockedOpen(true)}
            className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left transition hover:bg-elevated/40"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-elevated text-muted">
              <ShieldOff className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold leading-4 text-ink">
                Blocked students
              </span>
              <span className="mt-0.5 block text-[10px] text-dim">
                {blockedData
                  ? blockedCount === 0
                    ? "No one is blocked"
                    : `${blockedCount} ${
                        blockedCount === 1 ? "student can't" : "students can't"
                      } message you`
                  : "Manage blocked students"}
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-dim" aria-hidden="true" />
          </button>

          <p className="px-0.5 text-[10px] leading-relaxed text-dim">
            Requests expire after you decline. You can start a new conversation
            later.
          </p>
        </div>
      </div>

      <div
        className={cx(
          "min-h-0 flex-1 grid-cols-1 gap-4 md:grid md:grid-cols-[270px_minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)]",
          mobileOpen || listTab !== "requests" ? "grid" : "hidden",
        )}
      >
        {/* thread list */}
        <div
          className={cx(
            "flex min-h-0 flex-col gap-2",
            mobileOpen ? "hidden md:flex" : "flex",
          )}
        >
          <Card className="flex min-h-0 flex-col overflow-hidden rounded-2xl p-0 md:flex-1">
            <div
              role="tablist"
              aria-label="Conversation lists"
              className="flex shrink-0 items-center gap-1 border-b border-line/60 p-2.5"
            >
              {(
                [
                  ["chats", "Chats", chats.length],
                  ["requests", "Requests", requests.length],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={listTab === key}
                  onClick={() => selectListTab(key)}
                  className={cx(
                    "flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2 text-xs font-medium transition",
                    listTab === key
                      ? "border-line/60 bg-elevated text-ink"
                      : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  {key === "requests" ? (
                    <Inbox className="size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <MessageCircle
                      className="size-4 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{label}</span>
                  {count > 0 ? (
                    <span
                      className={cx(
                        "inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none",
                        key === "requests"
                          ? "bg-amber/15 text-amber"
                          : "bg-lime text-on-primary",
                      )}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            <div
              aria-label="Conversations"
              className="min-h-0 overflow-y-auto md:flex-1"
            >
              {loading && !data ? (
                <div className="space-y-2 p-3">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : visibleThreads.length === 0 ? (
                <EmptyState
                  title={
                    listTab === "requests"
                      ? "No chat requests"
                      : "No conversations yet"
                  }
                  body={
                    listTab === "requests"
                      ? "When someone new wants to message you, their request appears here."
                      : "Link your PESU account to get your section room, or start a direct message."
                  }
                />
              ) : (
                <div className="divide-y divide-line/50">
                  {visibleThreads.map((thread) => {
                    const avatar = threadAvatar(thread);
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => {
                          setActiveId(thread.id);
                          setMobileOpen(true);
                        }}
                        className={cx(
                          "flex w-full items-center gap-3 px-4 py-3.5 text-left transition",
                          thread.id === activeId
                            ? "bg-elevated"
                            : "hover:bg-elevated/40",
                        )}
                      >
                        <Avatar
                          photo={thread.photo}
                          name={thread.title}
                          label={avatar.label}
                          tone={avatar.tone}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate text-[13px] font-semibold leading-4 text-ink">
                              {thread.title}
                            </span>
                            {thread.kind === "section" ? (
                              <Tag
                                tone="lime"
                                className="uppercase tracking-[0.06em]"
                              >
                                room
                              </Tag>
                            ) : thread.request_status === "pending" ? (
                              <Tag
                                tone={
                                  thread.requested_by_me ? "sky" : "amber"
                                }
                                className="uppercase tracking-[0.06em]"
                              >
                                {thread.requested_by_me ? "sent" : "request"}
                              </Tag>
                            ) : thread.blocked_by_me ? (
                              <Tag
                                tone="danger"
                                className="uppercase tracking-[0.06em]"
                              >
                                blocked
                              </Tag>
                            ) : thread.online ? (
                              <span
                                role="img"
                                aria-label="Online"
                                data-tooltip="Online"
                                className="size-1.5 shrink-0 rounded-full bg-lime"
                              />
                            ) : null}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted">
                            {thread.request_status === "pending"
                              ? thread.requested_by_me
                                ? `Request sent${
                                    thread.last_message
                                      ? ` · ${thread.last_message}`
                                      : ""
                                  }`
                                : `Wants to message you${
                                    thread.last_message
                                      ? ` · ${thread.last_message}`
                                      : ""
                                  }`
                              : thread.blocked_by_me
                                ? "Blocked · open to unblock"
                                : thread.last_message ||
                                  thread.subtitle ||
                                  "No messages yet"}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
                          <span className="text-[9px] leading-none text-dim">
                            {shortAgo(thread.last_message_at)}
                          </span>
                          {thread.unread > 0 ? (
                            <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-lime px-1 text-[9px] font-bold leading-none text-on-primary">
                              {thread.unread}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="hidden shrink-0 items-center gap-2 border-t border-line/60 px-4 py-3 text-[10px] text-dim md:flex">
              <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
              New DMs start as requests
            </div>
          </Card>
          <p className="shrink-0 px-0.5 text-[10px] leading-relaxed text-dim md:hidden">
            New DMs start as requests. Block anyone from the header above.
          </p>
        </div>

        {/* conversation */}
        <div
          className={cx(
            "flex min-h-0 flex-col gap-2",
            mobileOpen ? "flex" : "hidden md:flex",
          )}
        >
          {active ? (
            <div className="flex shrink-0 items-center md:hidden">
              {renderConversationHeader(true)}
            </div>
          ) : null}

          <Card className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl p-0">
            {active ? (
              <>
                {renderConversationHeader(false)}

                {active.request_status === "pending" ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-amber/20 bg-amber/[0.06] px-4 py-2.5 sm:flex-nowrap">
                    <Inbox
                      className="size-4 shrink-0 text-amber"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold leading-4 text-ink">
                        {active.can_accept
                          ? `${active.title} wants to message you`
                          : activeCanSend
                            ? "Start the chat request"
                            : "Chat request sent"}
                      </p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-muted">
                        {active.can_accept
                          ? "Accept to reply, or decline to remove this request."
                          : activeCanSend
                            ? "Write your first message. They will see it as a chat request."
                            : `You can reply once ${active.title} accepts.`}
                      </p>
                    </div>
                    {active.can_accept ? (
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="flex-1 sm:flex-none"
                          onClick={() => setDeclineTarget(active)}
                          loading={requestBusyOn(active.id, "decline")}
                        >
                          <X className="size-3.5" aria-hidden="true" />
                          Decline
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1 sm:flex-none"
                          onClick={() => void acceptRequest(active)}
                          loading={requestBusyOn(active.id, "accept")}
                        >
                          <Check className="size-3.5" aria-hidden="true" />
                          Accept
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : active.blocked_by_me ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-danger/20 bg-danger/[0.06] px-4 py-2.5 sm:flex-nowrap">
                    <ShieldOff
                      className="size-4 shrink-0 text-danger"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold leading-4 text-ink">
                        You blocked {active.title}
                      </p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-muted">
                        They can no longer message you. Unblock to chat again.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void toggleBlock()}
                      loading={blockBusy}
                    >
                      <ShieldCheck className="size-3.5" aria-hidden="true" />
                      Unblock
                    </Button>
                  </div>
                ) : null}

                {messageSearchOpen ? (
                  <div className="flex shrink-0 items-center gap-2 border-b border-line/70 bg-surface px-3 py-2 sm:px-4">
                    <div className="relative min-w-0 flex-1">
                      <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim"
                        aria-hidden="true"
                      />
                      <input
                        autoFocus
                        value={messageQuery}
                        onChange={(event) => setMessageQuery(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            event.preventDefault();
                            setMessageSearchOpen(false);
                            setMessageQuery("");
                          }
                        }}
                        aria-label="Search messages"
                        placeholder="Search messages"
                        className="w-full rounded-lg border border-line bg-elevated py-1.5 pl-8 pr-3 text-xs text-ink outline-none placeholder:text-dim focus:border-lime/50"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMessageSearchOpen(false);
                        setMessageQuery("");
                      }}
                      aria-label="Close message search"
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-elevated hover:text-ink"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}

                <div className="relative min-h-0 flex-1 overflow-hidden">
                  <ChatWallpaper wallpaper={wallpaper} />
                  <div
                    ref={messagesRef}
                    aria-label="Messages"
                    className="relative z-10 h-full overflow-y-auto px-3 py-2.5 sm:px-4 sm:py-4"
                  >
                    {messagesInitialLoading ? (
                      <div
                        role="status"
                        aria-label="Loading messages"
                        className="flex h-full items-center justify-center py-10"
                      >
                        <Loader2
                          className="size-5 animate-spin text-lime"
                          aria-hidden="true"
                        />
                        <span className="sr-only">Loading messages…</span>
                      </div>
                    ) : displayedMessages.length === 0 ? (
                      <p className="py-10 text-center text-xs text-dim">
                        No messages yet. Say hi.
                      </p>
                    ) : filteredMessages.length === 0 ? (
                      <p className="py-10 text-center text-xs text-dim">
                        No messages match that search.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {filteredMessages.map((message, index) => {
                          const previous =
                            index > 0 ? filteredMessages[index - 1] : null;
                          const key = dayKey(message.created_at);
                          const showDay =
                            key !== "" &&
                            key !== dayKey(previous?.created_at);
                          return (
                            <div key={message.id} className="space-y-2">
                              {showDay ? (
                                <div className="flex justify-center">
                                  <span className="rounded-full bg-elevated px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                                    {dayLabel(message.created_at)}
                                  </span>
                                </div>
                              ) : null}
                              <div
                                id={`chat-message-${message.id}`}
                                className={cx(
                                  "flex items-end gap-2",
                                  message.is_mine
                                    ? "justify-end"
                                    : "justify-start",
                                )}
                              >
                                {!message.is_mine ? (
                                  <MessageAvatar
                                    photo={
                                      message.author_photo ??
                                      (active.kind === "dm"
                                        ? active.photo
                                        : null)
                                    }
                                    name={message.author_name}
                                  />
                                ) : null}
                                <div className="group relative min-w-0 max-w-[min(78%,360px)]">
                                  {activeCanSend && !message.deleted ? (
                                    <ReplyHoverButton
                                      mine={message.is_mine}
                                      label={`Reply to ${
                                        message.is_mine
                                          ? "your message"
                                          : message.author_name
                                      }`}
                                      onClick={() => startReply(message)}
                                    />
                                  ) : null}
                                  <SwipeToReply
                                    onReply={() => startReply(message)}
                                    disabled={!activeCanSend || message.deleted}
                                  >
                                    <div
                                      className={cx(
                                        "rounded-2xl px-3 py-2 transition-shadow md:px-3.5 md:py-2.5",
                                        message.is_mine
                                          ? "rounded-br-md bg-lime text-on-primary"
                                          : "rounded-bl-md border border-line/70 bg-elevated text-ink",
                                        flashId === message.id &&
                                          "ring-2 ring-sky/60 ring-offset-2 ring-offset-base",
                                      )}
                                    >
                                      {message.reply_to ? (
                                        <QuotedChatReply
                                          reply={message.reply_to}
                                          mine={message.is_mine}
                                          onJump={() =>
                                            jumpToMessage(message.reply_to!.id)
                                          }
                                        />
                                      ) : null}
                                      {!message.is_mine ? (
                                        <p
                                          className={cx(
                                            "mb-0.5 text-[10px] font-semibold leading-4 md:text-[11px]",
                                            authorNameTone(message.author_name),
                                          )}
                                        >
                                          {message.author_name}
                                        </p>
                                      ) : null}
                                      {message.deleted ? (
                                        <p className="text-[12px] italic leading-relaxed text-current/65 md:text-[13px]">
                                          This message was deleted
                                        </p>
                                      ) : message.kind === "gif" ? (
                                        <ChatGif url={message.body} />
                                      ) : (
                                        <ChatText
                                          body={message.body}
                                          mine={message.is_mine}
                                          className="text-[12px] leading-[1.4] md:text-[13px] md:leading-[1.45]"
                                        />
                                      )}
                                      <p
                                        className={cx(
                                          "mt-1 flex items-center justify-end gap-1 text-[8px] leading-none md:text-[9px]",
                                          message.is_mine
                                            ? "text-on-primary/65"
                                            : "text-dim",
                                        )}
                                      >
                                        <span>
                                          {message.created_at
                                            ? messageClock(message.created_at)
                                            : ""}
                                        </span>
                                        <MessageTicks
                                          message={message}
                                          section={active.kind === "section"}
                                        />
                                        {canDeleteMessage(message) ||
                                        (!message.is_mine &&
                                          !message.deleted &&
                                          message.id > 0) ? (
                                          <span className="chat-message-inline-actions items-center gap-1">
                                            {canDeleteMessage(message) ? (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setDeleteTarget(message)
                                                }
                                                aria-label="Delete message"
                                                data-tooltip="Delete message"
                                                className={cx(
                                                  "chat-inline-action flex size-5 items-center justify-center rounded-full transition active:bg-black/10",
                                                  message.is_mine
                                                    ? "text-on-primary/65"
                                                    : "text-dim hover:bg-elevated hover:text-danger",
                                                )}
                                              >
                                                <Trash2
                                                  className="size-3"
                                                  aria-hidden="true"
                                                />
                                              </button>
                                            ) : null}
                                            {!message.is_mine &&
                                            !message.deleted &&
                                            message.id > 0 ? (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setReportReason("");
                                                  setReportTarget(message);
                                                }}
                                                aria-label="Report message"
                                                data-tooltip="Report message to moderators"
                                                className="chat-inline-action flex size-5 items-center justify-center rounded-full text-dim transition hover:bg-elevated hover:text-amber active:bg-elevated"
                                              >
                                                <Flag
                                                  className="size-3"
                                                  aria-hidden="true"
                                                />
                                              </button>
                                            ) : null}
                                          </span>
                                        ) : null}
                                      </p>
                                    </div>
                                  </SwipeToReply>
                                  {canDeleteMessage(message) ||
                                  (!message.is_mine &&
                                    !message.deleted &&
                                    message.id > 0) ? (
                                    <div className="chat-message-rail absolute right-1.5 top-1.5 z-10 items-center gap-0.5 rounded-full border border-line/60 bg-surface/95 p-0.5 text-muted opacity-0 shadow-sm transition focus-within:opacity-100 group-hover:opacity-100">
                                      {canDeleteMessage(message) ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDeleteTarget(message)
                                          }
                                          aria-label="Delete message"
                                          data-tooltip="Delete message"
                                          className={cx(
                                            "flex size-5 items-center justify-center rounded-full transition",
                                            message.is_mine
                                              ? "text-muted hover:bg-elevated hover:text-danger"
                                              : "text-muted hover:bg-elevated hover:text-danger",
                                          )}
                                        >
                                          <Trash2
                                            className="size-3"
                                            aria-hidden="true"
                                          />
                                        </button>
                                      ) : null}
                                      {!message.is_mine &&
                                      !message.deleted &&
                                      message.id > 0 ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReportReason("");
                                            setReportTarget(message);
                                          }}
                                          aria-label="Report message"
                                          data-tooltip="Report message to moderators"
                                          className="flex size-5 items-center justify-center rounded-full text-muted transition hover:bg-elevated hover:text-amber"
                                        >
                                          <Flag
                                            className="size-3"
                                            aria-hidden="true"
                                          />
                                        </button>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {!messagesInitialLoading &&
                    active.request_status === "pending" &&
                    !searchTerm ? (
                      <div className="mt-3 flex items-center gap-2 rounded-xl border border-line/70 bg-surface/70 px-3 py-2 text-[10px] leading-relaxed text-muted">
                        <ShieldCheck
                          className="size-3.5 shrink-0 text-dim"
                          aria-hidden="true"
                        />
                        <span>
                          Only one introductory message is allowed until{" "}
                          {active.can_accept ? "you accept" : "they accept"} the
                          request.
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {displayedTyping.length > 0 ? (
                  <p className="flex shrink-0 items-center gap-1.5 px-4 pb-2 text-[10px] font-medium text-lime">
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-lime"
                      aria-hidden="true"
                    />
                    {displayedTyping.join(", ")}{" "}
                    {displayedTyping.length === 1 ? "is" : "are"} typing…
                  </p>
                ) : null}

                {activeCanSend ? (
                  <div className="shrink-0 border-t border-line/70">
                    {isChatMuted ? (
                      <p className="px-4 py-3 text-center text-[11px] leading-relaxed text-amber">
                        Chat access is muted until{" "}
                        {mutedUntil
                          ? mutedUntil.toLocaleString()
                          : "later"}
                        {user?.chat_mute_reason
                          ? ` · ${user.chat_mute_reason}`
                          : ""}
                        .
                      </p>
                    ) : (
                      <>
                        {replyTo ? (
                          <ReplyComposerBar
                            reply={replyTo}
                            onCancel={() => {
                              setReplyTo(null);
                              window.requestAnimationFrame(() =>
                                textareaRef.current?.focus(),
                              );
                            }}
                          />
                        ) : null}
                        <form
                          className="flex items-end gap-2 p-2.5 sm:p-3"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void send();
                          }}
                        >
                          <div className="shrink-0 [&>div>button]:flex [&>div>button]:size-9 [&>div>button]:min-h-0 [&>div>button]:min-w-0 [&>div>button]:items-center [&>div>button]:justify-center [&>div>button]:rounded-[10px] [&>div>button]:border [&>div>button]:border-line/80 [&>div>button]:bg-elevated/40 [&>div>button]:p-0 [&>div>button]:text-muted">
                            <ChatEmojiPicker
                              value={draft}
                              onChange={setDraft}
                              textareaRef={textareaRef}
                            />
                          </div>
                          <div className="shrink-0 [&>button]:flex [&>button]:size-9 [&>button]:min-h-0 [&>button]:min-w-0 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-[10px] [&>button]:border [&>button]:border-line/80 [&>button]:bg-elevated/40 [&>button]:p-0 [&>button]:text-muted">
                            <ChatGifButton
                              onSend={sendGif}
                              disabled={sending}
                            />
                          </div>
                          <div className="min-w-0 flex-1 [&>div]:min-h-9 [&>div]:rounded-[10px] [&>div]:border-line/80 [&>div>div]:py-2 [&>div>div]:text-[13px]! [&>div>div>span]:text-[13px]! [&_textarea]:min-h-9 [&_textarea]:py-2 [&_textarea]:text-[13px]!">
                            <FormattedChatInput
                              textareaRef={textareaRef}
                              value={draft}
                              onValueChange={(value) => {
                                setDraft(value);
                                if (
                                  value.trim() &&
                                  activeId !== null &&
                                  !isChatMuted &&
                                  Date.now() - lastTypingSent.current > 3000
                                ) {
                                  lastTypingSent.current = Date.now();
                                  void api
                                    .post(`/chat/threads/${activeId}/typing`)
                                    .catch(() => undefined);
                                }
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Escape" && replyTo) {
                                  event.preventDefault();
                                  setReplyTo(null);
                                  return;
                                }
                                if (event.key === "Enter" && !event.shiftKey) {
                                  event.preventDefault();
                                  void send();
                                }
                              }}
                              placeholder={`Message ${active.title}…`}
                              ariaLabel={`Message ${active.title}`}
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={sending || !draft.trim()}
                            aria-label="Send message"
                            data-tooltip="Send message"
                            className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-lime text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {sending ? (
                              <Loader2
                                className="size-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Send
                                className="size-4"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="flex shrink-0 items-center justify-center gap-1.5 border-t border-line/70 px-4 py-3 text-center text-[10px] leading-relaxed text-muted">
                    <ShieldCheck
                      className="size-3.5 shrink-0 text-dim"
                      aria-hidden="true"
                    />
                    <span>
                      {active.blocked_by_me
                        ? "Unblock this student to send messages."
                        : active.request_status === "pending"
                          ? active.can_accept
                            ? "Accept the chat request to reply."
                            : "Waiting for them to accept your chat request."
                          : "You can't send messages in this conversation."}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <EmptyState
                title="Pick a conversation"
                body={
                  sectionRoom
                    ? "Start with your section room on the left."
                    : "Link your PESU account to unlock the section room."
                }
              />
            )}
          </Card>

          {active ? (
            <p className="shrink-0 px-0.5 text-[10px] leading-relaxed text-dim md:hidden">
              {active.kind === "section"
                ? `Section room messages are visible to everyone in ${sectionLabel}.`
                : active.blocked_by_me
                  ? "Unblock this student to send messages again."
                  : active.request_status === "pending"
                    ? active.can_accept
                      ? "Accept the chat request to reply."
                      : "Waiting for them to accept your chat request."
                    : "Direct messages are private to you and this student."}
            </p>
          ) : null}
        </div>
      </div>

      <p className="hidden shrink-0 px-0.5 text-[10px] leading-relaxed text-dim md:block">
        {listTab === "requests" ? (
          "Requests contain one introductory message. Accept to reply, or decline to remove it from your list."
        ) : (
          <>
            Messages are visible only to people in the conversation. Manage who
            can DM you in{" "}
            <Link
              to="/settings#chat"
              className="text-muted underline decoration-line underline-offset-2 transition hover:text-ink"
            >
              Settings → Chat
            </Link>
            .
          </>
        )}
      </p>

      <NewChatModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onOpened={async (id, pending) => {
          setPickerOpen(false);
          await refetchThreads(true);
          setActiveId(id);
          setMobileOpen(true);
          setListTab(pending ? "requests" : "chats");
        }}
      />

      <Modal
        open={Boolean(declineTarget)}
        onClose={() => {
          if (requestBusy?.action !== "decline") setDeclineTarget(null);
        }}
        title="Decline this chat request?"
        subtitle={`${declineTarget?.title ?? "This student"} will not be able to message you unless they start a new request.`}
      >
        <p className="text-sm text-muted">
          The request and its introductory message will disappear from your
          Requests tab. You can start a new conversation with them later.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => setDeclineTarget(null)}
            disabled={requestBusy?.action === "decline"}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => void performDecline()}
            loading={
              Boolean(declineTarget) &&
              requestBusy !== null &&
              requestBusy.id === declineTarget?.id &&
              requestBusy.action === "decline"
            }
          >
            <X className="size-3.5" />
            Decline
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(blockConfirm)}
        onClose={() => {
          if (!blockBusy) setBlockConfirm(null);
        }}
        title={
          blockConfirm?.blocking ? "Block this student?" : "Unblock this student?"
        }
        subtitle={
          blockConfirm?.blocking
            ? "They won't be able to message you or send a new chat request."
            : "They will be able to message you again."
        }
      >
        <p className="text-sm text-muted">
          {blockConfirm?.blocking
            ? `${blockConfirm.thread.title} will disappear from your chat list. You can unblock them from the Blocked list at any time.`
            : `${blockConfirm?.thread.title ?? "This student"} will appear in your chat list again.`}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => setBlockConfirm(null)}
            disabled={blockBusy}
          >
            Cancel
          </Button>
          <Button
            variant={blockConfirm?.blocking ? "danger" : "secondary"}
            onClick={() => void performBlock()}
            loading={blockBusy}
          >
            {blockConfirm?.blocking ? (
              <ShieldOff className="size-3.5" />
            ) : (
              <ShieldCheck className="size-3.5" />
            )}
            {blockConfirm?.blocking ? "Block" : "Unblock"}
          </Button>
        </div>
      </Modal>

      <BlockedUsersModal
        open={blockedOpen}
        onClose={() => setBlockedOpen(false)}
        onChanged={() => {
          void refetchThreads(true);
          void refetchBlocks(true);
        }}
      />
      <ChatWallpaperSettings
        open={wallpaperOpen}
        onClose={() => setWallpaperOpen(false)}
        wallpaper={wallpaper}
        saving={savingWallpaper}
        onSave={(next) => void saveWallpaper(next)}
      />
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deletingMessage) setDeleteTarget(null);
        }}
        title="Delete this message?"
        subtitle="This removes the message for everyone in the conversation."
        icon={Trash2}
        tone="danger"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setDeleteTarget(null)}
              disabled={deletingMessage}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="danger"
              onClick={() => void removeMessage()}
              loading={deletingMessage}
            >
              <Trash2 className="size-3.5" aria-hidden="true" /> Delete
            </ModalButton>
          </>
        }
      >
        {deleteTarget ? (
          <div className="flex flex-col gap-2.5">
            <div className="rounded-[10px] border border-line bg-elevated px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[10px] leading-3">
                <span className="font-semibold text-lime">You</span>
                <span className="text-dim">
                  {messagePreviewStamp(deleteTarget.created_at)}
                </span>
              </p>
              <p className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-[12px] leading-5 text-ink">
                {deleteTarget.kind === "gif" ? "GIF" : deleteTarget.body}
              </p>
            </div>
            <div className="flex items-start gap-2 rounded-[10px] border border-amber/25 bg-amber/[0.05] px-3 py-2.5">
              <TriangleAlert
                className="mt-px size-3.5 shrink-0 text-amber"
                aria-hidden="true"
              />
              <p className="text-[11px] leading-[1.45] text-muted">
                You can delete your own messages for up to 24 hours after
                sending them. This action cannot be undone.
              </p>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(reportTarget)}
        onClose={() => {
          if (!reporting) {
            setReportTarget(null);
            setReportReason("");
          }
        }}
        title="Report this message"
        subtitle="Moderators will review it before taking action."
        icon={Flag}
        tone="amber"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => {
                setReportTarget(null);
                setReportReason("");
              }}
              disabled={reporting}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="primary"
              onClick={() => void submitReport()}
              loading={reporting}
              disabled={!reportReason.trim() || reportReason.trim().length < 3}
            >
              <Flag className="size-3.5" aria-hidden="true" /> Report message
            </ModalButton>
          </>
        }
      >
        {reportTarget ? (
          <div className="flex flex-col gap-2.5">
            <div className="rounded-[10px] border border-line bg-elevated px-3 py-2.5">
              <p className="flex flex-wrap items-center gap-1.5 text-[10px] leading-3">
                <span className="font-semibold text-sky">
                  {reportTarget.author_name}
                </span>
                <span className="text-dim">
                  {messagePreviewStamp(reportTarget.created_at)}
                </span>
              </p>
              <p className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-[12px] leading-5 text-ink">
                {reportTarget.kind === "gif"
                  ? "GIF"
                  : reportTarget.body}
              </p>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] leading-4 text-muted">Reason</span>
              <textarea
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                rows={3}
                maxLength={240}
                placeholder="Tell moderators why this message should be reviewed…"
                className="min-h-[82px] w-full resize-none rounded-[8px] border border-line bg-elevated px-3 py-2 text-[12px] leading-5 text-ink outline-none placeholder:text-dim focus:border-lime/50"
              />
            </label>
            <p className="text-[10px] leading-[14px] text-dim">
              Required for moderators to review. Reports stay confidential.
            </p>
            <div className="flex items-start gap-2 rounded-[10px] border border-line bg-elevated px-3 py-2.5">
              <Info
                className="mt-px size-3.5 shrink-0 text-dim"
                aria-hidden="true"
              />
              <p className="text-[10px] leading-[1.45] text-muted">
                Moderators see the message, the reason and your account. They
                do not reveal who reported it to the sender.
              </p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function NewChatModal({
  open,
  onClose,
  onOpened,
}: {
  open: boolean;
  onClose: () => void;
  onOpened: (threadId: number, pending?: boolean) => void;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<"section" | "course">("section");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const sectionApi = useApi<SectionPayload>(open ? "/section" : null);
  const courseApi = useApi<CourseDirectoryPayload>(
    open && tab === "course" ? "/chat/course" : null,
  );

  useEffect(() => {
    if (!open) return;
    setTab("section");
    setQuery("");
  }, [open]);

  async function start(userId: number, threadId?: number | null) {
    if (threadId) {
      onOpened(threadId);
      return;
    }
    setBusy(userId);
    try {
      const created = await api.post<{
        id: number;
        request_status: "active" | "pending";
        requested_by_me: boolean;
      }>("/chat/threads", {
        user_id: userId,
      });
      if (created.request_status === "pending" && created.requested_by_me) {
        toast.push("Chat request ready — send a message to ask", "success");
      }
      onOpened(created.id, created.request_status === "pending");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not start the chat",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  const search = query.trim().toLowerCase();
  const members = (sectionApi.data?.members ?? [])
    .filter((member) => !member.is_self)
    .filter((member) => {
      if (!search) return true;
      return `${member.name} ${member.srn ?? ""}`.toLowerCase().includes(search);
    });
  const people = (courseApi.data?.people ?? []).filter((person) => {
    if (!search) return true;
    return `${person.name} ${person.srn} ${person.section}`
      .toLowerCase()
      .includes(search);
  });
  const sectionCount = (sectionApi.data?.members ?? []).filter(
    (member) => !member.is_self,
  ).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New message"
      subtitle="Your section and course-mates"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Message directory"
          className="grid w-full grid-cols-2 rounded-xl border border-line bg-surface p-1 sm:inline-grid sm:w-auto"
        >
          {(
            [
              ["section", "My section"],
              ["course", "My course"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => {
                setTab(key);
                setQuery("");
              }}
              className={cx(
                "min-h-9 rounded-lg px-4 text-xs font-medium transition sm:min-w-[116px]",
                tab === key
                  ? "bg-elevated text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
                  : "text-muted hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="hidden shrink-0 text-[10px] text-dim sm:block">
          {tab === "section"
            ? sectionApi.data
              ? `${sectionApi.data.section?.class_name || sectionApi.data.section?.label || "Your section"} · ${sectionCount} ${
                  sectionCount === 1 ? "classmate" : "classmates"
                }`
              : ""
            : courseApi.data
              ? `${courseApi.data.course || "Your course"} · ${people.length} ${
                  people.length === 1 ? "person" : "people"
                }`
              : ""}
        </p>
      </div>

      <div className="relative mb-2">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-dim"
          aria-hidden="true"
        />
        <input
          aria-label={
            tab === "section"
              ? "Search your section"
              : "Search name, SRN or section"
          }
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={
            tab === "section"
              ? "Search your section"
              : "Search name, SRN or section"
          }
          className="w-full rounded-xl border border-line bg-surface py-2.5 pl-9 pr-3 text-[13px] text-ink outline-none placeholder:text-dim focus:border-lime/50 focus:ring-2 focus:ring-lime/10"
        />
      </div>

      {tab === "section" ? (
        sectionApi.loading && !sectionApi.data ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ) : members.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">
            {search
              ? "No one in your section matches that search."
              : "No classmates to message yet. Invite someone to PESU Pulse first."}
          </p>
        ) : (
          <div className="-mx-1 max-h-[22rem] overflow-y-auto px-1">
            {members.map((member) => (
              <button
                key={member.id}
                type="button"
                disabled={busy !== null || member.can_message === false}
                onClick={() => void start(member.id)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-elevated/60 disabled:opacity-60"
              >
                <Avatar
                  photo={member.photo}
                  name={member.name}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-[13px] font-medium leading-4 text-ink">
                      {member.name}
                    </span>
                    {member.online ? (
                      <span
                        role="img"
                        aria-label="Online"
                        data-tooltip="Online"
                        className="size-1.5 shrink-0 rounded-full bg-lime"
                      />
                    ) : null}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-dim">
                    {member.srn ?? ""}
                  </p>
                </div>
                {busy === member.id ? (
                  <span className="shrink-0 text-[10px] text-dim">
                    Opening…
                  </span>
                ) : member.blocked_by_me ? (
                  <span className="shrink-0 text-[10px] font-medium text-danger">
                    blocked
                  </span>
                ) : member.blocked ? (
                  <span className="shrink-0 text-[10px] text-dim">
                    unavailable
                  </span>
                ) : (
                  <span className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-sky/25 bg-sky/10 px-2.5 text-[10px] font-semibold text-sky">
                    <MessageCircle className="size-3" aria-hidden="true" />
                    Message
                  </span>
                )}
              </button>
            ))}
          </div>
        )
      ) : courseApi.loading && !courseApi.data ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      ) : courseApi.data?.eligible === false ? (
        <div className="rounded-xl border border-line bg-elevated/40 p-4">
          <p className="text-sm text-muted">{courseApi.data.reason}</p>
          <Link
            to="/settings#chat"
            className="mt-3 inline-flex items-center gap-1 text-xs text-lime hover:underline"
          >
            Open chat settings
          </Link>
        </div>
      ) : people.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted">
          {courseApi.data?.reason ??
            "No one from other sections has opted in yet."}
        </p>
      ) : (
        <>
          <p className="mb-2 text-[10px] uppercase tracking-[0.14em] text-dim">
            {courseApi.data?.course || "Your course"} · other sections
          </p>
          <div className="-mx-1 max-h-[22rem] overflow-y-auto px-1">
            {people.map((person) => (
              <button
                key={person.id}
                type="button"
                disabled={busy !== null || person.can_message === false}
                onClick={() => void start(person.id, person.thread_id)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-elevated/60 disabled:opacity-60"
              >
                <Avatar photo={person.photo} name={person.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-[13px] font-medium leading-4 text-ink">
                      {person.name}
                    </span>
                    {person.online ? (
                      <span
                        role="img"
                        aria-label="Online"
                        data-tooltip="Online"
                        className="size-1.5 shrink-0 rounded-full bg-lime"
                      />
                    ) : null}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-dim">
                    {person.srn} · Section {person.section}
                  </p>
                </div>
                {busy === person.id ? (
                  <span className="shrink-0 text-[10px] text-dim">
                    Opening…
                  </span>
                ) : person.blocked ? (
                  <span className="shrink-0 text-[10px] font-medium text-danger">
                    blocked
                  </span>
                ) : (
                  <span className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-sky/25 bg-sky/10 px-2.5 text-[10px] font-semibold text-sky">
                    <MessageCircle className="size-3" aria-hidden="true" />
                    Message
                  </span>
                )}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-dim">
            Course-mates who allow course DMs (on by default) or chose “Anyone”
            in Settings → Chat appear here.
          </p>
        </>
      )}

      <div className="mt-3 flex items-center gap-2 border-t border-line/60 pt-3 text-[10px] leading-relaxed text-dim">
        <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
        <span>
          Direct messages start as a request. They can reply after accepting.
        </span>
      </div>
    </Modal>
  );
}

function BlockedUsersModal({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const { data, loading, refetch } = useApi<{ users: BlockedUser[] }>(
    open ? "/chat/blocks" : null,
  );
  const [busy, setBusy] = useState<number | null>(null);

  async function unblock(user: BlockedUser) {
    setBusy(user.id);
    try {
      await api.del(`/chat/blocks/${user.id}`);
      await refetch(true);
      onChanged();
      toast.push(`${user.name} unblocked`, "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not unblock this student",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  const users = data?.users ?? [];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Blocked students"
      subtitle="Blocked students can't message you or send new chat requests."
      icon={UserX}
      tone="danger"
      footer={
        <ModalButton variant="secondary" onClick={onClose}>
          Close
        </ModalButton>
      }
    >
      {loading && !data ? (
        <div className="space-y-2">
          <Skeleton className="h-[52px] w-full" />
          <Skeleton className="h-[52px] w-full" />
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={<UserX className="size-4" />}
          title="No blocked students"
          body="Use the shield button in a direct message to block someone."
        />
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="flex max-h-[250px] flex-col gap-1.5 overflow-y-auto pr-0.5">
            {users.map((user) => (
              <div
                key={user.id}
                className="flex items-center gap-2.5 rounded-[10px] border border-line bg-elevated px-3 py-2"
              >
                <Avatar photo={user.photo} name={user.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium leading-4 text-ink">
                    {user.name}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] leading-[14px] text-dim">
                    {user.srn || "PESU student"}
                    {user.blocked_at
                      ? ` · Blocked ${relativeTime(user.blocked_at)}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void unblock(user)}
                  disabled={busy !== null}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 text-[11px] font-semibold leading-4 text-ink transition hover:bg-hover disabled:opacity-50"
                >
                  {busy === user.id ? (
                    <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="size-3" aria-hidden="true" />
                  )}
                  Unblock
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-start gap-2 rounded-[10px] border border-line bg-elevated px-3 py-2.5">
            <UserX
              className="mt-px size-3.5 shrink-0 text-dim"
              aria-hidden="true"
            />
            <p className="text-[10px] leading-[1.45] text-muted">
              Blocked students can&apos;t message you or send new requests.
              Unblock them anytime from here.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
