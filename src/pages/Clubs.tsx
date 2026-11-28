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

