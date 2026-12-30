import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CalendarCheck2,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock3,
  Flame,
  Globe,
  GraduationCap,
  Layers,
  MapPin,
  MessageCircle,
  MonitorSmartphone,
  RefreshCw,
  Settings2,
  Smartphone,
  Sparkles,
  Swords,
  Target,
  Trash2,
  Trophy,
  XCircle,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { NotificationSetup } from "../components/NotificationSetup";
import { SwipeToDelete } from "../components/SwipeToDelete";
import {
  Badge,
  Button,
  Card,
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

const TONE_CHIP: Record<UpdateItem["tone"], string> = {
  lime: "border-success-border bg-success-bg text-success",
  amber: "border-warning-border bg-warning-bg text-warning",
  danger: "border-danger-border bg-danger-bg text-danger",
  sky: "border-info-border bg-info-bg text-info",
  muted: "border-line bg-elevated text-muted",
};

function iconFor(kind: string, tone?: string) {
  if (kind === "story") return Sparkles;
  if (kind === "chat") return MessageCircle;
  if (kind === "notice") return Bell;
  if (kind === "attendance") return tone === "danger" ? XCircle : CheckCircle2;
  if (kind === "threshold") return AlertTriangle;
  if (kind === "marks" || kind === "assignment" || kind === "assignment_due")
    return ClipboardList;
  if (kind === "timetable" || kind === "class_reminder") return Clock3;
  if (kind === "study_streak") return Flame;
  if (kind === "study_goal") return Target;
  if (kind === "study_gap") return Clock3;
  if (kind === "study_exam") return GraduationCap;
  if (kind === "study_social") return Trophy;
  if (kind === "weekly_recap") return Sparkles;
  if (kind === "flashcards" || kind === "study_hard" || kind === "study_preview")
    return Layers;
  if (kind === "seating") return MapPin;
  if (kind === "material") return Layers;
  if (kind === "duel") return Swords;
  return CalendarCheck2;
}

const FILTERS = [
  { key: "all", label: "Everything" },
  { key: "attendance", label: "Attendance" },
  { key: "assignments", label: "Deadlines" },
  { key: "chat", label: "Chat" },
  { key: "stories", label: "Stories" },
  { key: "other", label: "Other" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

function filterOf(item: UpdateItem): Exclude<FilterKey, "all"> {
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
  if (item.kind === "story") return "stories";
  return "other";
}

function itemUnread(item: UpdateItem, seenAtMs: number | null): boolean {
  if (seenAtMs === null || Number.isNaN(seenAtMs)) return true;
  if (!item.when) return false;
  const whenMs = Date.parse(item.when);
  return Number.isFinite(whenMs) && whenMs > seenAtMs;
}

function DeviceRow({
  icon,
  label,
  count,
  ready,
  readyLabel,
  idleLabel,
}: {
  icon: ReactNode;
  label: string;
  count: number;
  ready: boolean;
  readyLabel: string;
  idleLabel: string;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-muted">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium leading-tight text-ink">{label}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs leading-tight text-muted">
          <span
            aria-hidden="true"
            className={cx(
              "size-1.5 shrink-0 rounded-full",
              ready ? "bg-lime" : "bg-dim/50",
            )}
          />
          {ready ? readyLabel : idleLabel}
        </p>
      </div>
      <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-dim">
        {count > 0
          ? `${count} device${count === 1 ? "" : "s"}`
          : "None yet"}
      </span>
    </li>
  );
}

function DeliveryPanel() {
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<PushStatus>(
    "/notifications/status",
    { pollMs: 60_000 },
  );
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const webDevices = data?.web_devices ?? 0;
  const androidDevices = data?.android_devices ?? 0;
  const totalDevices = webDevices + androidDevices;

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

  const summary =
    loading && !data
      ? "Checking delivery status…"
      : error && !data
        ? "Delivery status unavailable"
        : totalDevices === 0
          ? "No devices registered yet"
          : `${totalDevices} device${totalDevices === 1 ? "" : "s"} registered`;

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="delivery-details"
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-elevated/40 xl:hidden"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-muted">
          <MonitorSmartphone className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold leading-tight text-ink">
            Delivery
          </span>
          <span className="mt-1 block truncate text-xs text-muted">
            {summary}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cx(
            "size-4 shrink-0 text-dim transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      <div
        id="delivery-details"
        className={cx("xl:block", open ? "block" : "hidden")}
      >
        <div className="hidden items-center gap-2.5 px-4 pb-3 pt-4 xl:flex">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-muted">
            <MonitorSmartphone className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold leading-tight text-ink">
              Delivery
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Where your alerts can reach you
            </p>
          </div>
        </div>

        <div className="border-t border-line/60 xl:border-t-0">
          {loading && !data ? (
            <div className="space-y-3 px-4 py-3.5">
              {[0, 1].map((row) => (
                <div key={row} className="flex items-center gap-3">
                  <Skeleton className="size-8 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-2.5 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : error && !data ? (
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <p className="text-xs text-muted">
                Couldn’t load delivery status.
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void refetch()}
              >
                Retry
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-line/60">
              <DeviceRow
                icon={<Globe className="size-4" aria-hidden="true" />}
                label="Browser & PWA"
                count={webDevices}
                ready={Boolean(data?.web_push)}
                readyLabel="Web Push active"
                idleLabel="Web Push not set up"
              />
              <DeviceRow
                icon={<Smartphone className="size-4" aria-hidden="true" />}
                label="Android app"
                count={androidDevices}
                ready={Boolean(data?.fcm)}
                readyLabel="Android push active"
                idleLabel="Android push not set up"
              />
            </ul>
          )}
        </div>

        <NotificationSetup embedded />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/60 px-4 py-3">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void test()}
            loading={busy}
            disabled={!data || totalDevices === 0}
            data-tooltip={
              data && totalDevices === 0
                ? "Register a device first"
                : "Send a test notification"
            }
          >
            {busy ? null : (
              <BellRing className="size-3.5" aria-hidden="true" />
            )}
            Test notification
          </Button>
          <Link
            to="/settings"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted transition hover:bg-elevated/60 hover:text-ink"
          >
            <Settings2 className="size-3.5" aria-hidden="true" />
            Preferences
            <ChevronRight className="size-3.5 text-dim" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </Card>
  );
}

function FilterHeader({
  filter,
  counts,
  onFilter,
}: {
  filter: FilterKey;
  counts: Record<FilterKey, number> | null;
  onFilter: (key: FilterKey) => void;
}) {
  return (
    <div className="border-b border-line/60">
      <div
        role="group"
        aria-label="Filter notifications"
        className="notif-filters flex gap-2 overflow-x-auto px-4 py-3 sm:flex-wrap sm:px-5"
      >
        {FILTERS.map((entry) => {
          const active = filter === entry.key;
          const count = counts ? counts[entry.key] : null;
          return (
            <button
              key={entry.key}
              type="button"
              aria-pressed={active}
              onClick={() => onFilter(entry.key)}
              className={cx(
                "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition",
                active
                  ? "border-lime/[0.45] bg-lime/[0.12] text-ink shadow-[inset_0_0_0_1px_var(--color-nav-active-ring)]"
                  : "border-line bg-surface text-muted hover:bg-elevated/60 hover:text-ink",
              )}
            >
              {entry.label}
              {count !== null ? (
                <span
                  className={cx(
                    "tabular-nums text-[11px] font-semibold",
                    active ? "text-ink" : "text-dim",
                  )}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FilterHeaderSkeleton() {
  return (
    <div aria-hidden="true" className="border-b border-line/60 px-4 py-3 sm:px-5">
      <div className="flex gap-2 overflow-hidden">
        <Skeleton className="h-10 w-28 shrink-0 rounded-full" />
        <Skeleton className="h-10 w-28 shrink-0 rounded-full" />
        <Skeleton className="h-10 w-24 shrink-0 rounded-full" />
        <Skeleton className="h-10 w-20 shrink-0 rounded-full" />
      </div>
    </div>
  );
}

function InboxSkeleton() {
  return (
    <Card className="overflow-hidden">
      <span className="sr-only" role="status">
        Loading notifications…
      </span>
      <FilterHeaderSkeleton />
      <div aria-hidden="true" className="divide-y divide-line/60">
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div
            key={row}
            className="flex items-start gap-3 px-4 py-3.5 sm:gap-3.5 sm:px-5"
          >
            <Skeleton className="size-9 shrink-0 rounded-xl sm:size-10" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-2.5 w-12" />
              </div>
              <Skeleton className="h-3 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function NotificationRow({
  item,
  unread,
  deleting,
  onDelete,
}: {
  item: UpdateItem;
  unread: boolean;
  deleting: boolean;
  onDelete: () => void;
}) {
  const Icon = iconFor(item.kind, item.tone);
  return (
    <SwipeToDelete onDelete={onDelete}>
      <div
        className={cx(
          "notif-row group relative flex items-stretch transition-colors",
          unread ? "bg-lime/[0.04]" : "bg-surface",
          "hover:bg-elevated/50",
        )}
      >
        {unread ? (
          <span
            aria-hidden="true"
            className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-lime"
          />
        ) : null}
        <Link
          to={item.href}
          className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3.5 sm:gap-3.5 sm:px-5"
        >
          <span
            className={cx(
              "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border sm:size-10",
              TONE_CHIP[item.tone],
            )}
          >
            <Icon
              className="size-[17px] sm:size-[18px]"
              aria-hidden="true"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-start justify-between gap-3">
              <span
                className={cx(
                  "min-w-0 text-[14px] leading-snug text-ink",
                  unread ? "font-semibold" : "font-medium",
                )}
              >
                {unread ? <span className="sr-only">Unread: </span> : null}
                {item.title}
              </span>
              <span
                className={cx(
                  "shrink-0 whitespace-nowrap pt-px text-xs tabular-nums",
                  unread ? "font-medium text-muted" : "text-dim",
                )}
              >
                {item.when ? relativeTime(item.when) : ""}
              </span>
            </span>
            <span className="mt-1 block text-[13px] leading-relaxed text-muted [overflow-wrap:anywhere]">
              {item.subtitle}
            </span>
          </span>
        </Link>
        <button
          type="button"
          aria-label={`Delete notification: ${item.title}`}
          data-tooltip="Delete notification"
          onClick={onDelete}
          disabled={deleting}
          className="notif-delete tap-target my-2 mr-1.5 flex shrink-0 items-center justify-center self-center rounded-lg px-2 text-dim transition hover:bg-danger-bg hover:text-danger focus-visible:text-danger disabled:opacity-40 sm:mr-2"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
    </SwipeToDelete>
  );
}

export function NotificationsPage() {
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<UpdatesPayload>(
    "/updates/center?limit=100",
    { pollMs: 60_000 },
  );
  const [filter, setFilter] = useState<FilterKey>("all");
  const [marking, setMarking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<Set<string>>(new Set());

  const activeItems = useMemo(
    () => (data?.items ?? []).filter((item) => !removed.has(item.id)),
    [data?.items, removed],
  );

  const counts = useMemo(() => {
    const next: Record<FilterKey, number> = {
      all: activeItems.length,
      attendance: 0,
      assignments: 0,
      chat: 0,
      stories: 0,
      other: 0,
    };
    for (const item of activeItems) next[filterOf(item)] += 1;
    return next;
  }, [activeItems]);

  const visibleItems = useMemo(
    () =>
      activeItems.filter(
        (item) => filter === "all" || filterOf(item) === filter,
      ),
    [activeItems, filter],
  );

  const seenAtMs = data?.seen_at ? Date.parse(data.seen_at) : null;
  const unreadAll = activeItems.filter((item) =>
    itemUnread(item, seenAtMs),
  ).length;
  const unreadVisible = visibleItems.filter((item) =>
    itemUnread(item, seenAtMs),
  );
  const readVisible = visibleItems.filter(
    (item) => !itemUnread(item, seenAtMs),
  );
  const filterLabel =
    FILTERS.find((entry) => entry.key === filter)?.label ?? "this filter";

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
      toast.push("Notifications marked as read", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not mark notifications read",
        "error",
      );
    } finally {
      setMarking(false);
    }
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[30px]">
              Notifications
            </h1>
            {unreadAll > 0 ? (
              <Badge tone="lime">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-success"
                />
                {unreadAll} new
              </Badge>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {unreadAll > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void markAllRead()}
                loading={marking}
                aria-label="Mark all notifications as read"
                data-tooltip="Mark all as read"
              >
                {marking ? null : (
                  <CheckCheck className="size-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Mark all read</span>
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void refresh()}
              aria-label="Refresh notifications"
              data-tooltip="Refresh"
              className="px-2.5"
            >
              <RefreshCw
                className={cx(
                  "size-3.5",
                  refreshing && "animate-spin motion-reduce:animate-none",
                )}
                aria-hidden="true"
              />
            </Button>
          </div>
        </div>
        <p className="max-w-2xl text-[13px] leading-relaxed text-muted sm:text-sm">
          Everything from the last 24 hours. Older notifications clear
          automatically.
        </p>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_316px] xl:items-start xl:gap-6">
        <div className="min-w-0 xl:col-start-1 xl:row-start-1">
          <p role="status" aria-live="polite" className="sr-only">
            {loading && !data
              ? "Loading notifications"
              : `${visibleItems.length} notification${
                  visibleItems.length === 1 ? "" : "s"
                } shown`}
          </p>

          {loading && !data ? (
            <InboxSkeleton />
          ) : error ? (
            <Card>
              <ErrorState
                title="Could not load notifications"
                body={error}
                onRetry={() => void refetch()}
              />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <FilterHeader
                filter={filter}
                counts={data ? counts : null}
                onFilter={setFilter}
              />
              {visibleItems.length === 0 ? (
                <EmptyState
                  icon={
                    filter === "all" ? (
                      <BellOff className="size-4" />
                    ) : (
                      <Bell className="size-4" />
                    )
                  }
                  title={
                    filter === "all"
                      ? "Nothing new in the last 24 hours"
                      : `Nothing in ${filterLabel}`
                  }
                  body={
                    filter === "all"
                      ? "Attendance changes, deadlines, results and class activity will show up here as they happen."
                      : "Try another filter, or wait for the next class sync."
                  }
                  action={
                    filter === "all" ? undefined : (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setFilter("all")}
                      >
                        Show everything
                      </Button>
                    )
                  }
                />
              ) : (
                <div className="divide-y divide-line/60">
                  {unreadVisible.map((item) => (
                    <NotificationRow
                      key={item.id}
                      item={item}
                      unread
                      deleting={deleting.has(item.id)}
                      onDelete={() => void remove(item)}
                    />
                  ))}
                  {unreadVisible.length > 0 && readVisible.length > 0 ? (
                    <div className="flex items-center gap-3 px-4 py-2 sm:px-5">
                      <span
                        aria-hidden="true"
                        className="h-px flex-1 bg-line/70"
                      />
                      <span className="text-[11px] font-medium text-dim">
                        Seen earlier
                      </span>
                      <span
                        aria-hidden="true"
                        className="h-px flex-1 bg-line/70"
                      />
                    </div>
                  ) : null}
                  {readVisible.map((item) => (
                    <NotificationRow
                      key={item.id}
                      item={item}
                      unread={false}
                      deleting={deleting.has(item.id)}
                      onDelete={() => void remove(item)}
                    />
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>

        <aside className="order-first min-w-0 xl:sticky xl:top-6 xl:order-none xl:col-start-2 xl:row-start-1">
          <DeliveryPanel />
        </aside>
      </div>
    </div>
  );
}
