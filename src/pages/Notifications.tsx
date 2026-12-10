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

