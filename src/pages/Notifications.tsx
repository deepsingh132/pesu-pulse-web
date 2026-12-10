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

