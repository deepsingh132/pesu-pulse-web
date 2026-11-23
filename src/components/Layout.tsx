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
  const { start: startPlatformTour } = usePlatformTour();
  const { data: chatData } = useApi<{ threads: ChatThread[] }>("/chat/threads", {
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
  const isChatPage = location.pathname === "/chat";
  const embedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("embed");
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

  const navItems = [NAV[0], NOTIFICATIONS_NAV, ...NAV.slice(1)].filter((item) => {
    if (item.to === "/duels") return showDuels;
    if (item.to === "/leaderboards") return showLeaderboards;
    if (item.to === "/rewards") return showRewards;
    return true;
  });

  if (embedded) {
    return (
      <div className="min-h-screen bg-base">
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
          <OfflineBanner />
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-base">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* desktop sidebar */}
      <aside
        aria-label="Primary"
        className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-line bg-sidebar px-4 py-6 backdrop-blur lg:flex"
      >
        <div className="px-2">
          <Brand />
        </div>

        <button
          type="button"
          data-tour="search"
          aria-keyshortcuts="Control+K Meta+K /"
          onClick={() => setPaletteOpen(true)}
          className="mt-5 flex w-full items-center gap-2 rounded-xl border border-line bg-elevated/50 px-3 py-2 text-left text-xs text-muted transition hover:border-line hover:bg-elevated hover:text-ink"
        >
          <Search className="size-3.5" aria-hidden="true" />
          <span>Search</span>
          <kbd className="ml-auto rounded border border-line bg-surface px-1 text-[10px] text-dim">
            ⌘K / Ctrl K
          </kbd>
        </button>

        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-line bg-elevated/40 px-3 py-1.5">
          <span className="text-[11px] text-dim">Appearance</span>
          <ThemeToggleButton className="size-8 border-0 bg-transparent" />
        </div>

        <Link
          to="/explore"
          data-tour="explore-link"
          className="sidebar-promo mt-2 flex items-center gap-2 rounded-xl border border-lime/25 bg-lime/[0.05] px-3 py-2 text-xs text-ink transition hover:bg-lime/10"
        >
          <Jago className="size-7" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Explore with Jago</span>
            <span className="block text-[10px] text-dim">Feature tours & shortcuts</span>
          </span>
        </Link>

        <button
          type="button"
          data-tour="tour-replay"
          onClick={startPlatformTour}
          className="sidebar-promo mt-2 flex items-center gap-2 rounded-xl border border-sky/25 bg-sky/[0.05] px-3 py-2 text-left text-xs text-ink transition hover:bg-sky/10"
        >
          <Sparkles className="size-4 text-sky" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Platform tour</span>
            <span className="block text-[10px] text-dim">Replay the full spotlight walkthrough</span>
          </span>
        </button>

        <nav
          aria-label="Main"
          data-tour="sidebar-nav"
          className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto pb-2"
        >
          {navItems.map(({ to, label, icon: Icon }) => {
            const badge =
              to === "/chat"
                ? unread
                : to === "/clubs"
                  ? clubUnread
                  : to === "/" || to === "/notifications"
                    ? updatesCount
                    : 0;
            return (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                cx(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
                  isActive
                    ? "bg-nav-active-bg text-nav-active-text shadow-[inset_0_0_0_1px_var(--color-nav-active-ring)]"
                    : "text-muted hover:bg-hover-subtle hover:text-ink",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cx(
                      "size-[18px]",
                      isActive
                        ? "text-nav-active-icon"
                        : "text-dim group-hover:text-muted",
                    )}
                  />
                  <span className="font-medium">{label}</span>
                  {hasNewFeature(to) && !isActive && badge === 0 ? (
                    <span
                      aria-hidden="true"
                      className="ml-auto size-1.5 rounded-full bg-sky"
                    />
                  ) : null}
                  {badge > 0 ? (
                    <span className="sr-only"> {badge} unread</span>
                  ) : null}
                  {to === "/chat" && unread > 0 ? (
                    <span aria-hidden="true" className="ml-auto rounded-full bg-lime px-1.5 text-[10px] font-bold leading-4 text-on-primary">
                      {unread}
                    </span>
                  ) : to === "/clubs" && clubUnread > 0 ? (
                    <span aria-hidden="true" className="ml-auto rounded-full bg-amber px-1.5 text-[10px] font-bold leading-4 text-surface">
                      {clubUnread}
                    </span>
                  ) : to === "/" && updatesCount > 0 ? (
                    <span aria-hidden="true" className="ml-auto rounded-full bg-sky px-1.5 text-[10px] font-bold leading-4 text-surface">
                      {updatesCount}
                    </span>
                  ) : isActive ? (
                    <span aria-hidden="true" className="ml-auto size-1.5 rounded-full bg-nav-active-icon" />
                  ) : null}
                </>
              )}
            </NavLink>
            );
          })}
        </nav>

        <div className="rounded-xl border border-line bg-elevated/50 p-3">
          <div className="flex items-center gap-2.5">
            <UserAvatar
              photo={user?.photo}
              name={user?.name ?? user?.email ?? "P"}
              className="size-9 text-xs"
              frame={profileFrame}
              frameGlow={cosmeticsOn && Boolean(user?.is_owner)}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-ink">
                {user?.name ?? "Student"}
              </p>
              <p className="truncate text-[11px] text-dim">{user?.email}</p>
            </div>
            <button
              type="button"
              aria-label="Sign out"
              onClick={() => void logout()}
              className="tap-target flex items-center justify-center rounded-md text-dim transition hover:bg-surface hover:text-danger"
            >
              <LogOut className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mt-3 px-1 text-[10px] leading-relaxed text-dim">
          Unofficial project. Not affiliated with PES University.
        </p>
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-line bg-base/85 px-3 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur lg:hidden">
        <Brand />
        <div className="flex items-center gap-1.5">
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
          <Link
            to="/explore"
            aria-label="Explore features with Jago"
            className="sidebar-promo tap-target flex items-center justify-center rounded-full border border-lime/30 bg-lime/10 text-ink transition hover:bg-lime/15"
          >
            <Jago className="size-7" />
          </Link>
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
            className="rounded-full focus-visible:outline-offset-4"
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
        className={cx("lg:pb-10 lg:pl-64", isChatPage ? "pb-0" : "pb-24")}
      >
        <div
          key={location.pathname}
          className={cx(
            "rise mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8",
            isChatPage ? "pb-2 pt-6 lg:pb-8 lg:pt-8" : "py-6 lg:py-8",
          )}
        >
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

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
}
