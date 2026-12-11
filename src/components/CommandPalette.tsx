import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Compass,
  ExternalLink,
  FileText,
  GraduationCap,
  Inbox,
  Sparkles,
  Layers,
  Loader2,
  Megaphone,
  MessageCircle,
  Search,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../context/Auth";
import { usePlatformTour } from "../context/PlatformTour";
import { api, ApiError } from "../lib/api";
import type { SearchGroup, SearchItem, SearchPayload } from "../lib/types";
import { Button, Modal, cx } from "./ui";

const ACTIONS: SearchItem[] = [
  { title: "Today", subtitle: "Your daily brief", href: "/", kind: "action" },
  {
    title: "Attendance",
    subtitle: "Subjects and bunk budgets",
    href: "/attendance",
    kind: "action",
  },
  {
    title: "Timetable",
    subtitle: "This week's classes",
    href: "/timetable",
    kind: "action",
  },
  {
    title: "Results",
    subtitle: "ISA, ESA and semester grades",
    href: "/results",
    kind: "action",
  },
  {
    title: "Exam mode",
    subtitle: "Countdown, seating, hall ticket and study plan",
    href: "/exam",
    kind: "action",
  },
  {
    title: "Section",
    subtitle: "Classmates, leaderboard and notices",
    href: "/section",
    kind: "action",
  },
  {
    title: "E-Clubs",
    subtitle: "Topic-led student communities",
    href: "/clubs",
    kind: "action",
  },
  {
    title: "Chat",
    subtitle: "Section room and direct messages",
    href: "/chat",
    kind: "action",
  },
  {
    title: "Study",
    subtitle: "Flashcard decks and reviews",
    href: "/study",
    kind: "action",
  },
  {
    title: "Create an Anki deck with AI",
    subtitle: "SYLLABUS.md-aware prompt for ChatGPT/Claude, then import the CSV",
    href: "/study/anki-prompt",
    kind: "study",
  },
  {
    title: "Study Buddy",
    subtitle: "ISA-style 40-mark mock test",
    href: "/study-buddy",
    kind: "study",
  },
  {
    title: "Achievements",
    subtitle: "Badges, titles and daily or weekly challenges",
    href: "/achievements",
    kind: "study",
  },
  {
    title: "Rewards",
    subtitle: "Weekly chest, freeze tokens, frames, accents and Jago cosmetics",
    href: "/rewards",
    kind: "study",
  },
  {
    title: "Pulse Duel",
    subtitle: "Invite one classmate to a 10-question flashcard duel",
    href: "/duels",
    kind: "study",
  },
  {
    title: "Leaderboards",
    subtitle: "Opt-in section, course and global study rankings",
    href: "/leaderboards",
    kind: "study",
  },
  {
    title: "Shared inbox",
    subtitle: "Links and PDFs sent from your share sheet",
    href: "/share",
    kind: "inbox",
  },
  {
    title: "Explore with Jago",
    subtitle: "Feature tours and shortcuts",
    href: "/explore",
    kind: "explore",
  },
  {
    title: "Replay platform tour",
    subtitle: "Spotlight walkthrough of every feature",
    href: "#platform-tour",
    kind: "explore",
  },
