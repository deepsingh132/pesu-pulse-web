import {
  ArrowLeft,
  BellRing,
  Check,
  CheckCheck,
  Clock3,
  Flag,
  Inbox,
  Loader2,
  MessageCirclePlus,
  Palette,
  Search,
  Send,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserX,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  Skeleton,
} from "../components/ui";
import {
  ChatGif,
  ChatGifButton,
  isDirectGifUrl,
} from "../components/ChatGif";
import { ChatEmojiPicker } from "../components/EmojiPicker";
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
      <span role="img" aria-label={title} title={title}>
        <Clock3 className="size-3 text-on-primary/45" />
      </span>
    );
  }
  if (state === "sent") {
    return (
      <span role="img" aria-label={title} title={title}>
        <Check className="size-3 text-on-primary/55" />
      </span>
    );
  }
  if (state === "delivered") {
    return (
      <span role="img" aria-label={title} title={title}>
        <CheckCheck className="size-3 text-on-primary/55" />
      </span>
    );
  }
  return (
    <span role="img" aria-label={title} title={title}>
      <CheckCheck className="size-3 text-[#075985] drop-shadow-[0_0_3px_rgba(124,199,255,0.9)]" />
    </span>
  );
}

function Avatar({ photo, name }: { photo: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className="size-9 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-elevated text-[11px] font-semibold text-ink">
      {initials(name)}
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
        className="size-6 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-elevated text-[9px] font-semibold text-ink">
      {initials(name)}
    </span>
  );
}

function ChatText({ body, mine }: { body: string; mine: boolean }) {
  const parts = body.split(/(https?:\/\/[^\s]+)/g);
  return (
    <p className="whitespace-pre-wrap break-words text-sm">
      {parts.map((part, index) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={`${index}-${part}`}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className={mine ? "underline text-on-primary" : "text-sky underline"}
          >
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  );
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
  const [requestBusy, setRequestBusy] = useState<"accept" | "decline" | null>(
    null,
  );
  const [blockBusy, setBlockBusy] = useState(false);
  const { data: wallpaperData, setData: setWallpaperData } =
    useApi<ChatWallpaperConfig>("/chat/wallpaper");
  const wallpaper = wallpaperData ?? DEFAULT_CHAT_WALLPAPER;
  const [declineConfirm, setDeclineConfirm] = useState(false);
  const [blockConfirm, setBlockConfirm] = useState<{
    thread: ChatThread;
    blocking: boolean;
  } | null>(null);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastIdRef = useRef(0);

  useEffect(() => {
    setReplyTo(null);
    setDeleteTarget(null);
  }, [activeId]);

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
    const frame = window.requestAnimationFrame(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeId, messages, mobileOpen]);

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

  async function acceptRequest() {
    if (!active) return;
    setRequestBusy("accept");
    try {
      await api.post(`/chat/threads/${active.id}/accept`);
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
    if (!active) return;
    setRequestBusy("decline");
    try {
      await api.post(`/chat/threads/${active.id}/decline`);
      setDeclineConfirm(false);
      setActiveId(null);
      setMobileOpen(false);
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

  async function reportMessage(message: ChatMessage) {
    const reason = window.prompt(
      "Why are you reporting this message? Moderators will review it.",
      "Harassment or spam",
    );
    if (reason === null) return;
    try {
      const result = await api.post<{ already_reported: boolean }>(
        `/chat/messages/${message.id}/report`,
        { reason: reason.trim() },
      );
      toast.push(
        result.already_reported
          ? "You already reported this message."
          : "Report sent to moderators.",
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not report message",
        "error",
      );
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

  return (
    <div
      className={cx(
        "flex min-h-0 flex-col overflow-hidden",
        embedded
          ? "h-[calc(100dvh-8rem)] gap-3"
          : "h-[calc(100dvh-10rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] gap-2 md:h-[calc(100dvh-13.5rem)] md:gap-4 lg:h-[calc(100dvh-6.5rem)]",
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
          "shrink-0 flex-col gap-2 md:flex md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-3",
          mobileOpen ? "hidden" : "flex",
        )}
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight max-md:sr-only">
            Chat
          </h1>
          <p className="mt-1 hidden text-sm text-muted md:block">
            Your section room, opted-in course-mates and direct messages. New DMs
            start with a chat request, and you can block anyone from messaging you.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:justify-end">
          {notifyPermission === "default" ? (
            <Button variant="ghost" size="sm" onClick={() => void enableAlerts()}>
              <BellRing className="size-3.5" />
              Enable alerts
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setBlockedOpen(true)}
          >
            <UserX className="size-3.5" />
            Blocked
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setWallpaperOpen(true)}
          >
            <Palette className="size-3.5" />
            Wallpaper
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setPickerOpen(true)}>
            <MessageCirclePlus className="size-3.5" />
            New message
          </Button>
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

      <div className="grid min-h-0 flex-1 gap-0 md:gap-4 md:grid-cols-[280px_1fr]">
        {/* thread list */}
        <Card
          className={cx(
            "flex h-full min-h-0 flex-col overflow-hidden p-0",
            mobileOpen ? "hidden md:flex" : "flex",
          )}
        >
          <div
            role="tablist"
            aria-label="Conversation lists"
            className="flex shrink-0 gap-1 border-b border-line/60 p-2"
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
                onClick={() => setListTab(key)}
                className={cx(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition",
                  listTab === key
                    ? "bg-elevated text-ink"
                    : "text-dim hover:text-ink",
                )}
              >
                {key === "requests" ? (
                  <Inbox className="size-3.5" />
                ) : (
                  <MessageCirclePlus className="size-3.5" />
                )}
                {label}
                {count > 0 ? (
                  <span
                    className={cx(
                      "min-w-4 rounded-full px-1 text-[9px] font-bold leading-4",
                      key === "requests"
                        ? "bg-amber text-surface"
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
            className="min-h-0 flex-1 overflow-y-auto"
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
            <div className="divide-y divide-line/60">
              {visibleThreads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    setActiveId(thread.id);
                    setMobileOpen(true);
                  }}
                  className={cx(
                    "flex w-full items-center gap-3 px-3 py-3 text-left transition",
                    thread.id === activeId ? "bg-elevated" : "hover:bg-elevated/60",
                  )}
                >
                  <Avatar photo={thread.photo} name={thread.title} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-ink">
                        {thread.title}
                      </span>
                      {thread.kind === "section" ? (
                        <span className="rounded bg-lime/15 px-1 text-[9px] uppercase tracking-wider text-lime">
                          room
                        </span>
                      ) : thread.request_status === "pending" ? (
                        <span
                          className={cx(
                            "rounded px-1 text-[9px] uppercase tracking-wider",
                            thread.requested_by_me
                              ? "bg-sky/15 text-sky"
                              : "bg-amber/15 text-amber",
                          )}
                        >
                          {thread.requested_by_me ? "sent" : "request"}
                        </span>
                      ) : thread.blocked_by_me ? (
                        <span className="rounded bg-danger/15 px-1 text-[9px] uppercase tracking-wider text-danger">
                          blocked
                        </span>
                      ) : thread.online ? (
                        <span
                          role="img"
                          aria-label="Online"
                          title="Online"
                          className="size-1.5 rounded-full bg-lime"
                        />
                      ) : null}
                    </p>
                    <p className="truncate text-[11px] text-dim">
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
                  <div className="shrink-0 text-right">
                    <p className="text-[9px] text-dim">
                      {relativeTime(thread.last_message_at)}
                    </p>
                    {thread.unread > 0 ? (
                      <span className="mt-1 inline-flex min-w-4 justify-center rounded-full bg-lime px-1 text-[9px] font-bold text-on-primary">
                        {thread.unread}
                      </span>
                    ) : null}
                  </div>
                </button>
              ))}
            </div>
          )}
          </div>
        </Card>

        {/* conversation */}
        <Card
          className={cx(
            "flex h-full min-h-0 flex-col overflow-hidden p-0",
            mobileOpen ? "flex" : "hidden md:flex",
          )}
        >
          {active ? (
            <>
              <div className="flex shrink-0 items-center gap-2 border-b border-line/70 px-3 py-2.5">
                <button
                  type="button"
                  className="rounded-lg p-1 text-muted md:hidden"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="size-4" />
                </button>
                <Avatar photo={active.photo} name={active.title} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{active.title}</p>
                  <p className="truncate text-[10px] text-dim">
                    {active.kind === "section"
                      ? active.subtitle
                      : active.request_status === "pending"
                        ? active.can_accept
                          ? "Wants to message you"
                          : "Chat request pending"
                        : active.blocked_by_me
                          ? "Blocked"
                          : active.online
                            ? "online"
                            : active.last_seen_at
                              ? `last seen ${relativeTime(active.last_seen_at)}`
                              : "Direct message"}
                  </p>
                </div>
                {active.kind === "section" ? (
                  <Badge tone="lime">section</Badge>
                ) : (
                  <button
                    type="button"
                    onClick={() => void toggleBlock()}
                    disabled={blockBusy}
                    title={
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
                      "flex items-center gap-1 rounded-lg p-1.5 text-[10px] transition disabled:opacity-50",
                      active.blocked_by_me
                        ? "text-danger hover:bg-danger/10"
                        : "text-muted hover:bg-elevated hover:text-ink",
                    )}
                  >
                    {active.blocked_by_me ? (
                      <ShieldCheck className="size-4" />
                    ) : (
                      <ShieldOff className="size-4" />
                    )}
                    <span className="hidden sm:inline">
                      {active.blocked_by_me ? "Unblock" : "Block"}
                    </span>
                  </button>
                )}
              </div>

              {active.request_status === "pending" ? (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-amber/20 bg-amber/[0.06] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink">
                      {active.can_accept
                        ? `${active.title} wants to message you`
                        : activeCanSend
                          ? "Start the chat request"
                          : "Chat request sent"}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                      {active.can_accept
                        ? "Accept to reply, or decline to remove this request."
                        : activeCanSend
                          ? "Write your first message. They will see it as a chat request."
                          : `You can reply once ${active.title} accepts.`}
                    </p>
                  </div>
                  {active.can_accept ? (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => void acceptRequest()}
                        loading={requestBusy === "accept"}
                      >
                        <Check className="size-3.5" />
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeclineConfirm(true)}
                        loading={requestBusy === "decline"}
                      >
                        <X className="size-3.5" />
                        Decline
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : active.blocked_by_me ? (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-danger/20 bg-danger/[0.06] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink">
                      You blocked {active.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                      They can no longer message you. Unblock to chat again.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void toggleBlock()}
                    loading={blockBusy}
                  >
                    <ShieldCheck className="size-3.5" />
                    Unblock
                  </Button>
                </div>
              ) : null}

              <div className="relative min-h-0 flex-1 overflow-hidden">
                <ChatWallpaper wallpaper={wallpaper} />
                <div
                  ref={messagesRef}
                  aria-label="Messages"
                  className="relative z-10 h-full space-y-2 overflow-y-auto px-4 py-4"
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
                ) : (
                  displayedMessages.map((message) => (
                    <div
                      key={message.id}
                      id={`chat-message-${message.id}`}
                      className={cx(
                        "flex items-end gap-2",
                        message.is_mine ? "justify-end" : "justify-start",
                      )}
                    >
                      {!message.is_mine && active.kind === "section" ? (
                        <MessageAvatar
                          photo={message.author_photo ?? null}
                          name={message.author_name}
                        />
                      ) : null}
                      <div className="group relative max-w-[78%]">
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
                              "rounded-2xl px-3.5 py-2 transition-shadow",
                              message.is_mine
                                ? "rounded-br-md bg-lime text-on-primary"
                                : "rounded-bl-md border border-line bg-elevated text-ink",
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
                            {!message.is_mine && active.kind === "section" ? (
                              <p className="mb-0.5 text-[10px] font-semibold text-lime">
                                {message.author_name}
                              </p>
                            ) : null}
                            {message.deleted ? (
                              <p className="text-sm italic text-current/65">
                                This message was deleted
                              </p>
                            ) : message.kind === "gif" ? (
                              <ChatGif url={message.body} />
                            ) : (
                              <ChatText body={message.body} mine={message.is_mine} />
                            )}
                            <p
                              className={cx(
                                "mt-0.5 flex items-center justify-end gap-1 text-[9px]",
                                message.is_mine
                                  ? "text-on-primary/60"
                                  : "text-dim",
                              )}
                            >
                              <span>
                                {message.created_at
                                  ? new Date(message.created_at).toLocaleTimeString(
                                      "en-IN",
                                      {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      },
                                    )
                                  : ""}
                              </span>
                              <MessageTicks
                                message={message}
                                section={active.kind === "section"}
                              />
                              {canDeleteMessage(message) ? (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(message)}
                                  aria-label="Delete message"
                                  title="Delete message"
                                  className={cx(
                                    "ml-0.5 flex size-6 items-center justify-center rounded transition",
                                    message.is_mine
                                      ? "text-on-primary/55 hover:bg-black/10 hover:text-on-primary"
                                      : "text-dim hover:bg-elevated hover:text-danger",
                                  )}
                                >
                                  <Trash2 className="size-3" aria-hidden="true" />
                                </button>
                              ) : null}
                              {!message.is_mine && !message.deleted && message.id > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => void reportMessage(message)}
                                  aria-label="Report message"
                                  title="Report message to moderators"
                                  className="ml-0.5 flex size-6 items-center justify-center rounded text-dim transition hover:bg-elevated hover:text-amber"
                                >
                                  <Flag className="size-3" aria-hidden="true" />
                                </button>
                              ) : null}
                            </p>
                          </div>
                        </SwipeToReply>
                      </div>
                    </div>
                  ))
                )}
                </div>
              </div>

              {displayedTyping.length > 0 ? (
                <p className="shrink-0 px-4 pb-1 text-[11px] text-lime">
                  {displayedTyping.join(", ")} {displayedTyping.length === 1 ? "is" : "are"} typing…
                </p>
              ) : null}

              {activeCanSend ? (
                <div className="shrink-0 border-t border-line/70">
                  {isChatMuted ? (
                    <p className="px-4 py-3 text-center text-[11px] leading-relaxed text-amber">
                      Chat access is muted until{" "}
                      {mutedUntil ? mutedUntil.toLocaleString() : "later"}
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
                    className="flex items-end gap-2 p-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void send();
                    }}
                  >
                    <ChatEmojiPicker
                      value={draft}
                      onChange={setDraft}
                      textareaRef={textareaRef}
                    />
                    <ChatGifButton
                      onSend={sendGif}
                      disabled={sending}
                    />
                    <textarea
                      ref={textareaRef}
                      aria-label={`Message ${active.title}`}
                      value={draft}
                      onChange={(event) => {
                        setDraft(event.target.value);
                        if (
                          event.target.value.trim() &&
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
                      rows={1}
                      maxLength={2000}
                      placeholder={`Message ${active.title}…`}
                      className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-line bg-elevated px-3 py-2.5 text-sm text-ink placeholder:text-dim focus:outline-none focus:ring-1 focus:ring-lime/40"
                    />
                    <Button type="submit" loading={sending} disabled={!draft.trim()}>
                      <Send className="size-3.5" />
                    </Button>
                  </form>
                  </>
                  )}
                </div>
              ) : (
                <p className="shrink-0 border-t border-line/70 px-4 py-3 text-center text-[11px] text-dim">
                  {active.blocked_by_me
                    ? "Unblock this student to send messages."
                    : active.request_status === "pending"
                      ? active.can_accept
                        ? "Accept the chat request to reply."
                        : "Waiting for them to accept your chat request."
                      : "You can't send messages in this conversation."}
                </p>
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
      </div>

      <p className="hidden shrink-0 text-[11px] leading-relaxed text-dim md:block">
        Demo conversations live only in this browser tab and reset when you reload.
        New direct messages need acceptance in the full product; blocking applies to
        direct messages and can be changed in Settings → Chat.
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
        open={declineConfirm}
        onClose={() => {
          if (requestBusy !== "decline") setDeclineConfirm(false);
        }}
        title="Decline this chat request?"
        subtitle={`${active?.title ?? "This student"} will not be able to message you unless they start a new request.`}
      >
        <p className="text-sm text-muted">
          The request and its introductory message will disappear from your
          Requests tab. You can start a new conversation with them later.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => setDeclineConfirm(false)}
            disabled={requestBusy === "decline"}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => void performDecline()}
            loading={requestBusy === "decline"}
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
        title={blockConfirm?.blocking ? "Block this student?" : "Unblock this student?"}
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
        onChanged={() => void refetchThreads(true)}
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
      >
        <p className="text-sm text-muted">
          You can delete your own messages for up to 24 hours after sending
          them. This action cannot be undone.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => setDeleteTarget(null)}
            disabled={deletingMessage}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => void removeMessage()}
            loading={deletingMessage}
          >
            <Trash2 className="size-3.5" /> Delete
          </Button>
        </div>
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New message"
      subtitle="Your section and opted-in course-mates"
    >
      <div className="mb-3 inline-flex rounded-xl border border-line bg-surface p-1">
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
            className={`min-h-10 rounded-lg px-3 text-xs font-medium transition ${
              tab === key
                ? "bg-elevated text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]"
                : "text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-dim" />
        <input
          aria-label={
            tab === "section"
              ? "Search your section"
              : "Search name, SRN or section"
          }
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={tab === "section" ? "Search your section" : "Search name, SRN or section"}
          className="w-full rounded-lg border border-line bg-elevated py-2 pl-8 pr-3 text-sm text-ink outline-none placeholder:text-dim focus:border-lime/60"
        />
      </div>

      {tab === "section" ? (
        sectionApi.loading && !sectionApi.data ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : members.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            {search
              ? "No one in your section matches that search."
              : "No classmates to message yet. Invite someone to PESU Pulse first."}
          </p>
        ) : (
          <div className="-mx-2 max-h-[22rem] overflow-y-auto">
            {members.map((member) => (
              <button
                key={member.id}
                type="button"
                disabled={busy !== null || member.can_message === false}
                onClick={() => void start(member.id)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-elevated disabled:opacity-60"
              >
                <Avatar photo={member.photo} name={member.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">{member.name}</p>
                  <p className="truncate text-[11px] text-dim">{member.srn ?? ""}</p>
                </div>
                {busy === member.id ? (
                  <span className="text-[10px] text-dim">opening…</span>
                ) : member.blocked_by_me ? (
                  <span className="text-[10px] text-danger">blocked</span>
                ) : member.blocked ? (
                  <span className="text-[10px] text-dim">unavailable</span>
                ) : null}
              </button>
            ))}
          </div>
        )
      ) : courseApi.loading && !courseApi.data ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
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
        <p className="py-6 text-center text-sm text-muted">
          {courseApi.data?.reason ??
            "No one from other sections has opted in yet."}
        </p>
      ) : (
        <>
          <p className="mb-2 text-[10px] uppercase tracking-[0.14em] text-dim">
            {courseApi.data?.course || "Your course"} · other sections
          </p>
          <div className="-mx-2 max-h-[22rem] overflow-y-auto">
            {people.map((person) => (
              <button
                key={person.id}
                type="button"
                disabled={busy !== null || person.can_message === false}
                onClick={() => void start(person.id, person.thread_id)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-elevated disabled:opacity-60"
              >
                <Avatar photo={person.photo} name={person.name} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm text-ink">
                    <span className="truncate">{person.name}</span>
                    {person.online ? (
                      <span
                        role="img"
                        aria-label="Online"
                        title="Online"
                        className="size-1.5 shrink-0 rounded-full bg-lime"
                      />
                    ) : null}
                  </p>
                  <p className="truncate text-[11px] text-dim">
                    {person.srn} · Section {person.section}
                  </p>
                </div>
                {busy === person.id ? (
                  <span className="text-[10px] text-dim">opening…</span>
                ) : person.blocked ? (
                  <span className="text-[10px] text-danger">blocked</span>
                ) : person.thread_id ? (
                  <span className="text-[10px] text-lime">Open</span>
                ) : (
                  <span className="text-[10px] text-dim">request</span>
                )}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-dim">
            Only students who chose “My course” or “Anyone” in Settings → Chat
            appear here.
          </p>
        </>
      )}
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
    >
      {loading && !data ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          title="No blocked students"
          body="Use the shield button in a direct message to block someone."
        />
      ) : (
        <div className="-mx-2 max-h-[24rem] overflow-y-auto">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex items-center gap-3 rounded-lg px-2 py-2"
            >
              <Avatar photo={user.photo} name={user.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">{user.name}</p>
                <p className="truncate text-[11px] text-dim">
                  {user.srn || "Blocked"}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void unblock(user)}
                loading={busy === user.id}
              >
                <ShieldCheck className="size-3.5" />
                Unblock
              </Button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
