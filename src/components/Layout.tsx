import {
  Activity,
  Bell,
  BookOpen,
  Briefcase,
  CalendarDays,
  Compass,
  FileText,
  Gift,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Medal,
  MessageCircle,
  LogOut,
  Moon,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Sun,
  Swords,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../context/Auth";
import { isStaff } from "../lib/permissions";
import { OfflineBanner } from "./OfflineBanner";
import { EmailVerificationNotice } from "./EmailVerificationNotice";
import type { ChatThread } from "../lib/types";
import {
  ensureChatPushSubscription,
  notificationState,
} from "../lib/chatNotifications";
import { useApi } from "../lib/useApi";
import { useProfileFrame, type ProfileFrameKey } from "../lib/profileFrame";
import { initials } from "../lib/format";
import { CommandPalette } from "./CommandPalette";
import { MiniMessenger } from "./MiniMessenger";
import { ProfileFrame } from "./ProfileFrame";
import {
  HolidayOverlay,
  HolidaySantaHat,
  HolidayTree,
} from "./HolidayTheme";
import { useDiscovery } from "../context/Discovery";
import { holidayThemeEnabled } from "../lib/holiday";
import { useTheme } from "../lib/theme";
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
  "/placements": ["placement_tales"],
  "/settings": ["offline_mode", "low_data", "byok", "chat_privacy"],
};

const ADMIN_NAV = { to: "/admin", label: "Staff", icon: ShieldCheck };
const NOTIFICATIONS_NAV = {
  to: "/notifications",
  label: "Notifications",
  short: "Alerts",
  icon: Bell,
};
const EXPLORE_NAV = { to: "/explore", label: "Explore", icon: Compass };
const MATERIALS_NAV = { to: "/materials", label: "Materials", icon: FileText };
const PLACEMENTS_NAV = { to: "/placements", label: "Placements", icon: Briefcase };

// Longest prefix first so /study/12/review wins over /study.
const PAGE_TITLES: Array<[string, string]> = [
  ["/study-buddy", "Study Buddy"],
  ["/ai-tutor", "AI Tutor"],
  ["/share", "Shared inbox"],
  ["/explore", "Explore features"],
  ["/placements", "Placement Tales"],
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
  ["/admin/ops", "Staff operations"],
  ["/admin", "Staff console"],
  ["/settings", "Settings"],
  ["/invite", "Invite classmates"],
];

function UserAvatar({
  photo,
  name,
  className,
  frame = "none",
  frameGlow = false,
  variant = "default",
}: {
  photo: string | null | undefined;
  name: string;
  className: string;
  frame?: ProfileFrameKey;
  frameGlow?: boolean;
  variant?: "default" | "sidebar";
}) {
  const [broken, setBroken] = useState(false);
  const fallback =
    variant === "sidebar"
      ? "border border-line bg-elevated text-sky"
      : "bg-chip text-ink";
  const inner =
    photo && !broken ? (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className="size-full rounded-full border border-line object-cover"
      />
    ) : (
      <span
        className={`flex size-full items-center justify-center rounded-full font-semibold ${fallback}`}
      >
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
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${fallback} ${className}`}
    >
      {initials(name)}
    </span>
  );
}

function Brand({
  compact = false,
  holiday = false,
}: {
  compact?: boolean;
  holiday?: boolean;
}) {
  return (
    <div className="relative flex min-w-0 items-center gap-2.5">
      {holiday && !compact ? <HolidaySantaHat /> : null}
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-lime text-on-primary">
        <Activity aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </span>
      <span className="flex min-w-0 flex-col gap-px">
        <span className="block truncate text-[15px] font-semibold leading-5 tracking-[-0.01em] text-ink">
          PESU Pulse
        </span>
        {!compact ? (
          <span className="block text-[9px] font-semibold uppercase leading-3 tracking-[0.12em] text-dim">
            Your class, in sync
          </span>
        ) : null}
      </span>
    </div>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const localFrame = useProfileFrame();
  const platform = user?.platform_features ?? {};
  const gamificationOn = user?.gamification_enabled ?? true;
  const showDuels = gamificationOn && (platform.duels ?? true);
  const showLeaderboards = gamificationOn && (platform.leaderboards ?? false);
  const showRewards = gamificationOn && (platform.rewards ?? false);
  const cosmeticsOn = gamificationOn && showRewards;
  const profileFrame = (
    cosmeticsOn ? (user?.profile_frame ?? localFrame) : "none"
  ) as ProfileFrameKey;
  const { states: discoveryStates } = useDiscovery();
  const {
    resolved: resolvedTheme,
    mode: themeMode,
    toggle: toggleTheme,
  } = useTheme();
  const {
    data: chatData,
    refetch: refetchChatThreads,
  } = useApi<{ threads: ChatThread[] }>("/chat/threads", {
    pollMs: 30_000,
  });
  const { data: updatesData, refetch: refetchUpdates } = useApi<{
    count: number;
  }>("/updates/count", { pollMs: 60_000 });
  const updatesCount = updatesData?.count ?? 0;
  const unread = (chatData?.threads ?? [])
    .filter((thread) => thread.kind !== "club")
    .reduce((total, thread) => total + thread.unread, 0);
  const clubUnread = (chatData?.threads ?? [])
    .filter((thread) => thread.kind === "club")
    .reduce((total, thread) => total + thread.unread, 0);
  const location = useLocation();
  const clubRoomParam = new URLSearchParams(location.search).get("club") ?? "";
  const isChatPage =
    location.pathname === "/chat" ||
    (location.pathname === "/clubs" && /^\d+$/.test(clubRoomParam));
  const embedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("embed");
  const holidayEnabled = !embedded && holidayThemeEnabled();
  const holidayHome = holidayEnabled && location.pathname === "/";
  const hasNewFeature = (to: string) =>
    (NAV_FEATURES[to] ?? []).some((key) => {
      const state = discoveryStates[key];
      return !state?.seen_at && !state?.dismissed_at && !state?.completed_at;
    });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);
  const firstRoute = useRef(true);
  const pageTitle =
    PAGE_TITLES.find(
      ([prefix]) =>
        location.pathname === prefix ||
        location.pathname.startsWith(`${prefix}/`),
    )?.[1] ?? "Today";

  useEffect(() => {
    document.title =
      pageTitle === "Today" ? "PESU Pulse" : `${pageTitle} · PESU Pulse`;
  }, [pageTitle]);

  // Move focus to the page so screen readers announce the new route instead of
  // leaving focus on a nav link.
  useEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false;
      return;
    }
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  useEffect(() => {
    if (embedded) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      // "/" opens search from anywhere except a text field, matching the
      // convention students already expect from docs and mail apps.
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT"
      ) {
        return;
      }
      event.preventDefault();
      setPaletteOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [embedded]);

  // If permission was granted on a previous visit, make sure this browser is
  // still registered for background Web Push (installed PWA, desktop browser).
  const pushSyncAt = useRef(0);
  useEffect(() => {
    if (!user || embedded || notificationState() !== "granted") return;
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - pushSyncAt.current < 60_000) return;
      pushSyncAt.current = Date.now();
      void ensureChatPushSubscription();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);
    };
  }, [user, embedded]);

  useEffect(() => {
    const onSeen = () => void refetchUpdates(true);
    window.addEventListener("pesu:updates-seen", onSeen);
    return () => window.removeEventListener("pesu:updates-seen", onSeen);
  }, [refetchUpdates]);

  const primaryItems = [
    NAV[0],
    NAV[1],
    NAV[2],
    NAV[3],
    NAV[7],
    MATERIALS_NAV,
    NAV[8],
    NAV[9],
    NAV[10],
  ].filter((item) => {
    if (item.to === "/duels") return showDuels;
    if (item.to === "/leaderboards") return showLeaderboards;
    if (item.to === "/rewards") return showRewards;
    return true;
  });
  const moreItems = [
    NOTIFICATIONS_NAV,
    EXPLORE_NAV,
    PLACEMENTS_NAV,
    ...(isStaff(user) ? [ADMIN_NAV] : []),
    NAV[4],
    NAV[5],
    NAV[6],
    NAV[11],
  ];

  const renderDesktopNavLink = (item: {
    to: string;
    label: string;
    icon: LucideIcon;
  }) => {
    const { to, label, icon: Icon } = item;
    const badge =
      to === "/chat"
        ? unread
        : to === "/clubs"
          ? clubUnread
          : to === "/"
            ? updatesCount
            : 0;
    const showNewDot = hasNewFeature(to) && badge === 0;
    return (
      <NavLink
        key={to}
        to={to}
        end={to === "/"}
        className={({ isActive }) =>
          cx(
            "group flex w-full items-center gap-2.5 rounded-[10px] border px-2.5 text-[13px] leading-[18px] transition",
            holidayHome ? "h-9" : "h-10",
            isActive
              ? "border-lime/[0.24] bg-lime/[0.08] font-semibold text-ink"
              : "border-transparent font-medium text-muted hover:bg-hover-subtle hover:text-ink",
          )
        }
      >
        {({ isActive }) => (
          <>
            <Icon
              className={cx(
                "size-[18px] shrink-0",
                isActive ? "text-lime" : "text-muted group-hover:text-ink",
              )}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {badge > 0 ? (
              <>
                <span className="sr-only"> {badge} unread</span>
                <span
                  aria-hidden="true"
                  className={cx(
                    "inline-flex h-[18px] min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-medium leading-3 text-on-primary",
                    to === "/clubs"
                      ? "bg-amber"
                      : to === "/chat"
                        ? "bg-lime"
                        : "bg-sky",
                  )}
                >
                  {badge > 99 ? "99+" : badge}
                </span>
              </>
            ) : isActive ? (
              <span
                aria-hidden="true"
                className="size-[5px] shrink-0 rounded-full bg-lime"
              />
            ) : showNewDot ? (
              <span
                aria-hidden="true"
                className="size-1.5 shrink-0 rounded-full bg-sky"
              />
            ) : null}
          </>
        )}
      </NavLink>
    );
  };

  if (embedded) {
    return (
      <div className="min-h-screen bg-canvas">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <p aria-live="polite" className="sr-only">
          {pageTitle}
        </p>
        <main
          id="main-content"
          ref={mainRef}
          key={location.pathname}
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4"
        >
          {/* embed=1 is only used by the native Android WebView, whose floating
              glass tab bar must not cover the end of the page. Ordinary
              browser clients keep the original padding. */}
          <EmailVerificationNotice />
          <OfflineBanner />
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* desktop sidebar */}
      <aside
        aria-label="Primary"
        className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-line bg-surface pb-5 pl-4 pr-[15px] pt-6 lg:flex"
      >
        <div className="shrink-0">
          <Brand holiday={holidayEnabled} />
        </div>

        <div className="mt-5 flex h-9 shrink-0 items-center gap-2">
          <button
            type="button"
            data-tour="search"
            aria-keyshortcuts="Control+K Meta+K /"
            data-tooltip="Search"
            data-tooltip-variant="shortcut"
            data-tooltip-shortcut="⌘K|Ctrl K"
            onClick={() => setPaletteOpen(true)}
            className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-line bg-elevated px-2.5 text-left text-xs font-medium leading-4 text-muted transition hover:bg-hover hover:text-ink"
          >
            <Search className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Search</span>
            <kbd
              aria-hidden="true"
              className="ml-auto shrink-0 rounded-lg border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium leading-3 text-dim"
            >
              ⌘K
            </kbd>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${
              resolvedTheme === "light" ? "dark" : "light"
            } mode`}
            data-tooltip={`${resolvedTheme === "light" ? "Light" : "Dark"} mode${
              themeMode === "system" ? " (system)" : ""
            } — switch to ${resolvedTheme === "light" ? "dark" : "light"}`}
            className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-line bg-elevated text-muted transition hover:bg-hover hover:text-ink"
          >
            {resolvedTheme === "light" ? (
              <Sun className="size-[15px]" aria-hidden="true" />
            ) : (
              <Moon className="size-[15px]" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav
          aria-label="Main"
          data-tour="sidebar-nav"
          className={cx(
            "mt-5 flex min-h-0 flex-1 flex-col overflow-y-auto pb-2",
            holidayHome ? "gap-5" : "gap-7",
          )}
        >
          <div className={cx("flex flex-col", holidayHome ? "gap-0.5" : "gap-1")}>
            {primaryItems.map(renderDesktopNavLink)}
          </div>
          <div className="flex flex-col gap-2">
            <p className="px-2.5 text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
              More
            </p>
            <div className={cx("flex flex-col", holidayHome ? "gap-0.5" : "gap-1")}>
              {moreItems.map(renderDesktopNavLink)}
            </div>
          </div>
        </nav>

        {holidayHome ? <HolidayTree /> : null}

        <div className="mt-4 shrink-0">
          <div className="h-px w-full bg-line" aria-hidden="true" />
          <div className="mt-3 flex min-h-8 items-center">
            <UserAvatar
              photo={user?.photo}
              name={user?.name ?? user?.email ?? "P"}
              className="mr-2.5 size-8 text-[11px]"
              frame={profileFrame}
              frameGlow={cosmeticsOn && Boolean(user?.is_owner)}
              variant="sidebar"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold leading-4 text-ink">
                {user?.name ?? "Student"}
              </p>
              <p className="truncate text-[10px] font-normal leading-[14px] text-dim">
                {user?.email}
              </p>
            </div>
            <button
              type="button"
              aria-label="Sign out"
              data-tooltip="Sign out"
              onClick={() => void logout()}
              className="-mr-1 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-dim transition hover:bg-elevated hover:text-danger"
            >
              <LogOut className="size-[15px]" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-3 text-[10px] font-normal leading-[14px] text-dim">
            Unofficial project. Not affiliated with PES University.
          </p>
        </div>
      </aside>

      {/* mobile top bar: compact brand + the three essentials */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-line bg-canvas/85 px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] backdrop-blur lg:hidden">
        <Brand compact />
        <div className="flex shrink-0 items-center gap-1.5">
          <NavLink
            to="/notifications"
            aria-label={
              updatesCount > 0
                ? `Notifications ${updatesCount} unread`
                : "Notifications"
            }
            className={({ isActive }) =>
              cx(
                "tap-target relative flex items-center justify-center rounded-full border border-line",
                isActive ? "text-lime" : "text-muted",
              )
            }
          >
            <Bell className="size-4" aria-hidden="true" />
            {updatesCount > 0 ? (
              <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-4 rounded-full bg-sky px-1 text-center text-[9px] font-bold leading-4 text-surface">
                {updatesCount > 99 ? "99+" : updatesCount}
              </span>
            ) : null}
          </NavLink>
          <button
            type="button"
            aria-label="Search"
            aria-keyshortcuts="Control+K Meta+K /"
            onClick={() => setPaletteOpen(true)}
            className="tap-target flex items-center justify-center rounded-full border border-line text-muted transition hover:text-ink"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>
          <NavLink
            to="/settings"
            aria-label="Settings and profile"
            className="tap-target flex items-center justify-center rounded-full focus-visible:outline-offset-4"
          >
            <UserAvatar
              photo={user?.photo}
              name={user?.name ?? user?.email ?? "P"}
              className="size-9 text-[11px]"
              frame={profileFrame}
              frameGlow={cosmeticsOn && Boolean(user?.is_owner)}
            />
          </NavLink>
        </div>
      </header>

      <p aria-live="polite" className="sr-only">
        {pageTitle}
      </p>
      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className={cx("lg:pb-10 lg:pl-[248px]", isChatPage ? "pb-0" : "pb-24")}
      >
        <div
          key={location.pathname}
          className={cx(
            "rise mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8",
            isChatPage ? "pb-2 pt-6 lg:pb-8 lg:pt-8" : "py-6 lg:py-8",
          )}
        >
          <EmailVerificationNotice />
          <OfflineBanner />
          <Outlet />
        </div>
      </main>

      {/* mobile bottom nav */}
      <nav
        aria-label="Main"
        data-tour="mobile-nav"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-8">
          {MOBILE_NAV.map(({ to, short, icon: Icon }) => {
            const badge =
              to === "/chat"
                ? unread
                : to === "/clubs"
                  ? clubUnread
                  : to === "/" || to === "/notifications"
                    ? updatesCount
                    : 0;
            const mobileActive =
              location.pathname === to ||
              (to !== "/" && location.pathname.startsWith(`${to}/`));
            return (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                cx(
                  "flex min-h-14 flex-col items-center justify-center gap-1 py-2 text-[10px] transition",
                  isActive ? "text-lime" : "text-dim",
                )
              }
            >
              <span className="relative">
                <Icon className="size-5" aria-hidden="true" />
                {hasNewFeature(to) && !mobileActive && badge === 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute -left-1 -top-0.5 size-1.5 rounded-full bg-sky"
                  />
                ) : null}
                {to === "/chat" && unread > 0 ? (
                  <span aria-hidden="true" className="absolute -right-2 -top-1 min-w-3 rounded-full bg-lime px-1 text-[8px] font-bold leading-3 text-on-primary">
                    {unread}
                  </span>
                ) : to === "/clubs" && clubUnread > 0 ? (
                  <span aria-hidden="true" className="absolute -right-2 -top-1 min-w-3 rounded-full bg-amber px-1 text-[8px] font-bold leading-3 text-surface">
                    {clubUnread}
                  </span>
                ) : to === "/" && updatesCount > 0 ? (
                  <span aria-hidden="true" className="absolute -right-2 -top-1 min-w-3 rounded-full bg-sky px-1 text-[8px] font-bold leading-3 text-surface">
                    {updatesCount}
                  </span>
                ) : null}
              </span>
              {short}
              {badge > 0 ? <span className="sr-only"> {badge} unread</span> : null}
            </NavLink>
            );
          })}
        </div>
      </nav>

      {holidayHome ? <HolidayOverlay /> : null}

      {!isChatPage ? (
        <MiniMessenger
          threads={chatData?.threads ?? []}
          threadsReady={Boolean(chatData)}
          refetchThreads={refetchChatThreads}
        />
      ) : null}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
}
