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

