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

function MessageTicks({ message }: { message: ChatMessage }) {
  if (!message.is_mine) return null;
  const state = message.receipt ?? "sent";
  const readCount = message.read_count ?? 0;
  const deliveredCount = message.delivered_count ?? 0;
  const title =
    state === "read"
      ? `Read by ${readCount} ${readCount === 1 ? "person" : "people"}`
      : state === "delivered"
        ? `Delivered to ${deliveredCount} ${
            deliveredCount === 1 ? "person" : "people"
          }`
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

export function ClubsPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const { data, loading, refetch } = useApi<ClubListPayload>("/clubs", {
    pollMs: 30_000,
  });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("all");
  const [joining, setJoining] = useState<number | null>(null);

  useEffect(() => {
    const clubParam = params.get("club");
    if (!clubParam) return;
    const id = Number(clubParam);
    if (Number.isFinite(id)) setSelectedId(id);
    const next = new URLSearchParams(params);
    next.delete("club");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const topics = data?.topics?.length ? data.topics : FALLBACK_TOPICS;
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const clubs = data?.clubs ?? [];
    return clubs.filter((club) => {
      if (topic !== "all" && club.topic !== topic) return false;
      if (!needle) return true;
      return `${club.name} ${club.description} ${club.topic_label}`
        .toLowerCase()
        .includes(needle);
    });
  }, [data, query, topic]);
  const joined = visible.filter((club) => club.joined);
  const discover = visible.filter((club) => !club.joined);

  async function joinClub(club: Club) {
    setJoining(club.id);
    try {
      await api.post(`/clubs/${club.id}/join`);
      await refetch(true);
      setSelectedId(club.id);
      toast.push(`Joined ${club.name}`, "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not join this club",
        "error",
      );
    } finally {
      setJoining(null);
    }
  }

  if (createOpen) {
    return (
      <CreateClubPage
        topics={topics}
        onClose={() => setCreateOpen(false)}
        onCreated={async (id) => {
          setCreateOpen(false);
          await refetch(true);
          setSelectedId(id);
        }}
      />
    );
  }

  if (selectedId !== null) {
    return (
      <div className="space-y-4">
        <ClubRoom
          clubId={selectedId}
          onBack={() => setSelectedId(null)}
          onChanged={() => void refetch(true)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-dim">
            Student communities
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Compass className="size-6 text-lime" />
            E-Clubs
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Topic-led clubs for tech, cybersecurity, sports, music and everything
            in between. Join a room, meet your people and keep the conversation
            going.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Create club
          </Button>
        </div>
      </header>

