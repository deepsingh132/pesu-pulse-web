import {
  Activity,
  Bell,
  BookOpen,
  CalendarDays,
  Compass,
  Gift,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Medal,
  MessageCircle,
  LogOut,
  Search,
  Settings as SettingsIcon,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../context/Auth";
import { ThemeToggleButton } from "./ThemeToggle";
import { OfflineBanner } from "./OfflineBanner";
import { Jago } from "./Jago";
import type { ChatThread } from "../lib/types";
import {
  ensureChatPushSubscription,
  notificationState,
} from "../lib/chatNotifications";
import { useApi } from "../lib/useApi";
import { useProfileFrame, type ProfileFrameKey } from "../lib/profileFrame";
import { initials } from "../lib/format";
import { CommandPalette } from "./CommandPalette";
import { ProfileFrame } from "./ProfileFrame";
import { useDiscovery } from "../context/Discovery";
import { usePlatformTour } from "../context/PlatformTour";
import { cx } from "./ui";

const NAV = [
  { to: "/", label: "Today", short: "Today", icon: LayoutDashboard },
  { to: "/attendance", label: "Attendance", short: "Attend", icon: ListChecks },
  { to: "/timetable", label: "Timetable", short: "Time", icon: CalendarDays },
  { to: "/results", label: "Results", short: "Results", icon: GraduationCap },
  { to: "/section", label: "Section", short: "Section", icon: Users },
  { to: "/clubs", label: "E-Clubs", short: "Clubs", icon: Compass },
  { to: "/chat", label: "Chat", short: "Chat", icon: MessageCircle },
  { to: "/study", label: "Study", short: "Study", icon: BookOpen },
  { to: "/duels", label: "Pulse Duel", short: "Duel", icon: Swords },
  { to: "/leaderboards", label: "Leaderboards", short: "Ranks", icon: Medal },
  { to: "/rewards", label: "Rewards", short: "Rewards", icon: Gift },
  { to: "/settings", label: "Settings", short: "Settings", icon: SettingsIcon },
];

// Study moves into the bottom bar; Settings is reachable from the avatar and
// Pulse Duel, Leaderboards and Rewards stay in the desktop nav plus cards on
// the Study page, so the mobile bar keeps its comfortable eight slots.
const MOBILE_NAV = NAV.filter(
  (item) =>
    item.to !== "/settings" &&
    item.to !== "/duels" &&
    item.to !== "/leaderboards" &&
    item.to !== "/rewards",
);

const NAV_FEATURES: Record<string, string[]> = {
  "/": ["today_brief"],
  "/attendance": ["attendance_what_if"],
  "/timetable": ["calendar_export"],
  "/results": ["grade_planner"],
  "/section": ["section_hub"],
  "/clubs": ["clubs"],
  "/study": [
    "flashcards",
    "study_buddy",
    "ai_tutor",
    "pdf_annotations",
    "esa_papers",
  ],
  "/settings": ["offline_mode", "low_data", "chat_privacy"],
};

const NOTIFICATIONS_NAV = {
  to: "/notifications",
  label: "Notifications",
  short: "Alerts",
  icon: Bell,
};

// Longest prefix first so /study/12/review wins over /study.
const PAGE_TITLES: Array<[string, string]> = [
  ["/study-buddy", "Study Buddy"],
  ["/share", "Shared inbox"],
  ["/explore", "Explore features"],
  ["/study/review", "Flashcard review"],
  ["/study/annotations", "PDF annotations"],
  ["/study/esa-papers", "ESA papers"],
  ["/achievements", "Achievements"],
  ["/rewards", "Rewards"],
  ["/leaderboards", "Leaderboards"],
  ["/duels", "Pulse Duel"],
  ["/pulse", "Pulse profile"],
  ["/attendance", "Attendance"],
  ["/assignments", "Assignments"],
  ["/materials", "Course materials"],
  ["/timetable", "Timetable"],
  ["/results", "Results"],
  ["/exam", "Exam mode"],
  ["/section", "Section"],
  ["/clubs", "E-Clubs"],
  ["/chat", "Chat"],
  ["/study", "Study"],
  ["/notifications", "Notifications"],
  ["/settings", "Settings"],
  ["/invite", "Invite classmates"],
];

function UserAvatar({
  photo,
  name,
  className,
  frame = "none",
  frameGlow = false,
}: {
  photo: string | null | undefined;
  name: string;
  className: string;
  frame?: ProfileFrameKey;
  frameGlow?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const inner =
    photo && !broken ? (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className="size-full rounded-full border border-line object-cover"
      />
    ) : (
      <span className="flex size-full items-center justify-center rounded-full bg-chip font-semibold text-ink">
        {initials(name)}
      </span>
    );
  if (frame !== "none") {
    return (
      <span className={`relative inline-flex shrink-0 ${className}`}>
        <span className="absolute inset-[21%] overflow-hidden rounded-full">
          {inner}
        </span>
        <ProfileFrame
          variant={frame}
          className="absolute inset-0 size-full"
          glow={frameGlow}
        />
      </span>
    );
  }
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className={`shrink-0 rounded-full border border-line object-cover ${className}`}
      />
    );
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-chip font-semibold text-ink ${className}`}
    >
      {initials(name)}
    </span>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-xl bg-lime text-on-primary shadow-[0_0_24px_-6px_var(--color-brand-glow)]">
        <Activity aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold tracking-tight text-ink">
          PESU Pulse
        </span>
        <span className="block text-[10px] uppercase tracking-[0.18em] text-dim">
          your class, in sync
        </span>
      </span>
    </div>
  );
}

