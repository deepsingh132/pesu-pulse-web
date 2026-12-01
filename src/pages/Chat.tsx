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

