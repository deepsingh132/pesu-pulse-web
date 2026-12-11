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
  {
    title: "Assignments",
    subtitle: "Deadlines and submission status",
    href: "/assignments",
    kind: "action",
  },
  {
    title: "Course materials",
    subtitle: "Slides, notes, QB, Q&A and MCQs",
    href: "/materials",
    kind: "action",
  },
  {
    title: "Settings",
    subtitle: "Targets, notifications and privacy",
    href: "/settings",
    kind: "action",
  },
  {
    title: "Open PESU Academy portal",
    subtitle: "Submit, register, pay or download from the official portal",
    href: "https://www.pesuacademy.com/Academy/s/studentProfilePESU",
    kind: "external",
    external: true,
  },
];

const ICONS: Record<string, typeof Compass> = {
  subject: BookOpen,
  assignment: ClipboardList,
  deck: Layers,
  card: Layers,
  material: FileText,
  classmate: Users,
  notice: Megaphone,
  chat: MessageCircle,
  club: Compass,
  action: ArrowRight,
  study: GraduationCap,
  ai: Sparkles,
  inbox: Inbox,
  explore: Compass,
  external: ExternalLink,
};

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { start: startPlatformTour } = usePlatformTour();
  const platform = user?.platform_features ?? {};
  const gamificationOn = user?.gamification_enabled ?? true;
  const actions = useMemo(
    () =>
      ACTIONS.filter((item) => {
        if (item.href === "/achievements") {
          return gamificationOn && (platform.achievements ?? true);
        }
        if (item.href === "/rewards") {
          return gamificationOn && (platform.rewards ?? false);
        }
        if (item.href === "/leaderboards") {
          return gamificationOn && (platform.leaderboards ?? false);
        }
        if (item.href === "/duels") {
          return gamificationOn && (platform.duels ?? true);
        }
        return true;
      }),
    [gamificationOn, platform.achievements, platform.duels, platform.leaderboards, platform.rewards],
  );
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(0);
  const requestId = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setGroups([]);
    setActive(0);
    // <dialog>.showModal() focuses the first focusable element (the close
    // button). Move focus to the search field after the dialog has opened so a
    // Ctrl/Cmd+K followed immediately by typing always lands here.
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

