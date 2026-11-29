import {
  ArrowLeft,
  Briefcase,
  Check,
  CheckCheck,
  Clock3,
  Code2,
  Compass,
  Gamepad2,
  GraduationCap,
  LogOut,
  Music,
  Palette,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  ChatWallpaper,
  DEFAULT_CHAT_WALLPAPER,
} from "../components/ChatWallpaper";
import {
  ChatGif,
  ChatGifButton,
  isDirectGifUrl,
} from "../components/ChatGif";
import { ChatEmojiPicker } from "../components/EmojiPicker";
import {
  QuotedChatReply,
  ReplyComposerBar,
  ReplyHoverButton,
  SwipeToReply,
} from "../components/ChatReply";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Skeleton,
  cx,
} from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { initials, relativeTime } from "../lib/format";
import type {
  ChatMessage,
  ChatReceipt,
  ChatReplyPreview,
  ChatWallpaper as ChatWallpaperConfig,
  Club,
  ClubDetail,
  ClubListPayload,
  ClubMember,
  ClubTopic,
} from "../lib/types";
import { useApi } from "../lib/useApi";
import { useDocumentVisible } from "../lib/useDocumentVisible";

const POLL_MS = 3000;

const FALLBACK_TOPICS: ClubTopic[] = [
  { key: "tech", label: "Tech" },
  { key: "cybersecurity", label: "Cybersecurity" },
  { key: "sports", label: "Sports" },
  { key: "music", label: "Music" },
  { key: "academics", label: "Academics" },
  { key: "career", label: "Career" },
  { key: "gaming", label: "Gaming" },
  { key: "design", label: "Design" },
  { key: "other", label: "Other" },
];

const TOPIC_STYLE: Record<
  string,
  { icon: LucideIcon; text: string; bg: string; border: string }
> = {
  tech: {
    icon: Code2,
    text: "text-sky",
    bg: "bg-sky/10",
    border: "border-sky/25",
  },
  cybersecurity: {
    icon: ShieldCheck,
    text: "text-danger",
    bg: "bg-danger/10",
    border: "border-danger/25",
  },
  sports: {
    icon: Trophy,
    text: "text-lime",
    bg: "bg-lime/10",
    border: "border-lime/25",
  },
  music: {
    icon: Music,
    text: "text-amber",
    bg: "bg-amber/10",
    border: "border-amber/25",
  },
  academics: {
    icon: GraduationCap,
    text: "text-sky",
    bg: "bg-sky/10",
    border: "border-sky/25",
  },
  career: {
    icon: Briefcase,
    text: "text-lime",
    bg: "bg-lime/10",
    border: "border-lime/25",
  },
  gaming: {
    icon: Gamepad2,
    text: "text-danger",
    bg: "bg-danger/10",
    border: "border-danger/25",
  },
  design: {
    icon: Palette,
    text: "text-amber",
    bg: "bg-amber/10",
    border: "border-amber/25",
  },
  other: {
    icon: Sparkles,
    text: "text-muted",
    bg: "bg-elevated",
    border: "border-line",
  },
};

function topicStyle(topic: string) {
  return TOPIC_STYLE[topic] ?? TOPIC_STYLE.other;
}

function TopicMark({ topic, size = "md" }: { topic: string; size?: "sm" | "md" }) {
  const style = topicStyle(topic);
  const Icon = style.icon;
  return (
    <span
      className={cx(
        "grid shrink-0 place-items-center rounded-xl border",
        style.text,
        style.bg,
        style.border,
        size === "sm" ? "size-8" : "size-11",
      )}
    >
      <Icon className={size === "sm" ? "size-4" : "size-5"} />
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
        className="size-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-elevated text-[10px] font-semibold text-ink">
      {initials(name)}
    </span>
  );
}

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

