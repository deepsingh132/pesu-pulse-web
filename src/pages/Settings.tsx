import {
  Accessibility,
  BellRing,
  Camera,
  Gamepad,
  Keyboard,
  LayoutGrid,
  Monitor,
  Moon,
  Sun,
  Palette,
  LogOut,
  Medal,
  Settings2,
  Target,
  Trophy,
  MessageCircle,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { InviteCard } from "../components/InviteCard";
import { ProgressPanel } from "../components/ProgressPanel";

import {
  enableChatNotifications,
  notificationState,
  type NotificationState,
} from "../lib/chatNotifications";
import { useInstallPrompt } from "../lib/useInstallPrompt";
import { useTheme } from "../lib/theme";
import { ACCENTS } from "../lib/accent";
import { clearOfflineData, useOffline } from "../lib/offline";
import { useLowData } from "../lib/lowData";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Skeleton,
  Toggle,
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
import type {
  FeatureKey,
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

  const [target, setTarget] = useState(75);
  const [threshold, setThreshold] = useState(75);
  const [semEnd, setSemEnd] = useState("");
  const [interval, setIntervalMinutes] = useState(15);
  const [features, setFeatures] = useState<Record<FeatureKey, boolean> | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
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

  useEffect(() => {
    if (!data) return;
    setTarget(data.target_pct);
    setThreshold(data.alert_threshold);
    setSemEnd(data.sem_end_date ?? "");
    setIntervalMinutes(data.sync_interval_minutes);
    setFeatures(data.features);
    setProfileBio(data.profile_bio);
    setProfileVisibility(data.profile_visibility);
    setProfileShowAchievements(data.profile_show_achievements);
    setProfileShowStats(data.profile_show_stats);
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

  async function enableMessageNotifications() {
    const result = await enableChatNotifications();
    setNotifyPermission(result);
    if (result === "granted") {
      toast.push("Notifications enabled on this device", "success");
    } else if (result === "denied") {
      toast.push("Notifications are blocked in your browser settings", "error");
    } else if (result === "unsupported") {
      toast.push("This browser does not support notifications", "error");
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

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Tune targets, dashboard widgets, privacy and device preferences.
        </p>
      </header>

      <div data-tour="settings-tour">
        <Card className="border-sky/25 bg-sky/[0.04]">
          <CardHeader
            title="Platform tour"
            subtitle="Replay the spotlight walkthrough of every feature whenever you want."
            icon={<Sparkles className="size-4 text-sky" />}
            action={
              <Button size="sm" variant="secondary" onClick={startPlatformTour}>
                <Sparkles className="size-3.5" /> Replay tour
              </Button>
            }
          />
          <div className="px-5 py-3 text-[11px] leading-relaxed text-muted">
            This demo starts with sample data. Replaying
            it never changes your settings, attendance or study data.
          </div>
        </Card>
      </div>

      <Card className="border-lime/25 bg-lime/[0.04]">
        <CardHeader
          title="Gamification"
          subtitle="One switch for the whole arcade"
          icon={<Gamepad className="size-4" />}
          action={
            <Badge tone={data.gamification_enabled ? "lime" : "muted"}>
              {data.gamification_enabled ? "On" : "Paused"}
            </Badge>
          }
        />
        <div className="p-5">
          <Toggle
            checked={data.gamification_enabled}
            onChange={(value) => void toggleGamification(value)}
            disabled={busy === "gamification"}
            label="Keep gamification switched on"
            description="Turn this off and streaks, XP, badges, ranks, chests, cosmetics and duels all take a nap. Your progress stays exactly where you left it and comes back when you flip the switch again."
          />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Account"
          subtitle={data.email}
          icon={<Settings2 className="size-4" />}
          action={<Badge tone="lime">Demo</Badge>}
        />
        <div className="p-5">
          <p className="text-xs leading-relaxed text-muted">
            This source-available demo runs on synthetic data in your browser.
            Account and authentication screens are intentionally omitted.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => void logout()}>
              <LogOut className="size-3.5" /> Sign out
            </Button>
            {showAchievements ? (
              <Link
                to="/achievements"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-amber transition hover:bg-amber/10"
              >
                <Trophy className="size-3.5" /> Achievements
              </Link>
            ) : null}
          </div>
        </div>
      </Card>

      {import.meta.env.VITE_GAMIFICATION_STREAK !== "false" && showStreaks ? (
        <ProgressPanel detailed />
      ) : null}

      <InviteCard />

      {/* Targets */}
      <Card>
        <CardHeader
          title="Attendance target"
          subtitle="Everything is computed against this threshold"
          icon={<Target className="size-4" />}
          action={
            <Button
              size="sm"
              onClick={() => void savePreferences()}
              loading={saving}
            >
              Save preferences
            </Button>
          }
        />
        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2">
          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-muted">Target attendance</span>
              <span className="font-mono text-lg font-semibold text-lime">
                {target}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Target attendance percentage"
              min={50}
              max={95}
              step={1}
              value={target}
              onChange={(event) => setTarget(Number(event.target.value))}
              className="mt-2 w-full accent-[var(--color-lime)]"
            />
            <p className="mt-1 text-[11px] text-dim">
              PESU usually requires 75%. Keep it higher if you want a safety margin.
            </p>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-muted">Alert me below</span>
              <span className="font-mono text-lg font-semibold text-amber">
                {threshold}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Alert threshold percentage"
              min={40}
              max={100}
              step={1}
              value={threshold}
              onChange={(event) => setThreshold(Number(event.target.value))}
              className="mt-2 w-full accent-[var(--color-amber)]"
            />
            <p className="mt-1 text-[11px] text-dim">
              Drives the red banner and the once-a-day low attendance email.
            </p>
          </div>

          <Field label="Semester end date" hint="Used for 'classes left' projections.">
            <Input
              type="date"
              value={semEnd}
              onChange={(event) => setSemEnd(event.target.value)}
            />
          </Field>

          <Field label="Semester" hint="Switching triggers a fresh sync.">
            <select
              value={data.selected_batch_class_id ?? ""}
              onChange={(event) =>
                void patch(
                  { selected_batch_class_id: Number(event.target.value) },
                  "Semester switched",
                )
              }
              className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
            >
              {data.semesters.length ? (
                data.semesters.map((semester) => (
                  <option key={semester.batch_class_id} value={semester.batch_class_id}>
                    {semester.class_name || `Semester ${semester.order}`}
                  </option>
                ))
              ) : (
                <option value="">No semesters synced</option>
              )}
            </select>
          </Field>

          <Field
            label="Sync interval"
            hint="Normal background interval. Around your timetable classes, attendance is checked every ~90s, then returns to this."
          >
            <select
              value={interval}
              onChange={(event) => setIntervalMinutes(Number(event.target.value))}
              className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
            >
              {[5, 10, 15, 30, 60].map((minutes) => (
                <option key={minutes} value={minutes}>
                  Every {minutes} minutes
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      {/* Widgets */}
      <Card>
        <CardHeader
          title="Dashboard widgets"
          subtitle="Turn each card on or off independently — changes save instantly"
          icon={<LayoutGrid className="size-4" />}
        />
        <div className="grid grid-cols-1 gap-1 p-3 md:grid-cols-2">
          {FEATURES.map((feature) => (
            <Toggle
              key={feature.key}
              label={feature.label}
              description={feature.description}
              checked={features?.[feature.key] ?? false}
              onChange={(value) => void toggleFeature(feature.key, value)}
            />
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Section directory"
          subtitle="Who can see you in your division, and whether your attendance is shared"
          icon={<Users className="size-4" />}
        />
        <div className="space-y-3 p-5">
          <Toggle
            label="Appear in the section directory"
            description="Show your name and SRN to students in your branch and division."
            checked={data.share_directory}
            onChange={(value) => void patch({ share_directory: value })}
          />
          <Toggle
            label="Share my attendance percentage"
            description="Off by default. Classmates see your overall % next to your name."
            checked={data.share_attendance}
            onChange={(value) => void patch({ share_attendance: value })}
          />
          <p className="text-[11px] leading-relaxed text-dim">
            The portal does not publish a class roster, so the directory only lists
            students who have joined PESU Pulse in your section.
          </p>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Profile photo"
          subtitle="Who can see your PESU photo in chat and the section directory"
          icon={<Camera className="size-4" />}
        />
        <div className="space-y-3 p-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted">Show my photo to</span>
            <select
              value={data.photo_privacy}
              onChange={(event) =>
                void patch({
                  photo_privacy: event.target
                    .value as typeof data.photo_privacy,
                })
              }
              className="rounded-xl border border-line bg-elevated px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-lime/40"
            >
              <option value="section">Only my section (default)</option>
              <option value="course">My course — includes other sections</option>
              <option value="everyone">Anyone on PESU Pulse</option>
              <option value="nobody">Nobody — initials only</option>
            </select>
          </label>
          <p className="text-[11px] leading-relaxed text-dim">
            {data.photo_privacy === "section"
              ? "Classmates in your division see your PESU photo in chat and the section list."
              : data.photo_privacy === "course"
                ? "Students in your branch and programme see it, including other sections."
                : data.photo_privacy === "everyone"
                  ? "Any approved PESU Pulse student with a linked PESU account can see it."
                  : "Your photo is hidden everywhere; people see your initials. You still see your own photo."}
          </p>
          <p className="text-[11px] leading-relaxed text-dim">
            This is separate from who can message you. Choosing “Nobody” does not
            remove you from your section room or existing chats.
          </p>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Pulse profile"
          subtitle="What other students can see on your profile page"
          icon={<Trophy className="size-4" />}
          action={
            user?.id ? (
              <Link
                to={`/pulse/${user.id}`}
                className="inline-flex items-center gap-1 text-[11px] text-sky hover:underline"
              >
                View my profile
              </Link>
            ) : null
          }
        />
        <div className="space-y-4 p-5">
          <Field label="Short bio" hint="Optional. Up to 240 characters.">
            <textarea
              value={profileBio}
              onChange={(event) => setProfileBio(event.target.value)}
              rows={3}
              maxLength={240}
              placeholder="What are you studying, building or revising?"
              className="w-full rounded-xl border border-line bg-elevated px-3 py-2.5 text-sm text-ink outline-none focus:border-lime/60"
            />
          </Field>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted">
              Who can see my profile
            </span>
            <select
              value={profileVisibility}
              onChange={(event) =>
                setProfileVisibility(
                  event.target.value as typeof profileVisibility,
                )
              }
              className="rounded-xl border border-line bg-elevated px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-lime/40"
            >
              <option value="everyone">Anyone on PESU Pulse</option>
              <option value="course">My course — same branch and programme</option>
              <option value="section">Only my section</option>
              <option value="nobody">Only me</option>
            </select>
          </label>
          {gamificationOn ? (
            <>
              <Toggle
                label="Show badges, titles and rewards"
                description="Your earned badge shelf and cosmetic titles appear on your profile."
                checked={profileShowAchievements}
                onChange={setProfileShowAchievements}
              />
              <Toggle
                label="Show study stats"
                description="Level, XP, streak, review count and deck counts. No attendance or marks."
                checked={profileShowStats}
                onChange={setProfileShowStats}
              />
            </>
          ) : (
            <p className="rounded-xl border border-line/70 bg-elevated/30 px-3 py-2.5 text-[11px] text-dim">
              Gamification is paused, so badges, titles and study stats are
              hidden from your profile. Your saved values return with the switch.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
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
            </Button>
            {showRewards ? (
              <Link
                to="/rewards"
                className="text-[10px] text-amber hover:underline"
              >
                Change frame, accent or title →
              </Link>
            ) : null}
          </div>
          <p className="text-[11px] leading-relaxed text-dim">
            Your email, SRN, attendance and marks are never shown on the public
            Pulse profile. Photo visibility still follows the setting above.
          </p>
        </div>
      </Card>

      {showLeaderboards ? (
      <Card>
        <CardHeader
          title="Leaderboards"
          subtitle="Opt-in section, course and global study rankings"
          icon={<Medal className="size-4" />}
          action={
            <Badge tone={data.leaderboard_opt_in ? "lime" : "muted"}>
              {data.leaderboard_opt_in
                ? data.leaderboard_display === "alias"
                  ? data.leaderboard_alias || "Alias"
                  : "Display name"
                : "Hidden"}
            </Badge>
          }
        />
        <div className="space-y-3 p-5">
          <p className="text-[11px] leading-relaxed text-muted">
            Leaderboards are opt-in only. Choose whether to appear, and whether
            to show your display name or an anonymous alias. Demo accounts are always excluded. Attendance, marks, grades, SRN and email never
            appear.
          </p>
          <Link to="/leaderboards">
            <Button size="sm" variant="secondary">
              <Trophy className="size-3.5" /> Manage leaderboard visibility
            </Button>
          </Link>
        </div>
      </Card>
      ) : null}

      <Card id="chat">
        <CardHeader
          title="Chat"
          subtitle="Direct messages, and who is allowed to start them with you"
          icon={<MessageCircle className="size-4" />}
        />
        <div className="space-y-3 p-5">
          <Toggle
            label="Allow direct messages"
            description="Turn off to refuse new conversations. Existing chats stay readable."
            checked={data.chat_enabled}
            onChange={(value) => void patch({ chat_enabled: value })}
          />
          {data.chat_enabled ? (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted">Who can message me</span>
              <select
                value={data.chat_privacy}
                onChange={(event) =>
                  void patch({ chat_privacy: event.target.value as typeof data.chat_privacy })
                }
                className="rounded-xl border border-line bg-elevated px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-lime/40"
              >
                <option value="section">Only my section (default)</option>
                <option value="course">My course — includes other sections</option>
                <option value="everyone">Anyone on PESU Pulse</option>
                <option value="nobody">Nobody new (read-only)</option>
              </select>
            </label>
          ) : null}
          {data.chat_enabled && data.chat_privacy === "course" ? (
            <p className="rounded-lg border border-sky/20 bg-sky/5 px-3 py-2 text-[11px] leading-relaxed text-sky">
              You are discoverable to students in other sections of your branch and
              programme who also chose “My course”. Section chat is unaffected.
            </p>
          ) : null}
          <p className="text-[11px] leading-relaxed text-dim">
            The section room is separate: everyone in your division can read and post
            there. Hiding from the directory still lets you read it.
          </p>

          <div className="rounded-xl border border-line bg-elevated/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-medium text-ink">
                  <BellRing className="size-3.5 text-lime" />
                  Message notifications
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-dim">
                  A notification for new chats while PESU Pulse is open in another
                  tab or running in the background.
                </p>
              </div>
              {notifyPermission === "granted" ? (
                <Badge tone="lime">On</Badge>
              ) : notifyPermission === "denied" ? (
                <Badge tone="danger">Blocked</Badge>
              ) : notifyPermission === "unsupported" ? (
                <Badge tone="muted">Unsupported</Badge>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void enableMessageNotifications()}
                >
                  Enable
                </Button>
              )}
            </div>
            {notifyPermission === "denied" ? (
              <p className="mt-2 text-[10px] leading-relaxed text-amber">
                Allow notifications for this site in your browser settings, then
                reload this page.
              </p>
            ) : null}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Install PESU Pulse"
          subtitle="Full-screen app with an offline shell — no store, no APK"
          icon={<Smartphone className="size-4" />}
        />
        <div className="space-y-3 p-5">
          {install.installed ? (
            <p className="text-xs text-lime">
              Installed. PESU Pulse now opens in its own window.
            </p>
          ) : install.canInstall ? (
            <Button size="sm" onClick={() => void install.install()}>
              <Smartphone className="size-3.5" />
              Install app
            </Button>
          ) : isIOS ? (
            <p className="text-xs leading-relaxed text-muted">
              On iPhone or iPad: open this page in <strong>Safari</strong>, tap{" "}
              <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-muted">
              On Android Chrome: open the browser menu and choose{" "}
              <strong>Install app</strong> (or “Add to Home screen”). On desktop
              Chrome/Edge, use the install icon in the address bar.
            </p>
          )}
          <p className="text-[11px] leading-relaxed text-dim">
            The app shell and the last successful response for every page are
            saved on this device, so attendance and flashcards open on weak campus
            Wi-Fi. Flashcards reviewed offline are queued and synced when the
            server is reachable. Signing out clears every saved copy.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/70 bg-elevated/40 px-3 py-2">
            <span className="text-[11px] text-dim">
              {offline.pending
                ? `${offline.pending} review${offline.pending === 1 ? "" : "s"} waiting to sync`
                : "Offline copy is up to date"}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (!window.confirm("Clear saved pages and queued reviews on this device?")) {
                  return;
                }
                void clearOfflineData().then(() =>
                  toast.push("Offline copy cleared", "success"),
                );
              }}
            >
              Clear saved data
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Data saving"
          subtitle="Slower refresh, less background traffic"
          icon={<Smartphone className="size-4" />}
        />
        <div className="space-y-2 p-5">
          <Toggle
            checked={lowData}
            onChange={setLowData}
            label="Low-data mode"
            description="Chat updates every 15 seconds instead of 3, dashboard and Today checks run three times less often, and API requests carry Save-Data. Offline caching still works."
          />
          <p className="text-[11px] leading-relaxed text-dim">
            Defaults to your browser or phone’s data-saver setting. Manual PDF and
            resource downloads are unchanged.
          </p>
        </div>
      </Card>

      <Card tour="settings-device">
        <CardHeader
          title="Appearance"
          subtitle="Light, dark, or follow your device — saved on this device"
          icon={<Sun className="size-4" />}
        />
        <div className="p-5">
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
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-medium transition ${
                  themeMode === value
                    ? "border-lime/50 bg-lime/10 text-lime shadow-[inset_0_0_0_1px_rgba(201,245,109,0.15)]"
                    : "border-line text-muted hover:bg-elevated hover:text-ink"
                }`}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-dim">
            System is the default and switches automatically with your device’s
            light/dark setting. On desktop, the sidebar toggle switches between
            light and dark immediately. On mobile, choose an option above.
          </p>
          {showRewards ? (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-line/70 bg-elevated/30 p-3">
              <span className="flex size-8 items-center justify-center rounded-full border border-line bg-surface">
                <Palette className="size-4 text-lime" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-ink">
                  Accent:{" "}
                  {ACCENTS.find((accent) => accent.key === data.theme_accent)
                    ?.label ?? "Pulse Lime"}
                </p>
                <p className="text-[10px] text-dim">
                  Collect accents from the weekly chest and equip them in Rewards.
                </p>
              </div>
              <Link to="/rewards">
                <Button size="sm" variant="secondary">
                  Change accent
                </Button>
              </Link>
            </div>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Accessibility"
          subtitle="Text size, motion and keyboard shortcuts — saved on this device"
          icon={<Accessibility className="size-4" />}
        />
        <div className="space-y-4 p-5">
          <div>
            <p className="text-sm font-medium text-ink">Text size</p>
            <p className="mt-0.5 text-xs text-muted">
              Also respects your browser or phone font-size setting.
            </p>
            <div
              id="text-size-options"
              role="radiogroup"
              aria-label="Text size"
              className="mt-2 flex flex-wrap gap-2"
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
                  const next = all[(index + step + all.length) % all.length][0];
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
                      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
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
                      "min-h-10 rounded-lg border px-3 text-xs transition",
                      textSize === value
                        ? "border-lime/50 bg-lime/10 text-lime"
                        : "border-line text-muted hover:text-ink",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <Toggle
            label="Reduce motion"
            description="Stops animations and smooth transitions in the app."
            checked={reduceMotion}
            onChange={(value) => {
              setReduceMotionState(value);
              setReduceMotion(value);
            }}
          />

          <div className="rounded-xl border border-line bg-elevated/40 p-3.5">
            <p className="flex items-center gap-2 text-xs font-medium text-muted">
              <Keyboard className="size-3.5" /> Keyboard shortcuts
            </p>
            <dl className="mt-2 grid gap-1.5 text-[11px] text-muted sm:grid-cols-2">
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
        </div>
      </Card>

    </div>
  );
}

