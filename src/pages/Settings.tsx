import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Download,
  Keyboard,
  LayoutGrid,
  LockKeyhole,
  Monitor,
  Moon,
  Sun,
  Palette,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Target,
  Trash2,
  Trophy,
  Smartphone,
  Sparkles,
  UserX,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { InviteCard } from "../components/InviteCard";
import { ActiveSessions } from "../components/ActiveSessions";
import { MfaSettings } from "../components/MfaSettings";
import { ByokManager } from "../components/ByokManager";
import { ProgressPanel } from "../components/ProgressPanel";

import { LinkPesuForm } from "../components/LinkPesuForm";
import {
  currentPushEndpoint,
  enableChatNotifications,
  ensureChatPushSubscription,
  notificationState,
  type NotificationState,
} from "../lib/chatNotifications";
import { useInstallPrompt } from "../lib/useInstallPrompt";
import { useTheme } from "../lib/theme";
import { ACCENTS } from "../lib/accent";
import { clearOfflineData, useOffline } from "../lib/offline";
import { useLowData } from "../lib/lowData";
import {
  Field,
  Input,
  Modal,
  ModalButton,
  Skeleton,
  cx,
} from "../components/ui";
import { useAuth } from "../context/Auth";
import { usePlatformTour } from "../context/PlatformTour";
import { useToast } from "../context/Toast";
import {
  getReduceMotion,
  getTextSize,
  setReduceMotion,
  setTextSize,
  type TextSize,
} from "../lib/a11y";
import { ApiError, api } from "../lib/api";
import { relativeTime } from "../lib/format";
import type {
  AiTutorStatus,
  FeatureKey,
  NotificationPrefs,
  PushDeviceStatus,
  PushStatus,
  SettingsPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const FEATURES: {
  key: FeatureKey;
  label: string;
  description: string;
}[] = [
  {
    key: "attendance_overview",
    label: "Attendance overview",
    description: "Ring chart, overall percentage, trend and bunk count.",
  },
  {
    key: "bunk_calculator",
    label: "Bunk budget",
    description: "Per-subject list of how many classes you can skip.",
  },
  {
    key: "today_classes",
    label: "Today's classes",
    description: "Your timetable for the day with live present/absent status.",
  },
  {
    key: "attendance_table",
    label: "Subject breakdown table",
    description: "Raw counts, percentages, budgets and projections in a table.",
  },
  {
    key: "low_attendance_banner",
    label: "Low attendance banner",
    description: "Red warning at the top when a subject is below your alert line.",
  },
  {
    key: "isa_marks",
    label: "ISA marks",
    description: "Internal assessment marks per subject.",
  },
  {
    key: "esa_results",
    label: "ESA results",
    description: "Finalised end-semester grades.",
  },
  {
    key: "semester_grades",
    label: "Semester grades",
    description: "SGPA, CGPA and the grade card.",
  },
  {
    key: "seating",
    label: "Exam seating",
    description: "Room and time for upcoming assessments.",
  },
  {
    key: "calendar",
    label: "Academic calendar",
    description: "Holidays, exam windows and academic dates.",
  },
];

export function SettingsPage() {
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const offline = useOffline();
  const { enabled: lowData, setEnabled: setLowData } = useLowData();
  const install = useInstallPrompt();
  const isIOS =
    typeof navigator !== "undefined" &&
    /iPad|iPhone|iPod/.test(navigator.userAgent);
  const toast = useToast();
  const { user, refresh: refreshUser, logout } = useAuth();
  const { start: startPlatformTour } = usePlatformTour();
  const { data, loading, refetch } = useApi<SettingsPayload>("/settings");
  const { data: aiStatus, refetch: refetchAi } = useApi<AiTutorStatus>("/ai/status");

  const [pushStatus, setPushStatus] = useState<PushStatus | null>(null);
  const [thisEndpoint, setThisEndpoint] = useState<string | null>(null);
  const [deviceChecked, setDeviceChecked] = useState(false);
  const [registeringPush, setRegisteringPush] = useState(false);

  const [target, setTarget] = useState(75);
  const [threshold, setThreshold] = useState(75);
  const [semEnd, setSemEnd] = useState("");
  const [interval, setIntervalMinutes] = useState(15);
  const [features, setFeatures] = useState<Record<FeatureKey, boolean> | null>(null);
  const [digestTime, setDigestTime] = useState("08:00");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState("overview");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showLink, setShowLink] = useState(false);
  const [textSize, setTextSizeState] = useState<TextSize>(() => getTextSize());
  const [reduceMotion, setReduceMotionState] = useState(() => getReduceMotion());
  const [notifyPermission, setNotifyPermission] =
    useState<NotificationState>(notificationState());
  const [profileBio, setProfileBio] = useState("");
  const [profileVisibility, setProfileVisibility] = useState<
    "everyone" | "course" | "section" | "nobody"
  >("everyone");
  const [profileShowAchievements, setProfileShowAchievements] = useState(true);
  const [profileShowStats, setProfileShowStats] = useState(true);
  const [quietStart, setQuietStart] = useState("22:00");
  const [quietEnd, setQuietEnd] = useState("07:00");
  const [dailyCap, setDailyCap] = useState("25");
  const [testingPush, setTestingPush] = useState(false);
  const [testingClosed, setTestingClosed] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordCode, setPasswordCode] = useState("");
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (!data) return;
    setTarget(data.target_pct);
    setThreshold(data.alert_threshold);
    setSemEnd(data.sem_end_date ?? "");
    setIntervalMinutes(data.sync_interval_minutes);
    setDigestTime(data.digest_time);
    setFeatures(data.features);
    setProfileBio(data.profile_bio);
    setProfileVisibility(data.profile_visibility);
    setProfileShowAchievements(data.profile_show_achievements);
    setProfileShowStats(data.profile_show_stats);
    setQuietStart(data.notification_prefs.quiet_start);
    setQuietEnd(data.notification_prefs.quiet_end);
    setDailyCap(String(data.notification_prefs.daily_cap));
  }, [data]);

  async function toggleGamification(value: boolean) {
    setBusy("gamification");
    try {
      await api.patch("/settings", { gamification_enabled: value });
      await refreshUser();
      await refetch(true);
      toast.push(
        value
          ? "Gamification is back on."
          : "Gamification paused. Your progress is safe in the machine.",
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not change gamification.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function patch(body: Record<string, unknown>, message?: string) {
    try {
      await api.patch("/settings", body);
      await refetch(true);
      if (message) toast.push(message, "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Save failed", "error");
    }
  }

  async function loadPushStatus() {
    try {
      const endpoint =
        notificationState() === "granted" ? await currentPushEndpoint() : null;
      setThisEndpoint(endpoint);
      const status = await api.get<PushStatus>(
        `/notifications/status${
          endpoint ? `?endpoint=${encodeURIComponent(endpoint)}` : ""
        }`,
      );
      setPushStatus(status);
    } catch {
      /* the card still works; the test button reports real failures */
    } finally {
      setDeviceChecked(true);
    }
  }

  useEffect(() => {
    if (!user) return;
    void loadPushStatus();
    const refresh = () => {
      if (document.visibilityState === "visible") void loadPushStatus();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function registerThisDevice() {
    setRegisteringPush(true);
    try {
      const ok = await ensureChatPushSubscription();
      if (ok) {
        toast.push("This device is registered for push notifications", "success");
        window.dispatchEvent(new Event("pesu:push-changed"));
      } else {
        toast.push(
          "Could not register this device. Allow notifications, then try again.",
          "error",
        );
      }
      await loadPushStatus();
    } finally {
      setRegisteringPush(false);
    }
  }

  async function enableMessageNotifications() {
    const result = await enableChatNotifications();
    setNotifyPermission(result);
    if (result === "granted") {
      await loadPushStatus();
      window.dispatchEvent(new Event("pesu:push-changed"));
      toast.push("Push notifications enabled on this device", "success");
    } else if (result === "denied") {
      toast.push("Notifications are blocked in your browser settings", "error");
    } else if (result === "unsupported") {
      toast.push("This browser does not support notifications", "error");
    }
  }

  function patchNotifications(partial: Partial<NotificationPrefs>) {
    void patch({ notification_prefs: partial });
  }

  async function saveQuietHours() {
    const cap = Math.max(0, Math.min(100, Number(dailyCap) || 25));
    setDailyCap(String(cap));
    await patch(
      {
        notification_prefs: {
          quiet_start: quietStart,
          quiet_end: quietEnd,
          daily_cap: cap,
        },
      },
      "Notification schedule saved",
    );
  }

  async function sendTestPush() {
    setTestingPush(true);
    try {
      const result = await api.post<{
        sent: number;
        reason: string | null;
        devices: PushDeviceStatus[];
      }>("/notifications/test");
      if (result.sent > 0) {
        toast.push("Test push sent to your registered devices", "success");
      } else {
        toast.push(result.reason || "No registered push device", "error");
      }
      await loadPushStatus();
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not send the test push",
        "error",
      );
    } finally {
      setTestingPush(false);
    }
  }

  async function testClosedApp() {
    setTestingClosed(true);
    try {
      const result = await api.post<{
        sent: number;
        scheduled?: boolean;
        delay?: number;
        reason: string | null;
      }>("/notifications/test?delay=20");
      if (result.scheduled) {
        toast.push(
          "Test scheduled in 20 seconds — close PESU Pulse now",
          "success",
        );
        window.setTimeout(() => void loadPushStatus(), 26_000);
      } else {
        toast.push(result.reason || "Could not schedule the test", "error");
      }
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not schedule the test",
        "error",
      );
    } finally {
      setTestingClosed(false);
    }
  }

  async function savePreferences() {
    setSaving(true);
    try {
      await api.patch("/settings", {
        target_pct: target,
        alert_threshold: threshold,
        sem_end_date: semEnd || null,
        sync_interval_minutes: interval,
      });
      await refetch(true);
      toast.push("Preferences saved", "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleFeature(key: FeatureKey, value: boolean) {
    setFeatures((prev) => (prev ? { ...prev, [key]: value } : prev));
    try {
      await api.patch("/settings", { features: { [key]: value } });
    } catch (err) {
      setFeatures((prev) => (prev ? { ...prev, [key]: !value } : prev));
      toast.push(err instanceof ApiError ? err.message : "Could not save", "error");
    }
  }

  async function syncNow(full = false) {
    setBusy("sync");
    try {
      const result = await api.post<{ subjects: number; lectures: number }>(
        full ? "/pesu/sync?full=true" : "/pesu/sync",
      );
      toast.push(`Synced ${result.subjects} subjects`, "success");
      await refreshUser();
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Sync failed", "error");
    } finally {
      setBusy(null);
    }
  }

  async function unlink() {
    if (!window.confirm("Unlink PESU Academy? All cached attendance is deleted.")) return;
    setBusy("unlink");
    try {
      await api.del("/pesu/link");
      await refreshUser();
      await refetch(true);
      toast.push("PESU account unlinked", "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Unlink failed", "error");
    } finally {
      setBusy(null);
    }
  }

  async function downloadExport() {
    setBusy("export");
    try {
      const response = await fetch("/api/account/export", {
        credentials: "include",
      });
      if (!response.ok) {
        let message = "Could not prepare your export.";
        try {
          const body = (await response.json()) as { detail?: string };
          if (body?.detail) message = body.detail;
        } catch {
          /* keep default */
        }
        throw new ApiError(response.status, message);
      }
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") || "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match?.[1] || "pesu-pulse-export.json";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.push("Account export downloaded", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not download your export.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  function openDeleteAccount() {
    setDeletePassword("");
    setDeleteCode("");
    setDeleteError(null);
    setDeleteOpen(true);
  }

  async function deleteAccount(event: React.FormEvent) {
    event.preventDefault();
    setDeleteError(null);
    setDeleteBusy(true);
    try {
      await api.post("/account/delete", {
        password: deletePassword,
        code: deleteCode,
      });
      setDeleteOpen(false);
      toast.push("Account deleted", "success");
      try {
        await logout();
      } catch {
        /* local state is cleared even if the logout call fails */
      }
      window.location.assign("/login");
    } catch (err) {
      setDeleteError(
        err instanceof ApiError
          ? err.message
          : "Could not delete your account. Try again.",
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    try {
      await api.post("/settings/test-email", {});
      toast.push("Test email sent — check your inbox", "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Send failed", "error");
    } finally {
      setTesting(false);
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setChanging(true);
    try {
      await api.post("/auth/password", {
        current_password: currentPassword,
        new_password: newPassword,
        code: passwordCode,
      });
      setCurrentPassword("");
      setNewPassword("");
      setPasswordCode("");
      toast.push("Password updated", "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Update failed", "error");
    } finally {
      setChanging(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!data) return null;

  const platform = user?.platform_features ?? {};
  const gamificationOn = data.gamification_enabled;
  const showAchievements = gamificationOn && (platform.achievements ?? true);
  const showStreaks = gamificationOn && (platform.streak_xp ?? true);
  const showLeaderboards =
    gamificationOn && (platform.leaderboards ?? false);
  const showRewards = gamificationOn && (platform.rewards ?? false);
  const linked = user?.linked ?? false;
  const currentDevice =
    pushStatus?.items?.find((device) => device.current) ?? null;
  const thisDeviceRegistered = Boolean(currentDevice);
  const thisDevicePending = Boolean(thisEndpoint) && !thisDeviceRegistered;

  const userInitials = (user?.name ?? "Student")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const primaryFeatureKeys: FeatureKey[] = [
    "attendance_overview",
    "today_classes",
    "bunk_calculator",
    "isa_marks",
    "semester_grades",
    "calendar",
  ];
  const primaryFeaturesOrdered = [
    FEATURES.find((feature) => feature.key === "attendance_overview"),
    FEATURES.find((feature) => feature.key === "today_classes"),
    FEATURES.find((feature) => feature.key === "bunk_calculator"),
    FEATURES.find((feature) => feature.key === "isa_marks"),
    FEATURES.find((feature) => feature.key === "semester_grades"),
    FEATURES.find((feature) => feature.key === "calendar"),
  ].filter(Boolean) as (typeof FEATURES)[number][];
  const featureLabel = (feature: (typeof FEATURES)[number]) =>
    feature.key === "bunk_calculator" ? "Bunk calculator" : feature.label;
  const isOverview = activeSection === "overview";
  const showCategory = (key: string) =>
    isOverview || activeSection === key;

  function selectSection(key: string) {
    setActiveSection(key);
    window.requestAnimationFrame(() => {
      document
        .getElementById("settings-content")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink sm:text-[30px] sm:leading-9 sm:tracking-[-0.02em]">
            Settings
          </h1>
          <p className="mt-0.5 text-[13px] leading-5 text-muted">
            <span className="sm:hidden">
              Targets, notifications, privacy and appearance.
            </span>
            <span className="hidden sm:inline">
              Tune targets, notifications, privacy and appearance — changes
              save automatically.
            </span>
          </p>
        </div>
        <span className="hidden shrink-0 items-center rounded-full bg-lime/10 px-2.5 py-1 text-[11px] font-semibold leading-4 text-lime sm:inline-flex">
          {saving ? "Saving…" : "All changes saved"}
        </span>
      </header>

      <div className="flex items-center gap-2 rounded-[14px] border border-line bg-surface px-3 py-2.5 sm:hidden">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime/10 text-[11px] font-semibold leading-4 text-lime">
          {userInitials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold leading-5 text-ink">
            {user?.name ?? "Student"}
          </p>
          <p className="truncate text-[10px] leading-[14px] text-dim">
            {user?.email ?? data.email}
          </p>
        </div>
        <Pill tone="lime">Approved</Pill>
      </div>

      <div className="space-y-1 lg:hidden">
        <label
          htmlFor="settings-category"
          className="block text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim"
        >
          Settings section
        </label>
        <select
          id="settings-category"
          value={activeSection}
          onChange={(event) => selectSection(event.target.value)}
          className="h-11 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] font-medium leading-[18px] text-ink outline-none focus:border-lime/60"
        >
          <option value="overview">Overview — all settings</option>
          <option value="account">Account &amp; PESU</option>
          <option value="notifications">Notifications</option>
          <option value="privacy">Privacy &amp; Chat</option>
          <option value="attendance">Attendance target</option>
          <option value="widgets">Dashboard widgets</option>
          <option value="ai-tutor">AI Tutor</option>
          <option value="appearance">Appearance</option>
          <option value="data">Data &amp; account</option>
          <option value="trust">Trust &amp; privacy</option>
        </select>
      </div>

      <div className="flex items-start gap-4">
        <aside className="sticky top-4 hidden w-[232px] shrink-0 rounded-[14px] border border-line bg-surface p-2 lg:block">
          <div className="flex items-center gap-2 p-2">
            <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-lime/10 text-[11px] font-semibold leading-4 text-lime">
              {userInitials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold leading-4 text-ink">
                {user?.name ?? "Student"}
              </p>
              <p className="truncate text-[10px] leading-[14px] text-dim">
                {user?.email ?? data.email}
              </p>
            </div>
          </div>
          <div className="h-px bg-line" />
          <nav aria-label="Settings sections" className="mt-1 flex flex-col gap-0.5">
            {(
              [
                ["overview", "Overview", LayoutGrid],
                ["account", "Account & PESU", Users],
                ["notifications", "Notifications", BellRing],
                ["privacy", "Privacy & Chat", ShieldCheck],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                type="button"
                key={key}
                onClick={() => selectSection(key)}
                aria-current={activeSection === key ? "true" : undefined}
                className={cx(
                  "group flex h-10 w-full items-center gap-2.5 rounded-[10px] border px-2.5 text-left text-[13px] leading-[18px] transition",
                  activeSection === key
                    ? "border-lime/[0.24] bg-lime/[0.08] font-semibold text-ink"
                    : "border-transparent font-medium text-muted hover:bg-hover-subtle hover:text-ink",
                )}
              >
                <Icon
                  className={cx(
                    "size-[18px] shrink-0",
                    activeSection === key ? "text-lime" : "text-muted group-hover:text-ink",
                  )}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {activeSection === key ? (
                  <span
                    aria-hidden="true"
                    className="size-[5px] shrink-0 rounded-full bg-lime"
                  />
                ) : null}
              </button>
            ))}
            <p className="mt-1.5 px-2.5 text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
              Study &amp; device
            </p>
            {(
              [
                ["attendance", "Attendance target", Target],
                ["widgets", "Dashboard widgets", LayoutGrid],
                ["ai-tutor", "AI Tutor", Sparkles],
                ["appearance", "Appearance", Sun],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                type="button"
                key={key}
                onClick={() => selectSection(key)}
                aria-current={activeSection === key ? "true" : undefined}
                className={cx(
                  "group flex h-10 w-full items-center gap-2.5 rounded-[10px] border px-2.5 text-left text-[13px] leading-[18px] transition",
                  activeSection === key
                    ? "border-lime/[0.24] bg-lime/[0.08] font-semibold text-ink"
                    : "border-transparent font-medium text-muted hover:bg-hover-subtle hover:text-ink",
                )}
              >
                <Icon
                  className={cx(
                    "size-[18px] shrink-0",
                    activeSection === key ? "text-lime" : "text-muted group-hover:text-ink",
                  )}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {activeSection === key ? (
                  <span
                    aria-hidden="true"
                    className="size-[5px] shrink-0 rounded-full bg-lime"
                  />
                ) : null}
              </button>
            ))}
            <p className="mt-1.5 px-2.5 text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
              Data
            </p>
            {(
              [
                ["data", "Data & account", Download],
                ["trust", "Trust & privacy", ShieldCheck],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                type="button"
                key={key}
                onClick={() => selectSection(key)}
                aria-current={activeSection === key ? "true" : undefined}
                className={cx(
                  "group flex h-10 w-full items-center gap-2.5 rounded-[10px] border px-2.5 text-left text-[13px] leading-[18px] transition",
                  activeSection === key
                    ? "border-lime/[0.24] bg-lime/[0.08] font-semibold text-ink"
                    : "border-transparent font-medium text-muted hover:bg-hover-subtle hover:text-ink",
                )}
              >
                <Icon
                  className={cx(
                    "size-[18px] shrink-0",
                    activeSection === key ? "text-lime" : "text-muted group-hover:text-ink",
                  )}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {activeSection === key ? (
                  <span
                    aria-hidden="true"
                    className="size-[5px] shrink-0 rounded-full bg-lime"
                  />
                ) : null}
              </button>
            ))}
          </nav>
        </aside>

        <div id="settings-content" className="min-w-0 flex-1 scroll-mt-24 space-y-4">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {showCategory("account") ? (
            <SettingsCard
              className={isOverview ? undefined : "xl:col-span-2"}
              id="settings-account"
              tour="settings-security"
              title="Account & PESU"
              subtitle={
                linked
                  ? `${user?.srn ?? "PESU Academy"} · ${user?.class_name ?? "Student"}`
                  : "Link your PESU Academy account"
              }
              icon={<Users className="size-4" aria-hidden="true" />}
              tone="lime"
              action={
                <Pill tone={linked ? (user?.needs_relogin ? "amber" : "lime") : "muted"}>
                  {linked
                    ? user?.needs_relogin
                      ? "Re-link needed"
                      : "Connected"
                    : "Offline"}
                </Pill>
              }
            >
              {linked && !showLink ? (
                <>
                  <div className="space-y-0.5 rounded-[10px] bg-elevated px-2.5 py-2 text-[11px] leading-4">
                    <Row label="Student" value={user?.name ?? "—"} />
                    <Row label="SRN" value={user?.srn ?? "—"} />
                    <Row label="Class" value={user?.class_name ?? "—"} />
                    <Row label="Last sync" value={relativeTime(data.last_sync_at)} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <SBtn
                      onClick={() => void syncNow()}
                      loading={busy === "sync"}
                    >
                      <RefreshCw className="size-3.5" aria-hidden="true" /> Sync now
                    </SBtn>
                    <SBtn variant="secondary" onClick={() => setShowLink(true)}>
                      Re-link
                    </SBtn>
                    <SBtn
                      variant="ghost"
                      onClick={() => void unlink()}
                      loading={busy === "unlink"}
                    >
                      Unlink
                    </SBtn>
                  </div>
                  <p className="text-[10px] leading-[14px] text-dim">
                    {user?.mfa_enabled ? "2FA on" : "2FA off"} · Password, MFA,
                    sessions &amp; invites in account controls below
                  </p>
                </>
              ) : (
                <>
                  <LinkPesuForm
                    onLinked={async () => {
                      setShowLink(false);
                      await refreshUser();
                      await refetch(true);
                    }}
                  />
                  {linked ? (
                    <button
                      type="button"
                      className="text-xs text-muted hover:text-ink"
                      onClick={() => setShowLink(false)}
                    >
                      Cancel
                    </button>
                  ) : null}
                </>
              )}

              <MoreDetails title="Account security, sessions, invites & tour">
                <div data-tour="settings-tour" className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[12px] font-semibold leading-4 text-ink">
                        Platform tour
                      </p>
                      <p className="text-[10px] leading-[14px] text-dim">
                        Replay the spotlight walkthrough whenever you want.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to="/explore"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 text-[11px] font-medium text-ink transition hover:border-ink/25 hover:bg-hover"
                      >
                        <Compass className="size-3.5" aria-hidden="true" /> Explore
                        features
                      </Link>
                      <SBtn onClick={startPlatformTour}>
                        <Sparkles className="size-3.5" aria-hidden="true" /> Replay tour
                      </SBtn>
                    </div>
                  </div>
                </div>

                <form onSubmit={changePassword} className="space-y-2.5 border-t border-line/60 pt-3">
                  <p className="text-[12px] font-semibold leading-4 text-ink">
                    Update password
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <Field label="Current password">
                      <Input
                        type="password"
                        value={currentPassword}
                        onChange={(event) => setCurrentPassword(event.target.value)}
                        placeholder="••••••••"
                        required
                      />
                    </Field>
                    <Field label="New password" hint="At least 8 characters.">
                      <Input
                        type="password"
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        placeholder="••••••••"
                        minLength={8}
                        required
                      />
                    </Field>
                  </div>
                  {user?.mfa_enabled ? (
                    <Field
                      label="Authenticator code"
                      hint="Required because two-factor authentication is enabled."
                    >
                      <Input
                        value={passwordCode}
                        onChange={(event) => setPasswordCode(event.target.value)}
                        autoComplete="one-time-code"
                        inputMode="numeric"
                        placeholder="123456"
                        required
                      />
                    </Field>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <SBtn type="submit" loading={changing}>
                      Update password
                    </SBtn>
                    <SBtn variant="ghost" onClick={() => void logout()}>
                      <LogOut className="size-3.5" aria-hidden="true" /> Sign out
                    </SBtn>
                    {showAchievements ? (
                      <Link
                        to="/achievements"
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-amber transition hover:bg-amber/10"
                      >
                        <Trophy className="size-3.5" aria-hidden="true" /> Achievements
                      </Link>
                    ) : null}
                    {user?.is_admin ? (
                      <Link
                        to="/admin"
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-lime transition hover:bg-lime/10"
                      >
                        <ShieldCheck className="size-3.5" aria-hidden="true" /> Admin console
                      </Link>
                    ) : null}
                  </div>
                </form>

                <div className="space-y-3 border-t border-line/60 pt-3">
                  <MfaSettings />
                  <ActiveSessions />
                  <InviteCard />
                </div>
              </MoreDetails>
            </SettingsCard>
            ) : null}

            {showCategory("attendance") ? (
            <SettingsCard
              className={isOverview ? undefined : "xl:col-span-2"}
              id="settings-attendance"
              title="Attendance target"
              subtitle="Everything is computed against this threshold"
              icon={<Target className="size-4" aria-hidden="true" />}
              tone="sky"
              action={
                <SBtn
                  variant="primary"
                  className="hidden sm:inline-flex"
                  onClick={() => void savePreferences()}
                  loading={saving}
                >
                  Save
                </SBtn>
              }
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-[12px] leading-4">
                    <span className="font-medium text-muted">Target attendance</span>
                    <span className="font-semibold text-lime">{target}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Target attendance percentage"
                    min={50}
                    max={95}
                    step={1}
                    value={target}
                    onChange={(event) => setTarget(Number(event.target.value))}
                    className="settings-range mt-1.5 w-full"
                    style={
                      {
                        "--range-color": "var(--color-lime)",
                        "--range-fill": `${((target - 50) / 45) * 100}%`,
                      } as React.CSSProperties
                    }
                  />
                  <p className="mt-1 text-[10px] leading-[14px] text-dim">
                    PESU requires 75%. Keep a safety margin.
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between text-[12px] leading-4">
                    <span className="font-medium text-muted">Alert me below</span>
                    <span className="font-semibold text-amber">{threshold}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Alert threshold percentage"
                    min={40}
                    max={100}
                    step={1}
                    value={threshold}
                    onChange={(event) => setThreshold(Number(event.target.value))}
                    className="settings-range mt-1.5 w-full"
                    style={
                      {
                        "--range-color": "var(--color-amber)",
                        "--range-fill": `${((threshold - 40) / 60) * 100}%`,
                      } as React.CSSProperties
                    }
                  />
                  <p className="mt-1 text-[10px] leading-[14px] text-dim">
                    Drives the red banner and once-a-day email.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-[10px] leading-[14px] text-dim">
                    <span className="sm:hidden">Semester end</span>
                    <span className="hidden sm:inline">Semester end date</span>
                  </span>
                  <input
                    type="date"
                    value={semEnd}
                    onChange={(event) => setSemEnd(event.target.value)}
                    className="h-[34px] w-full rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60"
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-[10px] leading-[14px] text-dim">
                    Sync interval
                  </span>
                  <select
                    value={interval}
                    onChange={(event) =>
                      setIntervalMinutes(Number(event.target.value))
                    }
                    aria-label="Sync interval"
                    className="h-[34px] w-full rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60"
                  >
                    {[5, 10, 15, 30, 60].map((minutes) => (
                      <option key={minutes} value={minutes}>
                        Every {minutes} min
                      </option>
                    ))}
                  </select>
                </label>
                <label className="col-span-2 hidden min-w-0 flex-col gap-1 sm:col-span-1 sm:flex">
                  <span className="text-[10px] leading-[14px] text-dim">
                    Semester
                  </span>
                  <select
                    value={data.selected_batch_class_id ?? ""}
                    onChange={(event) =>
                      void patch(
                        {
                          selected_batch_class_id: Number(event.target.value),
                        },
                        "Semester switched",
                      )
                    }
                    aria-label="Semester"
                    className="h-[34px] w-full rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60"
                  >
                    {data.semesters.length ? (
                      data.semesters.map((semester) => (
                        <option
                          key={semester.batch_class_id}
                          value={semester.batch_class_id}
                        >
                          {semester.class_name || `Semester ${semester.order}`}
                        </option>
                      ))
                    ) : (
                      <option value="">No semesters synced</option>
                    )}
                  </select>
                </label>
              </div>
              <p className="text-[10px] leading-[14px] text-dim sm:hidden">
                Sync checks every ~90s around classes, then returns to this
                interval.
              </p>
              <div className="flex justify-end sm:hidden">
                <SBtn
                  variant="primary"
                  onClick={() => void savePreferences()}
                  loading={saving}
                >
                  Save preferences
                </SBtn>
              </div>
            </SettingsCard>
            ) : null}

            {showCategory("notifications") ? (
            <SettingsCard
              className={isOverview ? undefined : "xl:col-span-2"}
              id="settings-notifications"
              title="Notifications & email briefs"
              subtitle="One brief per day · quiet hours · push"
              icon={<BellRing className="size-4" aria-hidden="true" />}
              tone="amber"
              action={
                <Pill tone={data.email_configured ? "lime" : "amber"}>
                  {data.email_configured
                    ? data.email_provider === "resend"
                      ? "Resend ready"
                      : "SendGrid ready"
                    : "Email not configured"}
                </Pill>
              }
            >
              <div className="space-y-0.5">
                <SettingsToggle
                  label="Daily attendance brief"
                  description="One brief a day with overall %, bunks, classes and exams."
                  checked={data.digest_enabled}
                  onChange={(value) => void patch({ digest_enabled: value })}
                />
                <SettingsToggle
                  label="Occasional absence email"
                  description="At most one batched absence email per day."
                  checked={data.instant_alerts && data.notify_absent}
                  onChange={(value) =>
                    void patch({
                      instant_alerts: value,
                      notify_absent: value,
                    })
                  }
                />
                <SettingsToggle
                  label="Push notifications"
                  description={`Web Push + Android FCM · ${pushStatus?.devices ?? 0} device${
                    (pushStatus?.devices ?? 0) === 1 ? "" : "s"
                  } registered.`}
                  checked={data.notification_prefs.push_enabled}
                  onChange={(value) =>
                    patchNotifications({ push_enabled: value })
                  }
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] leading-[14px] text-muted">
                <span>
                  Delivery {digestTime} · Quiet {quietStart}–{quietEnd}
                </span>
                <span className="flex-1" />
                <button
                  type="button"
                  onClick={() => void sendTest()}
                  disabled={testing}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold leading-4 text-sky transition hover:underline disabled:opacity-50"
                >
                  {testing ? "Sending…" : "Send test email →"}
                </button>
              </div>

              <MoreDetails title="Delivery, push devices & alert topics">
                {!data.email_configured ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber/30 bg-amber/10 px-3 py-2.5">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" />
                    <p className="text-[11px] leading-relaxed text-amber">
                      Set <span className="font-mono">RESEND_API_KEY</span> and{" "}
                      <span className="font-mono">MAIL_FROM_EMAIL</span> in the
                      server environment, with a sender verified in Resend.
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-end gap-2 rounded-[10px] border border-line bg-elevated/40 px-2.5 py-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] leading-[14px] text-dim">
                      Delivery time
                    </span>
                    <input
                      type="time"
                      value={digestTime}
                      onChange={(event) => setDigestTime(event.target.value)}
                      aria-label="Delivery time"
                      className="h-[34px] rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60"
                    />
                  </label>
                  <SBtn
                    onClick={() =>
                      void patch(
                        { digest_time: digestTime },
                        "Delivery time updated",
                      )
                    }
                  >
                    <Clock className="size-3.5" aria-hidden="true" /> Save time
                  </SBtn>
                  <SBtn variant="ghost" onClick={() => void sendTest()} loading={testing}>
                    <BellRing className="size-3.5" aria-hidden="true" /> Send test email
                  </SBtn>
                </div>

                <p className="text-[10px] leading-[14px] text-muted">
                  Email policy: <span className="text-ink">one brief per day</span>,
                  plus at most one batched absence email per day. Multiple
                  absences in a sync are combined. Present, assignment, marks,
                  results and material emails are disabled.
                  {data.last_email_date ? (
                    <> Last brief: {data.last_email_date}.</>
                  ) : null}
                  {data.last_absence_email_date ? (
                    <> Last absence email: {data.last_absence_email_date}.</>
                  ) : null}
                </p>
                <p className="flex items-center gap-1.5 text-[10px] leading-[14px] text-dim">
                  <CheckCircle2 className="size-3.5 text-lime" aria-hidden="true" />
                  Sent to {data.email} · timezone {data.timezone}
                </p>

                <div className="rounded-[10px] border border-line bg-elevated/40 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold leading-4 text-ink">
                        Browser permission &amp; this device
                      </p>
                      <p className="mt-0.5 text-[10px] leading-[14px] text-dim">
                        {notifyPermission === "granted"
                          ? "Granted on this device."
                          : notifyPermission === "denied"
                            ? "Blocked in browser settings."
                            : notifyPermission === "unsupported"
                              ? "This browser does not support notifications."
                              : "Not requested yet."}{" "}
                        {!deviceChecked
                          ? "Checking this browser…"
                          : thisDeviceRegistered
                            ? `Registered${
                                currentDevice?.service
                                  ? ` · ${currentDevice.service}`
                                  : ""
                              }.`
                            : thisDevicePending
                              ? "A browser subscription exists, but the server has not recorded it yet."
                              : notifyPermission === "granted"
                                ? "Not registered yet."
                                : "Allow notifications above to register this device."}
                      </p>
                    </div>
                    {notifyPermission === "granted" ? (
                      <Pill tone="lime">Allowed</Pill>
                    ) : notifyPermission === "denied" ? (
                      <Pill tone="danger">Blocked</Pill>
                    ) : notifyPermission === "unsupported" ? (
                      <Pill tone="muted">Unsupported</Pill>
                    ) : (
                      <SBtn onClick={() => void enableMessageNotifications()}>
                        Enable
                      </SBtn>
                    )}
                  </div>
                  {notifyPermission === "denied" ? (
                    <p className="mt-2 text-[10px] leading-relaxed text-amber">
                      Allow notifications for this site in your browser
                      settings, then reload this page.
                    </p>
                  ) : null}
                  {currentDevice?.last_error ? (
                    <p className="mt-1 text-[10px] text-amber">
                      Last delivery failed: {currentDevice.last_error}
                      {currentDevice.last_error_at
                        ? ` · ${relativeTime(currentDevice.last_error_at)}`
                        : ""}
                    </p>
                  ) : currentDevice?.last_success_at ? (
                    <p className="mt-1 text-[10px] text-dim">
                      Last delivered {relativeTime(currentDevice.last_success_at)}.
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {notifyPermission === "granted" ? (
                      <SBtn
                        onClick={() => void registerThisDevice()}
                        loading={registeringPush}
                      >
                        <Smartphone className="size-3.5" aria-hidden="true" />
                        {thisDeviceRegistered
                          ? "Re-register"
                          : "Register this device"}
                      </SBtn>
                    ) : null}
                    <SBtn
                      onClick={() => void sendTestPush()}
                      loading={testingPush}
                      disabled={!pushStatus?.web_push || !pushStatus?.devices}
                    >
                      <BellRing className="size-3.5" aria-hidden="true" />
                      Send test push
                    </SBtn>
                    <SBtn
                      onClick={() => void testClosedApp()}
                      loading={testingClosed}
                      disabled={!pushStatus?.web_push || !pushStatus?.devices}
                    >
                      <Clock className="size-3.5" aria-hidden="true" />
                      Test closed app
                    </SBtn>
                  </div>
                  {pushStatus?.items?.length ? (
                    <div className="mt-2 space-y-1 border-t border-line/40 pt-2">
                      {pushStatus.items.map((device) => (
                        <div
                          key={device.id}
                          className="flex items-center justify-between gap-2 text-[10px]"
                        >
                          <span className="truncate text-dim">
                            {device.label}
                            {device.current ? " · this device" : ""}
                          </span>
                          <span
                            className={cx(
                              "shrink-0",
                              device.last_error
                                ? "text-amber"
                                : device.last_success_at
                                  ? "text-lime"
                                  : "text-dim",
                            )}
                          >
                            {device.last_error
                              ? "delivery failed"
                              : device.last_success_at
                                ? `delivered ${relativeTime(device.last_success_at)}`
                                : "waiting"}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-[10px] leading-[14px] text-dim">
                      No browser is registered yet. Open this page on the
                      device where the PWA is installed, tap Enable, then
                      register this device.
                    </p>
                  )}
                  {pushStatus && !pushStatus.web_push ? (
                    <p className="mt-2 text-[10px] text-amber">
                      Web Push is not configured on the server.
                    </p>
                  ) : null}
                  {pushStatus && !pushStatus.fcm ? (
                    <p className="mt-2 text-[10px] text-amber">
                      Android FCM is not configured on the server yet.
                    </p>
                  ) : null}
                  {currentDevice?.service === "Firefox" ? (
                    <p className="mt-2 text-[10px] leading-[14px] text-amber">
                      Firefox can pause background push when Android removes
                      the browser from recent apps. For guaranteed closed-app
                      delivery, install PESU Pulse from Chrome and register
                      that device here.
                    </p>
                  ) : null}
                  <p className="mt-2 text-[10px] leading-[14px] text-dim">
                    Send the test, then close PESU Pulse (or swipe it out of
                    recent apps). The notification should still arrive within
                    a few seconds. Use Test closed app to schedule one in 20
                    seconds.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 [&>label]:rounded-[10px] [&>label]:border [&>label]:border-line/60 [&>label]:bg-elevated/20 [&>label]:px-2.5 [&>label]:py-2 border-t border-line/60 pt-3">
                  {(
                    [
                      ["attendance", "Attendance updates"],
                      ["assignments", "Assignments & due dates"],
                      ["marks", "Marks changes"],
                      ["results", "Results released"],
                      ["seating", "Exam seating"],
                      ["class_reminders", "Class reminders"],
                      ["flashcards", "Flashcards due"],
                      ["notices", "Section notices"],
                      ["chat", "Chat messages"],
                      ["duels", "Pulse Duel invites"],
                      ["materials", "New materials"],
                    ] as const
                  ).map(([key, label]) => (
                    <SettingsToggle
                      key={key}
                      label={label}
                      checked={data.notification_prefs[key]}
                      disabled={!data.notification_prefs.push_enabled}
                      onChange={(value) =>
                        patchNotifications({ [key]: value })
                      }
                    />
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-line/60 pt-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] leading-[14px] text-dim">
                      Quiet from
                    </span>
                    <input
                      type="time"
                      value={quietStart}
                      onChange={(event) => setQuietStart(event.target.value)}
                      aria-label="Quiet from"
                      className="h-[34px] w-full min-w-0 rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] leading-[14px] text-dim">
                      Quiet until
                    </span>
                    <input
                      type="time"
                      value={quietEnd}
                      onChange={(event) => setQuietEnd(event.target.value)}
                      aria-label="Quiet until"
                      className="h-[34px] rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] leading-[14px] text-dim">
                      Daily cap
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={dailyCap}
                      onChange={(event) => setDailyCap(event.target.value)}
                      aria-label="Daily notification cap"
                      className="h-[34px] rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60"
                    />
                  </label>
                  <div className="col-span-2 flex items-end">
                    <SBtn
                      variant="secondary"
                      className="w-full"
                      onClick={() => void saveQuietHours()}
                    >
                      Save schedule
                    </SBtn>
                  </div>
                </div>
                <SettingsToggle
                  label="Exam week mode"
                  description="Keep attendance, marks, results, seating, class reminders and deadlines; mute chat, notices, flashcards and materials."
                  checked={data.notification_prefs.exam_week}
                  onChange={(value) => patchNotifications({ exam_week: value })}
                />
                <p className="text-[10px] leading-[14px] text-dim">
                  Quiet hours and the daily cap use your timezone (
                  {data.timezone}). Push notifications are stored with a 24-hour
                  TTL.
                </p>
              </MoreDetails>
            </SettingsCard>
            ) : null}

            {showCategory("privacy") ? (
            <SettingsCard
              className={isOverview ? undefined : "xl:col-span-2"}
              id="settings-privacy"
              title="Privacy & chat"
              subtitle="Directory, photos and who can message you"
              icon={<ShieldCheck className="size-4" aria-hidden="true" />}
              tone="sky"
            >
              <div className="space-y-0.5">
                <SettingsToggle
                  label="Appear in section directory"
                  description={`Show name and SRN to ${user?.class_name ?? "your section"}.`}
                  checked={data.share_directory}
                  onChange={(value) => void patch({ share_directory: value })}
                />
                <SettingsToggle
                  label="Share attendance percentage"
                  description="Classmates see your overall % next to your name."
                  checked={data.share_attendance}
                  onChange={(value) => void patch({ share_attendance: value })}
                />
                <SettingsToggle
                  label="Allow direct messages"
                  description="Existing chats stay readable if turned off."
                  checked={data.chat_enabled}
                  onChange={(value) => void patch({ chat_enabled: value })}
                />
                <SettingsToggle
                  label="Use my first name in Duel reactions"
                  description="Post-match roasts can mention your first name to match participants. Turn off to appear as a neutral alias."
                  checked={data.duel_reaction_names}
                  onChange={(value) => void patch({ duel_reaction_names: value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-[10px] leading-[14px] text-dim">
                    Photo visibility
                  </span>
                  <select
                    value={data.photo_privacy}
                    onChange={(event) =>
                      void patch({
                        photo_privacy: event.target
                          .value as typeof data.photo_privacy,
                      })
                    }
                    aria-label="Photo visibility"
                    className="h-[34px] w-full rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60"
                  >
                    <option value="section">Only my section</option>
                    <option value="course">My course</option>
                    <option value="everyone">Everyone</option>
                    <option value="nobody">Nobody</option>
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-[10px] leading-[14px] text-dim">
                    Who can message
                  </span>
                  <select
                    value={data.chat_privacy}
                    disabled={!data.chat_enabled}
                    onChange={(event) =>
                      void patch({
                        chat_privacy: event.target
                          .value as typeof data.chat_privacy,
                      })
                    }
                    aria-label="Who can message"
                    className="h-[34px] w-full rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60 disabled:opacity-50"
                  >
                    <option value="course">My course</option>
                    <option value="section">Only my section</option>
                    <option value="everyone">Anyone</option>
                    <option value="nobody">Nobody new</option>
                  </select>
                </label>
              </div>

              <MoreDetails title="Pulse profile, leaderboards & chat alerts">
                <p className="text-[10px] leading-[14px] text-dim">
                  {data.photo_privacy === "section"
                    ? "Classmates in your division see your PESU photo in chat and the section list."
                    : data.photo_privacy === "course"
                      ? "Students in your branch and programme see it, including other sections."
                      : data.photo_privacy === "everyone"
                        ? "Any approved PESU Pulse student with a linked PESU account can see it."
                        : "Your photo is hidden everywhere; people see your initials."}{" "}
                  The directory only lists students who joined PESU Pulse in your
                  section. Hiding from the directory still lets you read the
                  section room.
                </p>
                {data.chat_enabled && data.chat_privacy === "course" ? (
                  <p className="rounded-lg border border-sky/20 bg-sky/5 px-2.5 py-2 text-[10px] leading-[14px] text-sky">
                    Students in other sections of your branch and programme who
                    allow course DMs can find you and send a chat request.
                    They can only message after you accept.
                  </p>
                ) : null}

                <div className="rounded-[10px] border border-line bg-elevated/40 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold leading-4 text-ink">
                        <BellRing className="size-3.5 text-lime" aria-hidden="true" />
                        Message notifications
                      </p>
                      <p className="mt-0.5 text-[10px] leading-[14px] text-dim">
                        A notification for new chats while PESU Pulse is open
                        in another tab or running in the background.
                      </p>
                    </div>
                    {notifyPermission === "granted" ? (
                      <Pill tone="lime">On</Pill>
                    ) : notifyPermission === "denied" ? (
                      <Pill tone="danger">Blocked</Pill>
                    ) : notifyPermission === "unsupported" ? (
                      <Pill tone="muted">Unsupported</Pill>
                    ) : (
                      <SBtn onClick={() => void enableMessageNotifications()}>
                        Enable
                      </SBtn>
                    )}
                  </div>
                  {notifyPermission === "denied" ? (
                    <p className="mt-2 text-[10px] leading-relaxed text-amber">
                      Allow notifications for this site in your browser
                      settings, then reload this page.
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2.5 border-t border-line/60 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[12px] font-semibold leading-4 text-ink">
                        Pulse profile
                      </p>
                      <p className="text-[10px] leading-[14px] text-dim">
                        What other students can see on your profile page.
                      </p>
                    </div>
                    {user?.id ? (
                      <Link
                        to={`/pulse/${user.id}`}
                        className="text-[10px] text-sky hover:underline"
                      >
                        View my profile
                      </Link>
                    ) : null}
                  </div>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] leading-[14px] text-dim">
                      Short bio (optional, up to 240 characters)
                    </span>
                    <textarea
                      value={profileBio}
                      onChange={(event) => setProfileBio(event.target.value)}
                      rows={2}
                      maxLength={240}
                      placeholder="What are you studying, building or revising?"
                      className="w-full rounded-[10px] border border-line bg-elevated px-2.5 py-2 text-[12px] text-ink outline-none focus:border-lime/60"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] leading-[14px] text-dim">
                      Who can see my profile
                    </span>
                    <select
                      value={profileVisibility}
                      onChange={(event) =>
                        setProfileVisibility(
                          event.target.value as typeof profileVisibility,
                        )
                      }
                      className="h-[34px] w-full rounded-[10px] border border-line bg-elevated px-2.5 text-[12px] font-medium text-ink outline-none focus:border-lime/60"
                    >
                      <option value="everyone">Anyone on PESU Pulse</option>
                      <option value="course">My course</option>
                      <option value="section">Only my section</option>
                      <option value="nobody">Only me</option>
                    </select>
                  </label>
                  {gamificationOn ? (
                    <div className="space-y-0.5">
                      <SettingsToggle
                        label="Show badges, titles and rewards"
                        description="Your earned badge shelf and cosmetic titles appear on your profile."
                        checked={profileShowAchievements}
                        onChange={setProfileShowAchievements}
                      />
                      <SettingsToggle
                        label="Show study stats"
                        description="Level, XP, streak, review count and deck counts. No attendance or marks."
                        checked={profileShowStats}
                        onChange={setProfileShowStats}
                      />
                    </div>
                  ) : (
                    <p className="rounded-lg border border-line/70 bg-elevated/30 px-2.5 py-2 text-[10px] leading-[14px] text-dim">
                      Gamification is paused, so badges, titles and study stats
                      are hidden from your profile. Your saved values return
                      with the switch.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <SBtn
                      onClick={() =>
                        void patch(
                          {
                            profile_bio: profileBio.trim(),
                            profile_visibility: profileVisibility,
                            profile_show_achievements: profileShowAchievements,
                            profile_show_stats: profileShowStats,
                          },
                          "Pulse profile updated",
                        )
                      }
                    >
                      Save profile
                    </SBtn>
                    {showRewards ? (
                      <Link
                        to="/rewards"
                        className="text-[10px] text-amber hover:underline"
                      >
                        Change frame, accent or title →
                      </Link>
                    ) : null}
                  </div>
                  <p className="text-[10px] leading-[14px] text-dim">
                    Your email, SRN, attendance and marks are never shown on
                    the public Pulse profile. Photo visibility still follows
                    the setting above.
                  </p>
                </div>

                {showLeaderboards ? (
                  <div className="space-y-2 border-t border-line/60 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12px] font-semibold leading-4 text-ink">
                          Leaderboards
                        </p>
                        <p className="text-[10px] leading-[14px] text-dim">
                          Opt-in section, course and global study rankings.
                        </p>
                      </div>
                      <Pill tone={data.leaderboard_opt_in ? "lime" : "muted"}>
                        {data.leaderboard_opt_in
                          ? data.leaderboard_display === "alias"
                            ? data.leaderboard_alias || "Alias"
                            : "Display name"
                          : "Hidden"}
                      </Pill>
                    </div>
                    <p className="text-[10px] leading-[14px] text-muted">
                      Leaderboards are opt-in only. Admins and staff are always
                      excluded. Attendance, marks, grades, SRN and email never
                      appear.
                    </p>
                    <Link to="/leaderboards">
                      <SBtn variant="secondary">
                        <Trophy className="size-3.5" aria-hidden="true" /> Manage
                        leaderboard visibility
                      </SBtn>
                    </Link>
                  </div>
                ) : null}
              </MoreDetails>
            </SettingsCard>
            ) : null}

            {showCategory("appearance") ? (
            <SettingsCard
              className={isOverview ? undefined : "xl:col-span-2"}
              id="settings-appearance"
              tour="settings-device"
              title="Appearance & accessibility"
              subtitle="Theme, text size, motion and data saving"
              icon={<Sun className="size-4" aria-hidden="true" />}
              tone="amber"
            >
              <div
                role="radiogroup"
                aria-label="Theme"
                className="grid grid-cols-3 gap-2"
              >
                {(
                  [
                    ["system", "System", Monitor, "Follows your phone or computer"],
                    ["light", "Light", Sun, "Bright surfaces"],
                    ["dark", "Dark", Moon, "Original PESU Pulse look"],
                  ] as const
                ).map(([value, label, Icon, hint]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={themeMode === value}
                    aria-label={`${label} theme — ${hint}`}
                    onClick={() => setThemeMode(value)}
                    className={cx(
                      "flex h-9 items-center justify-center gap-1.5 rounded-[10px] border text-[12px] font-medium leading-4 transition",
                      themeMode === value
                        ? "border-lime/30 bg-lime/10 text-lime"
                        : "border-line bg-elevated/40 text-muted hover:bg-elevated hover:text-ink",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] leading-[14px] text-dim">
                System follows your device. On desktop, the sidebar toggle
                switches between light and dark immediately.
              </p>

              <div>
                <div
                  id="text-size-options"
                  role="radiogroup"
                  aria-label="Text size"
                  className="grid grid-cols-3 gap-2"
                >
                  {(
                    [
                      ["normal", "Default"],
                      ["large", "Large"],
                      ["xlarge", "Largest"],
                    ] as const
                  ).map(([value, label], index, all) => {
                    const change = (next: TextSize) => {
                      setTextSizeState(next);
                      setTextSize(next);
                    };
                    const move = (step: number) => {
                      const next =
                        all[(index + step + all.length) % all.length][0];
                      change(next);
                      const group = document.getElementById("text-size-options");
                      const button = group?.children[
                        (index + step + all.length) % all.length
                      ] as HTMLElement | undefined;
                      button?.focus();
                    };
                    return (
                      <button
                        key={value}
                        id={`text-size-${value}`}
                        type="button"
                        role="radio"
                        aria-checked={textSize === value}
                        tabIndex={textSize === value ? 0 : -1}
                        onClick={() => change(value)}
                        onKeyDown={(event) => {
                          if (
                            event.key === "ArrowRight" ||
                            event.key === "ArrowDown"
                          ) {
                            event.preventDefault();
                            move(1);
                          } else if (
                            event.key === "ArrowLeft" ||
                            event.key === "ArrowUp"
                          ) {
                            event.preventDefault();
                            move(-1);
                          } else if (event.key === " " || event.key === "Enter") {
                            event.preventDefault();
                            change(value);
                          }
                        }}
                        className={cx(
                          "h-9 rounded-[10px] border text-[12px] font-medium leading-4 transition",
                          textSize === value
                            ? "border-lime/30 bg-lime/10 text-lime"
                            : "border-line bg-elevated/40 text-muted hover:bg-elevated hover:text-ink",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 [&>label]:rounded-[10px] [&>label]:border [&>label]:border-line/60 [&>label]:bg-elevated/20 [&>label]:px-2.5 [&>label]:py-2">
                <SettingsToggle
                  label="Reduce motion"
                  description="Stops smooth transitions and animations."
                  checked={reduceMotion}
                  onChange={(value) => {
                    setReduceMotionState(value);
                    setReduceMotion(value);
                  }}
                />
                <SettingsToggle
                  label="Low-data mode"
                  description="Refresh less often and send Save-Data."
                  checked={lowData}
                  onChange={setLowData}
                />
              </div>

              <MoreDetails title="Accent, install, offline & accessibility">
                {showRewards ? (
                  <div className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-line bg-elevated/40 p-2.5">
                    <span className="flex size-8 items-center justify-center rounded-full border border-line bg-surface">
                      <Palette className="size-4 text-lime" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold leading-4 text-ink">
                        Accent:{" "}
                        {ACCENTS.find((accent) => accent.key === data.theme_accent)
                          ?.label ?? "Pulse Lime"}
                      </p>
                      <p className="text-[10px] leading-[14px] text-dim">
                        Collect accents from the weekly chest and equip them in
                        Rewards.
                      </p>
                    </div>
                    <Link to="/rewards">
                      <SBtn variant="secondary">Change accent</SBtn>
                    </Link>
                  </div>
                ) : null}

                <div className="space-y-2 border-t border-line/60 pt-3">
                  <p className="text-[12px] font-semibold leading-4 text-ink">
                    Install PESU Pulse
                  </p>
                  {install.installed ? (
                    <p className="text-[10px] leading-[14px] text-lime">
                      Installed. PESU Pulse now opens in its own window.
                    </p>
                  ) : install.canInstall ? (
                    <SBtn onClick={() => void install.install()}>
                      <Smartphone className="size-3.5" aria-hidden="true" /> Install
                      app
                    </SBtn>
                  ) : isIOS ? (
                    <p className="text-[10px] leading-[14px] text-muted">
                      On iPhone or iPad: open this page in Safari, tap Share,
                      then Add to Home Screen.
                    </p>
                  ) : (
                    <p className="text-[10px] leading-[14px] text-muted">
                      On Android Chrome: open the browser menu and choose
                      Install app (or Add to Home screen). On desktop
                      Chrome/Edge, use the install icon in the address bar.
                    </p>
                  )}
                  <p className="text-[10px] leading-[14px] text-dim">
                    The app shell and last successful response for every page
                    are saved on this device. Flashcards reviewed offline are
                    queued and synced when the server is reachable. Signing out
                    clears every saved copy.
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/70 bg-elevated/40 px-2.5 py-2">
                    <span className="text-[10px] leading-[14px] text-dim">
                      {offline.pending
                        ? `${offline.pending} review${
                            offline.pending === 1 ? "" : "s"
                          } waiting to sync`
                        : "Offline copy is up to date"}
                    </span>
                    <SBtn
                      variant="secondary"
                      onClick={() => {
                        if (
                          !window.confirm(
                            "Clear saved pages and queued reviews on this device?",
                          )
                        ) {
                          return;
                        }
                        void clearOfflineData().then(() =>
                          toast.push("Offline copy cleared", "success"),
                        );
                      }}
                    >
                      Clear saved data
                    </SBtn>
                  </div>
                </div>

                <div className="rounded-[10px] border border-line bg-elevated/40 p-2.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold leading-4 text-muted">
                    <Keyboard className="size-3.5" aria-hidden="true" /> Keyboard
                    shortcuts
                  </p>
                  <dl className="mt-1.5 grid gap-1 text-[10px] leading-[14px] text-muted sm:grid-cols-2">
                    <div className="flex items-center justify-between gap-2">
                      <dt>Search</dt>
                      <dd className="font-mono text-dim">Ctrl/⌘ K or /</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt>Close a dialog</dt>
                      <dd className="font-mono text-dim">Esc</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt>Move through search</dt>
                      <dd className="font-mono text-dim">↑ ↓</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt>Review: reveal</dt>
                      <dd className="font-mono text-dim">Space / Enter</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt>Review: rate</dt>
                      <dd className="font-mono text-dim">1 2 3 4</dd>
                    </div>
                  </dl>
                </div>
                <p className="text-[10px] leading-[14px] text-dim">
                  Theme, text size and offline data are stored on this device.
                </p>
              </MoreDetails>
            </SettingsCard>
            ) : null}

            {showCategory("widgets") ? (
            <SettingsCard
              className={isOverview ? undefined : "xl:col-span-2"}
              id="settings-widgets"
              title="Dashboard widgets & study"
              subtitle="Toggle cards and gamification instantly"
              icon={<LayoutGrid className="size-4" aria-hidden="true" />}
              tone="lime"
              action={
                <Pill tone={data.gamification_enabled ? "lime" : "muted"}>
                  {data.gamification_enabled ? "On" : "Paused"}
                </Pill>
              }
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 [&>label]:rounded-[10px] [&>label]:border [&>label]:border-line/60 [&>label]:bg-elevated/20 [&>label]:px-2.5 [&>label]:py-2">
                {primaryFeaturesOrdered.map((feature) => (
                  <SettingsToggle
                    key={feature.key}
                    label={featureLabel(feature)}
                    checked={features?.[feature.key] ?? false}
                    onChange={(value) => void toggleFeature(feature.key, value)}
                  />
                ))}
                <SettingsToggle
                  label="Gamification"
                  description="Streaks, XP, badges, ranks, chests and duels."
                  checked={data.gamification_enabled}
                  disabled={busy === "gamification"}
                  onChange={(value) => void toggleGamification(value)}
                />
              </div>
              <MoreDetails title="More dashboard cards & streak detail">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 [&>label]:rounded-[10px] [&>label]:border [&>label]:border-line/60 [&>label]:bg-elevated/20 [&>label]:px-2.5 [&>label]:py-2">
                  {FEATURES.filter(
                    (feature) => !primaryFeatureKeys.includes(feature.key),
                  ).map((feature) => (
                    <SettingsToggle
                      key={feature.key}
                      label={featureLabel(feature)}
                      description={feature.description}
                      checked={features?.[feature.key] ?? false}
                      onChange={(value) => void toggleFeature(feature.key, value)}
                    />
                  ))}
                </div>
                {import.meta.env.VITE_GAMIFICATION_STREAK !== "false" &&
                showStreaks ? (
                  <div className="border-t border-line/60 pt-3">
                    <ProgressPanel detailed />
                  </div>
                ) : null}
              </MoreDetails>
            </SettingsCard>
            ) : null}

            {showCategory("ai-tutor") ? (
            <SettingsCard
              className={isOverview ? undefined : "xl:col-span-2"}
              id="settings-ai-tutor"
              title="AI Tutor"
              subtitle="Optional: ask questions about your indexed PDFs"
              icon={<Sparkles className="size-4" aria-hidden="true" />}
              tone="sky"
              action={
                <Pill tone={data.ai_tutor_enabled && aiStatus?.configured ? "lime" : "muted"}>
                  {data.ai_tutor_enabled && aiStatus?.configured ? "On" : "Off"}
                </Pill>
              }
            >
              {aiStatus && !aiStatus.configured ? (
                <p className="rounded-lg border border-amber/30 bg-amber/10 px-2.5 py-2 text-[10px] leading-[14px] text-amber">
                  AI Tutor is not configured on this server. Add a Gemini, Groq
                  or OpenRouter API key to the backend environment to enable it.
                </p>
              ) : null}
              <SettingsToggle
                label="Enable AI Tutor"
                description="Sends only the most relevant indexed PDF excerpts and your question to the configured free AI provider. Attendance, chat, profile and PESU credentials are never sent."
                checked={Boolean(data.ai_tutor_enabled)}
                disabled={!aiStatus?.configured}
                onChange={(value) => {
                  void patch(
                    { ai_tutor_enabled: value },
                    value ? "AI Tutor enabled" : "AI Tutor disabled",
                  ).then(() => refetchAi(true));
                }}
              />
              {aiStatus?.configured ? (
                <p className="text-[10px] leading-[14px] text-dim">
                  Provider{aiStatus.providers.length === 1 ? "" : "s"}:{" "}
                  <span className="text-muted">
                    {aiStatus.providers.length
                      ? aiStatus.providers.join(", ")
                      : aiStatus.byok_keys
                          .map((item) => item.provider)
                          .join(", ")}
                  </span>{" "}
                  ·{" "}
                  {aiStatus.unlimited
                    ? "your own key bypasses the daily quota"
                    : `${aiStatus.remaining} of ${aiStatus.daily_limit} free questions left today`}
                  . Free tiers may use submitted content to improve their
                  products; do not send confidential material.
                </p>
              ) : null}
              {aiStatus ? (
                <div className="border-t border-line/60 pt-3">
                  <ByokManager
                    status={aiStatus}
                    onChanged={() => void refetchAi(true)}
                  />
                </div>
              ) : null}
              <p className="text-[10px] leading-[14px] text-dim">
                The same BYOK key works for optional Study Buddy ISA theory
                grading. That grading has its own daily paper quota and never
                consumes AI Tutor questions.
              </p>
              <p className="text-[10px] leading-[14px] text-dim">
                AI answers are grounded in cited pages and may still be wrong.
                They are never treated as official marks or faculty answers.
              </p>
            </SettingsCard>
            ) : null}

            {showCategory("trust") ? (
            <SettingsCard
              className={isOverview ? undefined : "xl:col-span-2"}
              id="settings-trust"
              title="Trust & privacy"
              subtitle="How PESU Pulse keeps your account working"
              icon={<ShieldCheck className="size-4" aria-hidden="true" />}
              tone="sky"
            >
              <div className="space-y-2 text-[11px] leading-relaxed text-muted">
                <p className="flex items-start gap-2">
                  <ShieldCheck
                    className="mt-0.5 size-4 shrink-0 text-lime"
                    aria-hidden="true"
                  />
                  <span>
                    PESU credentials and session tokens are encrypted at rest
                    with a dedicated versioned keyring (separate from the
                    server&apos;s session-signing secret) and bound to their
                    field purpose. Sessions last about two weeks, then the
                    server re-logs in automatically.
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <Clock
                    className="mt-0.5 size-4 shrink-0 text-dim"
                    aria-hidden="true"
                  />
                  <span>
                    If your PESU password changes, the automatic re-login fails
                    and an alert email asks you to re-link here.
                  </span>
                </p>
                <Link
                  to="/trust"
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky hover:underline"
                >
                  <ShieldCheck className="size-3.5" aria-hidden="true" /> Read
                  the trust &amp; privacy page
                </Link>
                <div className="flex flex-wrap gap-2 pt-1">
                  <SBtn
                    variant="secondary"
                    onClick={() => void syncNow(true)}
                    loading={busy === "sync"}
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" /> Force
                    full sync
                  </SBtn>
                  <SBtn variant="ghost" onClick={() => void unlink()}>
                    <Trash2 className="size-3.5" aria-hidden="true" /> Unlink
                    PESU &amp; clear cache
                  </SBtn>
                </div>
              </div>
            </SettingsCard>
            ) : null}

            {showCategory("data") ? (
            <SettingsCard
              id="settings-data"
              className="xl:col-span-2"
              title="Data & account"
              subtitle="Download your data or permanently delete your account"
              icon={<ShieldCheck className="size-4" aria-hidden="true" />}
              tone="danger"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-2xl text-[11px] leading-relaxed text-muted">
                  <p className="text-[12px] font-semibold leading-4 text-ink">
                    Export or delete
                  </p>
                  <p className="mt-0.5">
                    JSON export includes profile, cached academic data, decks,
                    chats and settings — never passwords or tokens.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SBtn
                    variant="secondary"
                    onClick={() => void downloadExport()}
                    loading={busy === "export"}
                  >
                    <Download className="size-3.5" aria-hidden="true" /> Download
                    export
                  </SBtn>
                  <SBtn variant="danger" onClick={openDeleteAccount}>
                    <UserX className="size-3.5" aria-hidden="true" /> Delete
                    account
                  </SBtn>
                </div>
              </div>
              <p className="text-[10px] leading-[14px] text-dim">
                Delete account permanently removes your PESU Pulse account,
                PESU link, cached academic data, chats, decks, uploads and
                sessions. This cannot be undone.
              </p>
            </SettingsCard>
            ) : null}
          </div>

          <p className="text-[10px] leading-4 text-dim">
            Some preferences — theme, text size, offline data — are stored on
            this device.
          </p>
        </div>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => {
          if (!deleteBusy) setDeleteOpen(false);
        }}
        title="Delete your account"
        subtitle={user?.email}
        icon={UserX}
        tone="danger"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setDeleteOpen(false)}
              disabled={deleteBusy}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="danger"
              type="submit"
              form="delete-account-form"
              loading={deleteBusy}
              disabled={!deletePassword}
            >
              <Trash2 className="size-3.5" aria-hidden="true" /> Delete
              permanently
            </ModalButton>
          </>
        }
      >
        <form
          id="delete-account-form"
          onSubmit={deleteAccount}
          className="flex flex-col gap-2.5"
        >
          <div className="flex items-start gap-2 rounded-[10px] border border-danger/30 bg-danger/[0.05] px-3 py-2.5">
            <AlertTriangle
              className="mt-px size-3.5 shrink-0 text-danger"
              aria-hidden="true"
            />
            <p className="text-[11px] leading-[1.45] text-muted">
              This permanently deletes your profile, PESU link and cached
              academic data, chats, decks, uploads and sessions. It cannot be
              undone. Database backups may retain deleted data until they
              expire.
            </p>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-medium leading-[14px] text-muted">
              Current password
            </span>
            <span className="relative block">
              <LockKeyhole
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim"
                aria-hidden="true"
              />
              <input
                type="password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
                autoComplete="current-password"
                required
                className="h-[34px] w-full rounded-[8px] border border-line bg-elevated pl-8 pr-3 text-[12px] text-ink outline-none focus:border-lime/60"
              />
            </span>
          </label>
          {user?.mfa_enabled ? (
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-medium leading-[14px] text-muted">
                Authenticator or recovery code
              </span>
              <input
                value={deleteCode}
                onChange={(event) => setDeleteCode(event.target.value)}
                placeholder="123456 or recovery code"
                autoComplete="one-time-code"
                required
                className="h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/60"
              />
              <span className="text-[10px] leading-[14px] text-dim">
                Required because two-factor authentication is enabled.
              </span>
            </label>
          ) : null}
          {deleteError ? (
            <p
              role="alert"
              className="rounded-[8px] border border-danger/30 bg-danger/10 px-3 py-2 text-[11px] text-danger"
            >
              {deleteError}
            </p>
          ) : null}
        </form>
      </Modal>
    </div>
  );
}

const SETTINGS_TONES = {
  lime: "bg-lime/10 text-lime",
  sky: "bg-sky/10 text-sky",
  amber: "bg-amber/10 text-amber",
  danger: "bg-danger/10 text-danger",
  muted: "bg-elevated text-muted",
} as const;

function Pill({
  children,
  tone = "muted",
}: {
  children: React.ReactNode;
  tone?: keyof typeof SETTINGS_TONES;
}) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-normal leading-[14px]",
        SETTINGS_TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

function SettingsCard({
  id,
  title,
  subtitle,
  icon,
  tone = "lime",
  action,
  children,
  tour,
  className,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  tone?: keyof typeof SETTINGS_TONES;
  action?: React.ReactNode;
  children: React.ReactNode;
  tour?: string;
  className?: string;
}) {
  return (
    <section
      id={id}
      data-tour={tour}
      className={cx(
        "scroll-mt-24 overflow-hidden rounded-[14px] border border-line bg-surface",
        className,
      )}
    >
      <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
        <span
          className={cx(
            "flex size-8 shrink-0 items-center justify-center rounded-lg",
            SETTINGS_TONES[tone],
          )}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.01em] text-ink">
            {title}
          </h2>
          {subtitle ? (
            <p className="text-[10px] leading-[14px] text-dim">{subtitle}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="space-y-3 px-3 py-3 sm:px-4 sm:py-3.5">{children}</div>
    </section>
  );
}

function SettingsToggle({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-start justify-between gap-3 py-1.5",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <span className="min-w-0">
        <span className="block text-[12px] font-semibold leading-4 text-ink">
          {label}
        </span>
        {description ? (
          <span className="mt-0.5 block text-[10px] leading-[14px] text-dim">
            {description}
          </span>
        ) : null}
      </span>
      <input
        type="checkbox"
        className="knob knob-compact mt-0.5"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

function SBtn({
  children,
  variant = "secondary",
  loading,
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
}) {
  const styles = {
    primary:
      "border border-transparent bg-lime font-semibold text-on-primary hover:bg-primary-hover",
    secondary:
      "border border-line bg-elevated font-semibold text-ink hover:bg-hover",
    ghost: "border border-transparent font-semibold text-muted hover:text-ink",
    danger:
      "border border-transparent font-semibold text-danger hover:bg-danger/10",
  }[variant];
  return (
    <button
      type={type}
      disabled={props.disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        "inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-2.5 text-[11px] leading-4 transition disabled:cursor-not-allowed disabled:opacity-50",
        styles,
        className,
      )}
      {...props}
    >
      {loading ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}

function MoreDetails({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-[10px] border border-line/70 bg-elevated/20">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-[10px] font-semibold leading-[14px] text-sky transition hover:bg-elevated/60 [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          className="size-3.5 shrink-0 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-3 border-t border-line/60 px-2.5 py-2.5">
        {children}
      </div>
    </details>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-dim">{label}</span>
      <span className="truncate font-medium text-ink">{value}</span>
    </div>
  );
}
