import {
  AlertTriangle,
  Bell,
  BellRing,
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Layers,
  MapPin,
  MessageCircle,
  RefreshCw,
  Smartphone,
  Trash2,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { NotificationSetup } from "../components/NotificationSetup";
import { SwipeToDelete } from "../components/SwipeToDelete";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
  cx,
} from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { relativeTime } from "../lib/format";
import type { PushStatus, UpdatesPayload, UpdateItem } from "../lib/types";
import { useApi } from "../lib/useApi";

const TONE_TEXT: Record<UpdateItem["tone"], string> = {
  lime: "text-lime",
  amber: "text-amber",
  danger: "text-danger",
  sky: "text-sky",
  muted: "text-muted",
};

function iconFor(kind: string, tone?: string) {
  if (kind === "chat") return MessageCircle;
  if (kind === "notice") return Bell;
  if (kind === "attendance") return tone === "danger" ? XCircle : CheckCircle2;
  if (kind === "threshold") return AlertTriangle;
  if (kind === "marks" || kind === "assignment" || kind === "assignment_due")
    return ClipboardList;
  if (kind === "timetable" || kind === "class_reminder") return Clock3;
  if (kind === "flashcards") return Layers;
  if (kind === "seating") return MapPin;
  if (kind === "material") return Layers;
  return CalendarCheck2;
}

const FILTERS = [
  { key: "all", label: "Everything" },
  { key: "attendance", label: "Attendance" },
  { key: "assignments", label: "Deadlines" },
  { key: "chat", label: "Chat" },
  { key: "other", label: "Other" },
] as const;

function filterOf(item: UpdateItem): (typeof FILTERS)[number]["key"] {
  if (
    item.kind === "attendance" ||
    item.kind === "threshold" ||
    item.kind === "present" ||
    item.kind === "absence"
  ) {
    return "attendance";
  }
  if (
    item.kind === "assignment" ||
    item.kind === "assignment_due" ||
    item.kind === "marks" ||
    item.kind === "result"
  ) {
    return "assignments";
  }
  if (item.kind === "chat") return "chat";
  return "other";
}

function PushStatusCard({ onChanged }: { onChanged: () => void }) {
  const toast = useToast();
  const { data, refetch } = useApi<PushStatus>("/notifications/status", {
    pollMs: 60_000,
  });
  const [busy, setBusy] = useState(false);

  async function test() {
    setBusy(true);
    try {
      const result = await api.post<{ sent: number; reason: string | null }>(
        "/notifications/test",
      );
      if (result.sent > 0) {
        toast.push("Test notification sent to your devices", "success");
      } else {
        toast.push(result.reason || "No registered device", "error");
      }
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not send the test",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Delivery"
        subtitle="One place for browser and Android notifications"
        icon={<Smartphone className="size-4" />}
        action={
          <Button size="sm" variant="secondary" onClick={() => void test()} loading={busy}>
            <BellRing className="size-3.5" />
            Test
          </Button>
        }
      />
      <div className="grid gap-2 p-4 sm:grid-cols-2">
        <div className="rounded-xl border border-line/70 bg-elevated/30 p-3">
          <p className="text-xs font-medium text-ink">Browser / PWA</p>
          <p className="mt-1 text-[11px] text-muted">
            {data?.web_devices ?? 0} device
            {(data?.web_devices ?? 0) === 1 ? "" : "s"} registered
          </p>
          <p className="mt-1 text-[10px] text-dim">
            {data?.web_push ? "Browser delivery is active." : "Browser delivery is not active in this demo."}
          </p>
        </div>
        <div className="rounded-xl border border-line/70 bg-elevated/30 p-3">
          <p className="text-xs font-medium text-ink">Android app</p>
          <p className="mt-1 text-[11px] text-muted">
            {data?.android_devices ?? 0} device
            {(data?.android_devices ?? 0) === 1 ? "" : "s"} registered
          </p>
          <p className="mt-1 text-[10px] text-dim">
            {data?.fcm
              ? "Android delivery is active."
              : "Android delivery is not active in this demo."}
          </p>
        </div>
      </div>
      <div className="border-t border-line/60 px-4 py-3">
        <NotificationSetup />
      </div>
      <div className="border-t border-line/60 px-4 py-3 text-right">
        <Link
          to="/settings"
          onClick={onChanged}
          className="text-[11px] text-sky hover:underline"
        >
          Quiet hours, per-type switches and daily cap →
        </Link>
      </div>
    </Card>
  );
}

export function NotificationsPage() {
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<UpdatesPayload>(
    "/updates/center?limit=100",
    { pollMs: 60_000 },
  );
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [marking, setMarking] = useState(false);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<Set<string>>(new Set());

  const items = useMemo(
    () =>
      (data?.items ?? []).filter(
        (item) =>
          !removed.has(item.id) &&
          (filter === "all" || filterOf(item) === filter),
      ),
    [data?.items, filter, removed],
  );

  async function remove(item: UpdateItem) {
    if (deleting.has(item.id)) return;
    setRemoved((current) => new Set(current).add(item.id));
    setDeleting((current) => new Set(current).add(item.id));
    try {
      await api.del(`/updates/items/${encodeURIComponent(item.id)}`);
      window.dispatchEvent(new Event("pesu:updates-seen"));
      toast.push("Notification deleted", "success");
      await refetch(true);
    } catch (err) {
      setRemoved((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
      toast.push(
        err instanceof ApiError ? err.message : "Could not delete notification",
        "error",
      );
    } finally {
      setDeleting((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  }

  async function markAllRead() {
    setMarking(true);
    try {
      await api.post("/updates/seen");
      window.dispatchEvent(new Event("pesu:updates-seen"));
      await refetch(true);
      toast.push("Notification centre marked read", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not mark notifications read",
        "error",
      );
    } finally {
      setMarking(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted">
            Attendance, deadlines, results, class reminders, chat and section
            activity in one place. This inbox clears after 24 hours.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(data?.unread ?? 0) > 0 ? (
            <Badge tone="sky">{data?.unread} unread</Badge>
          ) : null}
          <Button size="sm" variant="secondary" onClick={() => void refetch()}>
            <RefreshCw className="size-3.5" />
            Refresh
          </Button>
          {data?.items.length ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void markAllRead()}
              loading={marking}
            >
              Mark all read
            </Button>
          ) : null}
        </div>
      </header>

      <PushStatusCard onChanged={() => void refetch(true)} />

      <div
        role="tablist"
        aria-label="Notification filters"
        className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1"
      >
        {FILTERS.map((entry) => (
          <button
            key={entry.key}
            type="button"
            role="tab"
            aria-selected={filter === entry.key}
            onClick={() => setFilter(entry.key)}
            className={cx(
              "min-h-10 shrink-0 rounded-lg px-3 text-[11px] font-medium transition",
              filter === entry.key
                ? "bg-elevated text-ink"
                : "text-muted hover:text-ink",
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <Skeleton className="h-72 w-full" />
      ) : error ? (
        <Card>
          <ErrorState
            title="Could not load notifications"
            body={error}
            onRetry={() => void refetch()}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title={
              filter === "all"
                ? "Nothing new in the last 24 hours"
                : "Nothing in this filter"
            }
            body={
              filter === "all"
                ? "Attendance changes, deadlines, results and class activity appear here, then clear after 24 hours."
                : "Try another filter or wait for the next sync."
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line/60">
            {items.map((item) => {
              const Icon = iconFor(item.kind, item.tone);
              return (
                <SwipeToDelete
                  key={item.id}
                  onDelete={() => void remove(item)}
                >
                  <div className="flex items-stretch transition hover:bg-elevated/50">
                    <Link
                      to={item.href}
                      className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3"
                    >
                      <span
                        className={cx(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl bg-elevated",
                          TONE_TEXT[item.tone],
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium text-ink">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                          {item.subtitle}
                        </span>
                      </span>
                      <span className="shrink-0 text-[10px] text-dim">
                        {item.when ? relativeTime(item.when) : ""}
                      </span>
                    </Link>
                    <button
                      type="button"
                      aria-label={`Delete notification: ${item.title}`}
                      title="Delete notification"
                      onClick={() => void remove(item)}
                      disabled={deleting.has(item.id)}
                      className="tap-target my-2 mr-2 flex shrink-0 items-center justify-center rounded-lg px-2 text-dim transition hover:bg-danger/10 hover:text-danger focus-visible:text-danger disabled:opacity-40"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </SwipeToDelete>
              );
            })}
          </div>
        </Card>
      )}

      <p className="text-[10px] leading-relaxed text-dim">
        This inbox clears after 24 hours. Swipe a notification left to delete
        it, or use its trash button. High-value alerts in “Since your last
        visit” last 7 days; assignment alerts stay until 7 days after their
        deadline. Quiet hours, per-type toggles, the daily cap and exam-week
        mode live in Settings → Push notifications.
      </p>
    </div>
  );
}
