import {
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Clock3,
  Edit3,
  Flag,
  Gauge,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Target,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  Modal,
  ModalButton,
  Skeleton,
  Toggle,
  cx,
} from "../components/ui";
import { AdminMfaGate } from "../components/AdminMfaGate";
import { StoryModerationPanel } from "../components/stories/StoryModeration";
import {
  NumberStepper,
  Select,
  confirmDialog,
  promptDialog,
} from "../components/controls";
import {
  DauBarChart,
  ProgressRing,
  RangeToggle,
  StudyActivityChart,
  type AnalyticsRange,
} from "../components/AnalyticsCharts";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { can } from "../lib/permissions";
import { relativeTime } from "../lib/format";
import type {
  AdminAbuseFlag,
  AdminAbusePayload,
  AdminAnalytics,
  AdminCatalogBadge,
  AdminClubRequest,
  AdminClubRequestsPayload,
  ChatReport,
  ChatReportsPayload,
  AdminCatalogChallenge,
  AdminCatalogPayload,
  AdminFeaturesPayload,
  AdminOverview,
  AdminRecalculate,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const SEVERITY_TONE: Record<string, "danger" | "amber" | "muted"> = {
  high: "danger",
  medium: "amber",
  low: "muted",
};

const ABUSE_LABEL: Record<string, string> = {
  review_burst: "Review burst",
  xp_burst: "XP burst",
  challenge_claim_burst: "Challenge claim burst",
  duel_create_burst: "Duel invite burst",
  leaderboard_alias_collision: "Duplicate alias",
};

function shortDateTime(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function abuseDetail(flag: AdminAbuseFlag): string {
  const detail = flag.detail;
  if (typeof detail.reviews === "number") {
    return `${detail.reviews.toLocaleString()} reviews on ${detail.date}`;
  }
  if (typeof detail.points === "number") {
    return `${detail.points.toLocaleString()} XP on ${detail.date}`;
  }
  if (typeof detail.alias === "string") {
    const others = Array.isArray(detail.other_user_ids)
      ? detail.other_user_ids.length
      : 0;
    return `Alias “${detail.alias}” shared with ${others} other account${
      others === 1 ? "" : "s"
    }`;
  }
  if (typeof detail.claims_14d === "number") {
    return `${detail.claims_14d} challenge claims in 14 days`;
  }
  if (typeof detail.matches_14d === "number") {
    return `${detail.matches_14d} duel invites in 14 days`;
  }
  return JSON.stringify(detail);
}

function MetricCard({
  label,
  value,
  hint,
  icon,
  tone = "lime",
  action,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: React.ReactNode;
  tone?: "lime" | "sky" | "amber" | "danger";
  action?: React.ReactNode;
}) {
  const color = {
    lime: "text-lime border-lime/25 bg-lime/5",
    sky: "text-sky border-sky/25 bg-sky/5",
    amber: "text-amber border-amber/25 bg-amber/5",
    danger: "text-danger border-danger/25 bg-danger/5",
  }[tone];
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <span
          className={cx(
            "inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.12em]",
            color,
          )}
        >
          {icon}
          {label}
        </span>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <p className="mt-2 font-mono text-2xl font-semibold text-ink">{value}</p>
      <p className="mt-0.5 text-[10px] leading-relaxed text-dim">{hint}</p>
    </Card>
  );
}

function PulseStat({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: React.ReactNode;
  tone: "lime" | "sky" | "amber" | "danger";
}) {
  const color = {
    lime: "text-lime border-lime/25 bg-lime/5",
    sky: "text-sky border-sky/25 bg-sky/5",
    amber: "text-amber border-amber/25 bg-amber/5",
    danger: "text-danger border-danger/25 bg-danger/5",
  }[tone];
  return (
    <div className={cx("rounded-xl border p-3", color)}>
      <span className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.12em]">
        {icon}
        {label}
      </span>
      <p className="mt-1.5 font-mono text-xl font-semibold text-ink">{value}</p>
      <p className="text-[10px] leading-snug text-dim">{detail}</p>
    </div>
  );
}

function CatalogEditor({
  kind,
  item,
  metrics,
  onClose,
  onSaved,
}: {
  kind: "badge" | "challenge";
  item: AdminCatalogBadge | AdminCatalogChallenge;
  metrics: string[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const isBadge = kind === "badge";
  const badge = item as AdminCatalogBadge;
  const challenge = item as AdminCatalogChallenge;
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [xp, setXp] = useState(String(item.xp));
  const [target, setTarget] = useState(String(item.target));
  const [metric, setMetric] = useState(item.metric);
  const [active, setActive] = useState(item.active);
  const [tier, setTier] = useState<"common" | "uncommon" | "rare" | "epic">(
    badge.tier ?? "common",
  );
  const [titleReward, setTitleReward] = useState(badge.title_reward ?? "");
  const [period, setPeriod] = useState<"daily" | "weekly" | "one_off">(
    challenge.period ?? "daily",
  );
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await api.patch(`/admin/catalog/${kind}/${item.key}`, {
        title: title.trim(),
        description: description.trim(),
        xp: Math.max(0, Math.min(500, Number(xp) || 0)),
        target: Math.max(1, Math.min(100000, Number(target) || 1)),
        metric,
        active,
        ...(isBadge
          ? { tier, title_reward: titleReward.trim() }
          : { period }),
      });
      await onSaved();
      toast.push("Catalog item saved.", "success");
      onClose();
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not save this item.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    const confirmed = await confirmDialog({
      title: "Reset to the built-in default?",
      subtitle: "Your custom values for this catalog item will be replaced.",
      icon: RotateCcw,
      tone: "amber",
      confirmLabel: "Reset item",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await api.del(`/admin/catalog/${kind}/${item.key}`);
      await onSaved();
      toast.push("Catalog item reset.", "success");
      onClose();
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not reset this item.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  const INPUT =
    "h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/50";
  const LABEL =
    "text-[10px] font-medium leading-[14px] text-muted";

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${isBadge ? "badge" : "challenge"}: ${item.key}`}
      subtitle="The key and metric contract stay fixed; tuning and copy are editable."
      icon={Edit3}
      tone="amber"
      footer={
        <>
          <ModalButton
            variant="ghost"
            onClick={() => void reset()}
            disabled={busy || item.is_default}
            className="sm:mr-auto"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" /> Reset default
          </ModalButton>
          <ModalButton variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            onClick={() => void save()}
            loading={busy}
          >
            <Check className="size-3.5" aria-hidden="true" /> Save
          </ModalButton>
        </>
      }
    >
      <div className="flex flex-col gap-2.5">
        <label className="flex flex-col gap-1">
          <span className={LABEL}>Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={INPUT}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={LABEL}>Description</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            className="min-h-[52px] w-full resize-none rounded-[8px] border border-line bg-elevated px-3 py-2 text-[12px] leading-5 text-ink outline-none focus:border-lime/50"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <NumberStepper
            label="Target"
            value={target}
            onChange={(value) => setTarget(String(value))}
            min={1}
            max={100000}
            dense
            className="min-w-0"
          />
          <NumberStepper
            label="XP"
            value={xp}
            onChange={(value) => setXp(String(value))}
            min={0}
            max={500}
            suffix="award"
            helper="Capped at 500 per award."
            dense
            className="min-w-0"
          />
        </div>
        <Select
          label="Metric"
          value={metric}
          onChange={(event) => setMetric(event.target.value)}
          dense
          sheetTitle="Metric"
          sheetSubtitle="Progress metric tracked for this item"
        >
          {metrics.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
        {isBadge ? (
          <div className="grid grid-cols-2 gap-2">
            <Select
              label="Tier"
              value={tier}
              onChange={(event) =>
                setTier(
                  event.target.value as
                    | "common"
                    | "uncommon"
                    | "rare"
                    | "epic",
                )
              }
              dense
              className="min-w-0"
              sheetTitle="Tier"
              sheetSubtitle="Badge rarity tier"
            >
              {["common", "uncommon", "rare", "epic"].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Title reward</span>
              <input
                value={titleReward}
                onChange={(event) => setTitleReward(event.target.value)}
                placeholder="Optional"
                className={INPUT}
              />
            </label>
          </div>
        ) : (
          <Select
            label="Period"
            value={period}
            onChange={(event) =>
              setPeriod(
                event.target.value as "daily" | "weekly" | "one_off",
              )
            }
            dense
            sheetTitle="Period"
            sheetSubtitle="How often this challenge resets"
          >
            {["daily", "weekly", "one_off"].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
        )}
        <label className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-elevated px-3 py-2.5">
          <span className="min-w-0">
            <span className="block text-[12px] font-semibold leading-4 text-ink">
              Active
            </span>
            <span className="mt-0.5 block text-[10px] leading-[14px] text-dim">
              Inactive items stay in the catalog but disappear for students.
            </span>
          </span>
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            aria-label="Active"
            className="knob knob-compact"
          />
        </label>
      </div>
    </Modal>
  );
}

function CatalogTable({
  title,
  items,
  onEdit,
}: {
  title: string;
  items: (AdminCatalogBadge | AdminCatalogChallenge)[];
  onEdit: (item: AdminCatalogBadge | AdminCatalogChallenge) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
        {title}
      </p>
      <div className="overflow-hidden rounded-xl border border-line">
        <table className="w-full text-left text-xs">
          <thead className="bg-elevated text-[9px] uppercase tracking-[0.12em] text-dim">
            <tr>
              <th className="px-3 py-2 font-medium">Item</th>
              <th className="px-2 py-2 font-medium">Target</th>
              <th className="px-2 py-2 font-medium">XP</th>
              <th className="px-2 py-2 font-medium">State</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {items.map((item) => (
              <tr key={item.key} className="text-muted">
                <td className="px-3 py-2">
                  <p className="font-medium text-ink">{item.title}</p>
                  <p className="text-[10px] text-dim">{item.key}</p>
                </td>
                <td className="px-2 py-2 font-mono text-[10px]">
                  {item.target} · {item.metric}
                </td>
                <td className="px-2 py-2 font-mono text-[10px]">{item.xp}</td>
                <td className="px-2 py-2">
                  <Badge tone={item.active ? "lime" : "muted"}>
                    {item.active ? "Active" : "Hidden"}
                  </Badge>
                  {!item.is_default ? (
                    <Badge tone="amber" className="ml-1">
                      edited
                    </Badge>
                  ) : null}
                </td>
                <td className="px-2 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-ink"
                    aria-label={`Edit ${item.key}`}
                  >
                    <Edit3 className="size-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ChatReportsPanel() {
  const toast = useToast();
  const { data, loading, refetch } = useApi<ChatReportsPayload>(
    "/admin/moderation/chat/reports",
  );
  const [busy, setBusy] = useState<string | null>(null);

  async function dismiss(report: ChatReport) {
    const reason = await promptDialog({
      title: "Dismiss this report?",
      subtitle: `Chat report · ${report.reporter.email}`,
      label: "AUDIT NOTE",
      defaultValue: "Reviewed by moderation",
      hint: "Pre-filled with the default — edit or keep it. Only admins see the audit log.",
      icon: Flag,
      tone: "amber",
      confirmLabel: "Dismiss report",
      maxLength: 300,
    });
    if (reason === null) return;
    setBusy(`dismiss:${report.id}`);
    try {
      await api.post(`/admin/moderation/chat/reports/${report.id}/dismiss`, {
        reason: reason.trim() || "Reviewed by moderation",
      });
      await refetch(true);
      toast.push("Report dismissed.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not dismiss report.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function removeMessage(report: ChatReport) {
    const reason = await promptDialog({
      title: "Remove this message?",
      subtitle: `Message #${report.message.id} · ${report.author.email}`,
      label: "AUDIT NOTE",
      defaultValue: "Removed by moderation",
      hint: "The message and its open reports are hidden immediately. Only admins see the audit log.",
      icon: Trash2,
      tone: "danger",
      confirmLabel: "Remove message",
      maxLength: 300,
    });
    if (reason === null) return;
    setBusy(`delete:${report.id}`);
    try {
      await api.post(
        `/admin/moderation/chat/messages/${report.message.id}/delete`,
        { reason: reason.trim() || "Removed by moderation" },
      );
      await refetch(true);
      toast.push("Message removed and open reports resolved.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not remove message.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function muteAuthor(report: ChatReport) {
    const hoursText = await promptDialog({
      title: "Mute chat for this student?",
      subtitle: `Chat · ${report.author.email}`,
      label: "DURATION (HOURS, 1–720)",
      defaultValue: "24",
      hint: "Choose a duration between 1 and 720 hours.",
      icon: VolumeX,
      tone: "danger",
      confirmLabel: "Continue",
      validate: (value) => {
        const parsed = Number(value);
        if (!Number.isFinite(parsed) || parsed < 1 || parsed > 720) {
          return "Choose a duration between 1 and 720 hours.";
        }
        return null;
      },
    });
    if (hoursText === null) return;
    const hours = Number(hoursText);
    if (!Number.isFinite(hours) || hours < 1 || hours > 720) {
      toast.push("Choose a duration between 1 and 720 hours.", "error");
      return;
    }
    const reason = await promptDialog({
      title: "Reason for muting?",
      subtitle: `Chat · ${report.author.email}`,
      label: "AUDIT NOTE",
      defaultValue: report.reason || "Chat moderation",
      hint: "Shown in the admin audit log. Only admins can see it.",
      icon: VolumeX,
      tone: "danger",
      confirmLabel: "Mute chat",
      required: true,
      maxLength: 300,
    });
    if (reason === null || !reason.trim()) return;
    setBusy(`mute:${report.id}`);
    try {
      await api.post(`/admin/moderation/users/${report.author.id}/mute`, {
        seconds: Math.round(hours * 3600),
        reason: reason.trim(),
      });
      await refetch(true);
      toast.push(`Chat muted for ${report.author.email}.`, "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not mute this account.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function unmuteAuthor(report: ChatReport) {
    const reason = await promptDialog({
      title: "Unmute this account?",
      subtitle: `Chat · ${report.author.email}`,
      label: "AUDIT NOTE",
      defaultValue: "Reviewed",
      hint: "Pre-filled with the default — edit or keep it. Only admins see the audit log.",
      icon: Volume2,
      tone: "lime",
      confirmLabel: "Unmute chat",
      maxLength: 300,
    });
    if (reason === null) return;
    setBusy(`unmute:${report.id}`);
    try {
      await api.post(`/admin/moderation/users/${report.author.id}/unmute`, {
        reason: reason.trim() || "Reviewed",
      });
      await refetch(true);
      toast.push(`Chat unmuted for ${report.author.email}.`, "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not unmute this account.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  const reports = data?.reports ?? [];

  return (
    <Card>
      <CardHeader
        title="Chat reports"
        subtitle="Open student reports. Removing a message resolves its open reports and notifies the conversation over WebSocket."
        icon={<MessageSquare className="size-4" />}
        action={
          <div className="flex items-center gap-2">
            <Badge tone="amber">{reports.length} open</Badge>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void refetch(true)}
              loading={loading && Boolean(data)}
            >
              <RefreshCw className="size-3.5" /> Refresh
            </Button>
          </div>
        }
      />
      <div className="divide-y divide-line/60">
        {loading && !data ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : reports.length === 0 ? (
          <p className="px-5 py-6 text-center text-[11px] text-dim">
            No open chat reports.
          </p>
        ) : (
          reports.map((report) => {
            const muted =
              Boolean(report.author.chat_muted_until) &&
              new Date(report.author.chat_muted_until as string).getTime() >
                Date.now();
            return (
              <div key={report.id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="amber">Report #{report.id}</Badge>
                  <span className="text-[10px] text-dim">
                    {shortDateTime(report.created_at ?? "")}
                  </span>
                  {report.author.is_staff ? (
                    <Badge tone="sky">
                      {report.author.role_labels.join(" + ") || "Staff"}
                    </Badge>
                  ) : null}
                  {muted ? (
                    <Badge tone="danger">
                      <VolumeX className="size-3" /> Muted
                    </Badge>
                  ) : null}
                </div>
                <div className="rounded-xl border border-line/70 bg-elevated/30 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-dim">
                    Reported message · {report.thread.kind}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-xs text-ink">
                    {report.message.deleted
                      ? "This message was already removed."
                      : report.message.kind === "gif"
                        ? "[GIF]"
                        : report.message.body}
                  </p>
                  <p className="mt-2 text-[10px] text-muted">
                    Author: {report.author.display_name || report.author.email}
                    {report.author.srn ? ` · ${report.author.srn}` : ""} ·{" "}
                    {report.author.email}
                  </p>
                  <p className="text-[10px] text-muted">
                    Reported by {report.reporter.display_name || "Student"} ·{" "}
                    {report.reporter.email}
                  </p>
                  <p className="mt-1 text-[10px] text-amber">
                    Reason: {report.reason}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {!report.message.deleted && report.author.can_moderate ? (
                    <Button
                      size="sm"
                      variant="danger"
                      loading={busy === `delete:${report.id}`}
                      onClick={() => void removeMessage(report)}
                    >
                      <Trash2 className="size-3.5" /> Remove message
                    </Button>
                  ) : null}
                  {report.author.can_moderate ? (
                    muted ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy === `unmute:${report.id}`}
                        onClick={() => void unmuteAuthor(report)}
                      >
                        <Volume2 className="size-3.5" /> Unmute
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy === `mute:${report.id}`}
                        onClick={() => void muteAuthor(report)}
                      >
                        <VolumeX className="size-3.5" /> Mute chat
                      </Button>
                    )
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === `dismiss:${report.id}`}
                    onClick={() => void dismiss(report)}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}

function ClubRequestsPanel() {
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<AdminClubRequestsPayload>(
    "/admin/moderation/clubs?status=pending",
  );
  const [busy, setBusy] = useState<string | null>(null);

  async function approve(club: AdminClubRequest) {
    setBusy(`approve:${club.id}`);
    try {
      await api.post(`/admin/moderation/clubs/${club.id}/approve`);
      await refetch(true);
      toast.push(`${club.name} approved and published.`, "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not approve this club.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function decline(club: AdminClubRequest) {
    const reason = await promptDialog({
      title: "Decline this club request?",
      subtitle: `Club request · ${club.name}`,
      label: "REASON FOR THE OWNER",
      defaultValue: "Not ready to publish yet",
      hint: "Shared with the club owner so they can fix and resubmit.",
      icon: ShieldAlert,
      tone: "danger",
      confirmLabel: "Decline request",
      maxLength: 300,
    });
    if (reason === null) return;
    setBusy(`decline:${club.id}`);
    try {
      await api.post(`/admin/moderation/clubs/${club.id}/reject`, {
        reason: reason.trim() || "Not approved right now.",
      });
      await refetch(true);
      toast.push(`${club.name} request declined.`, "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not decline this club.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  const requests = data?.clubs ?? [];

  return (
    <Card>
      <CardHeader
        title="E-Club requests"
        subtitle="Student club requests wait here until a moderator or admin approves them. Approved clubs become public with their chat room."
        icon={<Users className="size-4" />}
        action={<Badge tone="amber">{requests.length} pending</Badge>}
      />
      {loading && !data ? (
        <div className="p-5">
          <Skeleton className="h-24 w-full" />
        </div>
      ) : error && !data ? (
        <p className="px-5 py-6 text-center text-[11px] text-danger">{error}</p>
      ) : requests.length ? (
        <div className="divide-y divide-line/60">
          {requests.map((club) => (
            <div key={club.id} className="space-y-2 px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                    {club.name}
                    <Badge tone="muted">{club.topic_label}</Badge>
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {club.description || "No description provided."}
                  </p>
                  <p className="mt-1 text-[10px] text-dim">
                    Requested by {club.owner.name} · {club.owner.email}
                    {club.owner.srn ? ` · ${club.owner.srn}` : ""}
                    {club.created_at ? ` · ${relativeTime(club.created_at)}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    loading={busy === `approve:${club.id}`}
                    onClick={() => void approve(club)}
                  >
                    <CheckCircle2 className="size-3.5" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={busy === `decline:${club.id}`}
                    onClick={() => void decline(club)}
                  >
                    Decline
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="px-5 py-6 text-center text-[11px] text-dim">
          No pending club requests.
        </p>
      )}
    </Card>
  );
}

export function AdminOpsPage() {
  const { user, refresh: refreshUser } = useAuth();
  const toast = useToast();
  const securityReady = Boolean(user?.mfa_enabled && user?.mfa_recent);
  const canAnalytics = can(user, "admin.analytics");
  const canFeatures = can(user, "features.manage");
  const canCatalog = can(user, "content.catalog.manage");
  const canAbuse = can(user, "moderation.abuse");
  const canRecalc = can(user, "users.recalculate");
  const canChat = can(user, "moderation.chat");
  const canClubs = can(user, "clubs.moderate");
  const canStories = can(user, "stories.moderate");
  const analytics = useApi<AdminAnalytics>(
    securityReady && canAnalytics ? "/admin/analytics?days=30" : null,
  );
  const features = useApi<AdminFeaturesPayload>(
    securityReady && canFeatures ? "/admin/features" : null,
  );
  const catalog = useApi<AdminCatalogPayload>(
    securityReady && canCatalog ? "/admin/catalog" : null,
  );
  const abuse = useApi<AdminAbusePayload>(
    securityReady && canAbuse ? "/admin/abuse" : null,
  );
  const overview = useApi<AdminOverview>(
    securityReady && canRecalc ? "/admin/overview" : null,
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>(7);
  const [editing, setEditing] = useState<{
    kind: "badge" | "challenge";
    item: AdminCatalogBadge | AdminCatalogChallenge;
  } | null>(null);
  const [selectedUser, setSelectedUser] = useState("");
  const [recalcStreaks, setRecalcStreaks] = useState(true);
  const [recalcPoints, setRecalcPoints] = useState(true);
  const [recalcResult, setRecalcResult] = useState<AdminRecalculate | null>(null);

  const activeUsers = useMemo(
    () =>
      (overview.data?.users ?? []).filter(
        (item) => !item.is_self && item.access_status === "active",
      ),
    [overview.data],
  );

  if (!user || !can(user, "staff.access")) return <Navigate to="/" replace />;
  if (!securityReady) {
    return <AdminMfaGate user={user} refresh={refreshUser} />;
  }

  async function toggleFeature(key: string, enabled: boolean) {
    setBusy(`feature:${key}`);
    try {
      await api.patch(`/admin/features/${key}`, { enabled });
      await features.refetch(true);
      await refreshUser();
      await analytics.refetch(true);
      toast.push(
        `${enabled ? "Enabled" : "Paused"} ${key.replaceAll("_", " ")}.`,
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not update the flag.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function scanAbuse() {
    setBusy("abuse:scan");
    try {
      const result = await api.post<AdminAbusePayload & { created: number }>(
        "/admin/abuse/scan",
      );
      await abuse.refetch(true);
      await analytics.refetch(true);
      toast.push(
        `Scan complete: ${result.created} new signal${
          result.created === 1 ? "" : "s"
        }.`,
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not run the scan.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function dismissFlag(flag: AdminAbuseFlag) {
    const reason = await promptDialog({
      title: "Dismiss this signal?",
      subtitle: `${ABUSE_LABEL[flag.kind] ?? flag.kind} · ${
        flag.user_email ?? `user ${flag.user_id}`
      }`,
      label: "AUDIT NOTE",
      defaultValue: "Reviewed by admin",
      hint: "Pre-filled with the default — edit or keep it. Only admins see the audit log.",
      icon: ShieldAlert,
      tone: "amber",
      confirmLabel: "Dismiss signal",
      maxLength: 300,
    });
    if (reason === null) return;
    setBusy(`abuse:${flag.id}`);
    try {
      await api.post(`/admin/abuse/${flag.id}/dismiss`, { reason });
      await abuse.refetch(true);
      await analytics.refetch(true);
      toast.push("Abuse signal dismissed.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not dismiss this signal.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function recalculate(dryRun: boolean) {
    if (!selectedUser) return;
    setBusy(dryRun ? "recalc:preview" : "recalc:apply");
    try {
      const result = await api.post<AdminRecalculate>(
        `/admin/users/${selectedUser}/recalculate`,
        {
          streaks: recalcStreaks,
          points: recalcPoints,
          dry_run: dryRun,
        },
      );
      setRecalcResult(result);
      if (!dryRun) {
        await analytics.refetch(true);
        toast.push("Student stats recalculated and audited.", "success");
      }
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not recalculate stats.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  const loadingAny =
    (canAnalytics && analytics.loading && !analytics.data) ||
    (canFeatures && features.loading && !features.data) ||
    (canCatalog && catalog.loading && !catalog.data) ||
    (canAbuse && abuse.loading && !abuse.data) ||
    (canRecalc && overview.loading && !overview.data);
  if (loadingAny) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const data = analytics.data;
  const maxStreak = data
    ? Math.max(1, ...data.streak_distribution.map((bucket) => bucket.count))
    : 1;
  const trendPoints = data
    ? data.dau_series.slice(-analyticsRange)
    : [];
  const averageDau = data
    ? analyticsRange === 7
      ? data.dau_avg_7
      : data.dau_avg_30
    : 0;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
          >
            <ArrowLeft className="size-3" /> Staff console
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            Staff operations
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Analytics, feature flags, catalog tuning, recalculation, abuse
            review and chat reports — limited to the permissions of your roles.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data ? (
            <Badge tone="sky">
              <Clock3 className="size-3" /> {data.timezone}
            </Badge>
          ) : null}
          <Badge tone="lime">
            <ShieldCheck className="size-3" />{" "}
            {user.role_labels?.join(" + ") || "Staff"}
          </Badge>
          <Link to="/admin">
            <Button size="sm" variant="secondary">
              <ShieldCheck className="size-3.5" /> Staff console
            </Button>
          </Link>
        </div>
      </header>

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <MetricCard
              label="DAU"
              value={data.dau}
              hint={`${data.dau_pct}% of ${data.active_users} active students today`}
              icon={<Users className="size-3" />}
            />
            <MetricCard
              label="MAU"
              value={data.mau}
              hint={`${data.mau_pct}% of active students · rolling 30 days`}
              icon={<Clock3 className="size-3" />}
              tone="sky"
            />
            <MetricCard
              label="Avg DAU"
              value={averageDau.toFixed(1)}
              hint={`Rolling ${analyticsRange}-day daily average`}
              icon={<Gauge className="size-3" />}
              tone="amber"
              action={
                <RangeToggle
                  value={analyticsRange}
                  onChange={setAnalyticsRange}
                  label="Average DAU window"
                />
              }
            />
            <MetricCard
              label="Daily goal"
              value={`${data.goals.daily.pct}%`}
              hint={`${data.goals.daily.met} of ${data.goals.daily.active} active today`}
              icon={<Target className="size-3" />}
              tone="amber"
            />
            <MetricCard
              label="Challenges"
              value={`${data.challenges.participation_pct}%`}
              hint={`${data.challenges.participants} participants this week`}
              icon={<Trophy className="size-3" />}
              tone="sky"
            />
            <MetricCard
              label="Leaderboards"
              value={`${data.leaderboards.pct}%`}
              hint={`${data.leaderboards.opted_in} opted in · ${data.leaderboards.alias_count} aliases`}
              icon={<BarChart3 className="size-3" />}
              tone="danger"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
            <Card>
              <CardHeader
                title="Daily active students"
                subtitle={`Distinct active students per day for the last ${analyticsRange} days (${data.timezone}). Select a bar for exact daily detail.`}
                icon={<Gauge className="size-4" />}
                action={
                  <RangeToggle
                    value={analyticsRange}
                    onChange={setAnalyticsRange}
                    label="Daily active chart window"
                  />
                }
              />
              <div className="p-5">
                <DauBarChart points={trendPoints} />
              </div>
            </Card>
            <Card>
              <CardHeader
                title="Streak distribution"
                subtitle="Current study streak across active students."
                icon={<Zap className="size-4" />}
              />
              <div className="space-y-3 p-5">
                {data.streak_distribution.map((bucket) => {
                  const share = data.active_users
                    ? Math.round((bucket.count / data.active_users) * 100)
                    : 0;
                  return (
                    <div key={bucket.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="text-muted">
                          {bucket.label} day streak
                        </span>
                        <span className="font-mono text-ink">
                          {bucket.count}{" "}
                          <span className="text-dim">· {share}%</span>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-line/60">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-lime/55 to-lime"
                          style={{
                            width: `${Math.max(
                              bucket.count ? 3 : 0,
                              (bucket.count / maxStreak) * 100,
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
            <Card>
              <CardHeader
                title="Reviews & daily goals"
                subtitle={`Flashcard reviews and students hitting their daily goal over the last ${analyticsRange} days.`}
                icon={<BarChart3 className="size-4" />}
                action={<Badge tone="sky">{analyticsRange} days</Badge>}
              />
              <div className="p-5">
                <StudyActivityChart points={trendPoints} />
              </div>
            </Card>
            <Card>
              <CardHeader
                title="Platform pulses"
                subtitle="This week's gamification and moderation activity."
                icon={<Zap className="size-4" />}
              />
              <div className="grid grid-cols-2 gap-2 p-4">
                <PulseStat
                  label="Chests"
                  value={data.rewards.chests_this_week}
                  detail="awarded this week"
                  icon={<Trophy className="size-3" />}
                  tone="lime"
                />
                <PulseStat
                  label="Freezes"
                  value={data.rewards.freeze_tokens_outstanding}
                  detail="tokens outstanding"
                  icon={<Zap className="size-3" />}
                  tone="sky"
                />
                <PulseStat
                  label="Duels"
                  value={data.duels.matches_this_week}
                  detail="matches this week"
                  icon={<MessageSquare className="size-3" />}
                  tone="amber"
                />
                <PulseStat
                  label="Open flags"
                  value={data.abuse.open_flags}
                  detail="abuse signals"
                  icon={<ShieldAlert className="size-3" />}
                  tone="danger"
                />
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Engagement & adoption"
              subtitle="Ring gauges over the current active student base. Select any chart bar to inspect that day."
              icon={<Target className="size-4" />}
            />
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 p-5 sm:grid-cols-3 xl:grid-cols-5">
              <ProgressRing
                value={data.stickiness_pct}
                label="DAU / MAU"
                detail={`${data.dau} of ${data.mau} monthly active today`}
                color="var(--color-lime)"
              />
              <ProgressRing
                value={data.goals.daily.pct}
                label="Daily goal"
                detail={`${data.goals.daily.met} of ${data.goals.daily.active} active today`}
                color="var(--color-amber)"
              />
              <ProgressRing
                value={data.goals.weekly.pct}
                label="Weekly goal"
                detail={`${data.goals.weekly.met} of ${data.goals.weekly.active} this week · target ${data.goals.weekly.target_reviews}`}
                color="var(--color-sky)"
              />
              <ProgressRing
                value={data.challenges.participation_pct}
                label="Challenges"
                detail={`${data.challenges.participants} joined · ${data.challenges.completed} completed · ${data.challenges.claimed} claimed`}
                color="var(--color-lime)"
              />
              <ProgressRing
                value={data.leaderboards.pct}
                label="Leaderboards"
                detail={`${data.leaderboards.opted_in} opted in · ${data.leaderboards.alias_count} aliases`}
                color="var(--color-amber)"
              />
            </div>
          </Card>
        </>
      ) : canAnalytics && analytics.error ? (
        <Card className="p-6">
          <p className="text-sm font-semibold text-ink">
            Analytics are unavailable
          </p>
          <p className="mt-1 text-[11px] text-danger">{analytics.error}</p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-3"
            onClick={() => void analytics.refetch()}
          >
            <RefreshCw className="size-3.5" /> Try again
          </Button>
        </Card>
      ) : null}

      {canFeatures ? (
      <Card>
        <CardHeader
          title="Feature flags by phase"
          subtitle="Pause a phase instantly. Environment values are the fallback; database overrides survive restarts."
          icon={<Flag className="size-4" />}
          action={
            <Badge tone="amber">
              {features.data?.flags.filter((flag) => flag.enabled).length ?? 0}/
              {features.data?.flags.length ?? 0} enabled
            </Badge>
          }
        />
        <div className="grid gap-2 p-3 md:grid-cols-2">
          {features.data?.flags.map((flag) => (
            <Toggle
              key={flag.key}
              checked={flag.enabled}
              onChange={(value) => void toggleFeature(flag.key, value)}
              disabled={busy === `feature:${flag.key}`}
              label={`${
                typeof flag.phase === "number"
                  ? `Phase ${flag.phase}`
                  : flag.phase
              } · ${flag.label}`}
              description={`${flag.description} Source: ${flag.source}.${
                flag.updated_at
                  ? ` Updated ${relativeTime(flag.updated_at)}.`
                  : ""
              }`}
            />
          ))}
        </div>
      </Card>
      ) : null}

      {canCatalog ? (
      <Card>
        <CardHeader
          title="Badge & challenge catalogs"
          subtitle="Edit copy, targets, XP, tier/period and visibility. Keys and metric contracts stay fixed."
          icon={<Edit3 className="size-4" />}
          action={
            <Badge tone="muted">
              {catalog.data?.badges.length ?? 0} badges ·{" "}
              {catalog.data?.challenges.length ?? 0} challenges
            </Badge>
          }
        />
        <div className="grid gap-5 p-5 xl:grid-cols-2">
          <CatalogTable
            title="Badges"
            items={catalog.data?.badges ?? []}
            onEdit={(item) => setEditing({ kind: "badge", item })}
          />
          <CatalogTable
            title="Challenges"
            items={catalog.data?.challenges ?? []}
            onEdit={(item) => setEditing({ kind: "challenge", item })}
          />
        </div>
      </Card>
      ) : null}

      {(canRecalc || canAbuse) ? (
      <div className="grid gap-4 lg:grid-cols-2">
        {canRecalc ? (
        <Card>
          <CardHeader
            title="Recalculate a student"
            subtitle="Preview first. Streak rebuilds use activity, repairs and freezes; points rebuild only login, review and goal XP."
            icon={<RefreshCw className="size-4" />}
          />
          <div className="space-y-3 p-5">
            <Select
              label="Student"
              value={selectedUser}
              onChange={(event) => {
                setSelectedUser(event.target.value);
                setRecalcResult(null);
              }}
              options={activeUsers.map((item) => ({
                value: item.id,
                label: item.display_name || item.email,
                description: item.email,
              }))}
              placeholder="Choose a student…"
              sheetTitle="Student"
              sheetSubtitle="Search by name or email"
            />
            <div className="grid grid-cols-2 gap-2">
              <Toggle
                checked={recalcStreaks}
                onChange={(value) => {
                  setRecalcStreaks(value);
                  setRecalcResult(null);
                }}
                label="Streaks"
                description="Study and login counters."
              />
              <Toggle
                checked={recalcPoints}
                onChange={(value) => {
                  setRecalcPoints(value);
                  setRecalcResult(null);
                }}
                label="Activity XP"
                description="Preserves badges, challenges, chests and milestones."
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={!selectedUser || busy !== null}
                onClick={() => void recalculate(true)}
                loading={busy === "recalc:preview"}
              >
                Preview
              </Button>
              <Button
                size="sm"
                disabled={
                  !selectedUser ||
                  busy !== null ||
                  !recalcResult ||
                  recalcResult.dry_run === false
                }
                onClick={() => void recalculate(false)}
                loading={busy === "recalc:apply"}
              >
                <CheckCircle2 className="size-3.5" /> Apply
              </Button>
            </div>
            {recalcResult ? (
              <div className="rounded-xl border border-line/70 bg-elevated/30 p-3 text-[11px] text-muted">
                <p className="font-semibold text-ink">
                  {recalcResult.dry_run ? "Preview" : "Applied"} ·{" "}
                  {recalcResult.user.email}
                </p>
                {recalcResult.streaks ? (
                  <p className="mt-1">
                    Streak: {String(recalcResult.streaks.before.study_current)} →{" "}
                    {String(recalcResult.streaks.after.study_current)} current,{" "}
                    {String(recalcResult.streaks.before.study_best)} →{" "}
                    {String(recalcResult.streaks.after.study_best)} best
                  </p>
                ) : null}
                {recalcResult.points ? (
                  <p className="mt-1">
                    XP: {recalcResult.points.total_before.toLocaleString()} →{" "}
                    {recalcResult.points.total_after.toLocaleString()} ·{" "}
                    {recalcResult.points.awards} rebuilt activity awards
                  </p>
                ) : null}
                {recalcResult.dry_run ? (
                  <p className="mt-1 text-amber">
                    Nothing was written. Apply to commit and audit.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </Card>
        ) : null}

        {canAbuse ? (
        <Card>
          <CardHeader
            title="Abuse signals"
            subtitle="Advisory findings, never automatic bans. Review and dismiss with a note."
            icon={<ShieldAlert className="size-4" />}
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void scanAbuse()}
                loading={busy === "abuse:scan"}
              >
                <RefreshCw className="size-3.5" /> Scan
              </Button>
            }
          />
          <div className="divide-y divide-line/60">
            {abuse.data?.flags.length ? (
              abuse.data.flags.slice(0, 8).map((flag) => (
                <div key={flag.id} className="flex items-start gap-2 px-5 py-3">
                  <Badge tone={SEVERITY_TONE[flag.severity] ?? "muted"}>
                    {flag.severity}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink">
                      {ABUSE_LABEL[flag.kind] ?? flag.kind}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted">
                      {flag.user_name || flag.user_email || `User ${flag.user_id}`} ·{" "}
                      {abuseDetail(flag)}
                    </p>
                    <p className="mt-0.5 text-[9px] text-dim">
                      {shortDateTime(flag.created_at)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void dismissFlag(flag)}
                    loading={busy === `abuse:${flag.id}`}
                  >
                    Dismiss
                  </Button>
                </div>
              ))
            ) : (
              <p className="px-5 py-6 text-center text-[11px] text-dim">
                No open signals. Run a scan after a busy week.
              </p>
            )}
          </div>
        </Card>
        ) : null}
      </div>
      ) : null}

      {canStories ? <StoryModerationPanel /> : null}

      {canClubs ? <ClubRequestsPanel /> : null}

      {canChat ? <ChatReportsPanel /> : null}

      <p className="flex items-start gap-2 text-[10px] leading-relaxed text-dim">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
        {data?.privacy ? `${data.privacy} ` : ""}Every staff mutation is
        appended to the HMAC audit chain visible in the staff console.
      </p>

      {editing ? (
        <CatalogEditor
          key={`${editing.kind}:${editing.item.key}`}
          kind={editing.kind}
          item={editing.item}
          metrics={
            editing.kind === "badge"
              ? (catalog.data?.metrics.badges ?? [])
              : (catalog.data?.metrics.challenges ?? [])
          }
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await catalog.refetch(true);
          }}
        />
      ) : null}
    </div>
  );
}
