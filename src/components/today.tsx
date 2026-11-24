import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Layers,
  MapPin,
  MessageCircle,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { api } from "../lib/api";
import { useToast } from "../context/Toast";
import { Badge, Card, cx } from "./ui";
import {
  NextExamContent,
  PeekSwitch,
  useNextExamPeek,
} from "./NextExamPeek";
import { SwipeToDelete } from "./SwipeToDelete";
import {
  RISK_TEXT,
  clockTime,
  longDate,
  pct,
  relativeTime,
  shortDate,
} from "../lib/format";
import type {
  AttendanceMarked,
  Exam,
  TodayBrief,
  TodayItem,
  TodayTone,
  UpdateItem,
  UpdatesPayload,
} from "../lib/types";

const TONE_TEXT: Record<TodayTone, string> = {
  lime: "text-lime",
  amber: "text-amber",
  danger: "text-danger",
  sky: "text-sky",
  muted: "text-muted",
};

function iconFor(kind: string, tone?: string) {
  if (kind === "class") return Clock3;
  if (kind === "assignment") return ClipboardList;
  if (kind === "exam") return CalendarCheck2;
  if (kind === "flashcards") return Layers;
  if (kind === "drafts") return BookOpen;
  if (kind === "notice") return Bell;
  if (kind === "chat") return MessageCircle;
  if (kind === "attendance") return tone === "danger" ? XCircle : CheckCircle2;
  if (kind === "threshold") return AlertTriangle;
  if (kind === "marks") return ClipboardList;
  if (kind === "timetable") return CalendarDays;
  if (kind === "result") return CalendarCheck2;
  if (kind === "seating") return MapPin;
  if (kind === "auth") return Bell;
  return CalendarDays;
}

function whenLabel(item: TodayItem): string {
  if (!item.when) return "";
  const date = new Date(item.when);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return clockTime(item.when);
  return `${shortDate(item.when)} · ${clockTime(item.when)}`;
}

function classLead(brief: TodayBrief): {
  eyebrow: string;
  title: string;
  detail: string;
  tone: TodayTone;
  href: string;
} {
  if (brief.current_class) {
    const entry = brief.current_class;
    return {
      eyebrow: "In class now",
      title: entry.subject_name,
      detail: [entry.room || "Room TBA", `${entry.start_time}–${entry.end_time}`]
        .filter(Boolean)
        .join(" · "),
      tone: "lime",
      href: "/timetable",
    };
  }
  if (brief.next_class) {
    const entry = brief.next_class;
    const minutes = entry.minutes_until;
    const when =
      minutes == null
        ? entry.start_time
        : minutes <= 0
          ? "starting now"
          : `in ${minutes} min`;
    return {
      eyebrow: `Next · ${when}`,
      title: entry.subject_name,
      detail: [entry.room || "Room TBA", `${entry.start_time}–${entry.end_time}`]
        .filter(Boolean)
        .join(" · "),
      tone: "sky",
      href: "/timetable",
    };
  }
  if (brief.is_holiday) {
    return {
      eyebrow: "Today",
      title: brief.holiday?.name ?? "No classes",
      detail: brief.holiday?.type === "weekend" ? "Enjoy the weekend." : "Institute holiday.",
      tone: "amber",
      href: "/timetable",
    };
  }
  return {
    eyebrow: "Today",
    title: "No more classes",
    detail: "Your timetable is clear for the rest of the day.",
    tone: "muted",
    href: "/timetable",
  };
}

function Stat({
  icon,
  value,
  label,
  href,
  tone,
}: {
  icon: ReactNode;
  value: number;
  label: string;
  href: string;
  tone: TodayTone;
}) {
  return (
    <Link
      to={href}
      className="flex items-center gap-2.5 rounded-xl border border-line/60 bg-elevated/30 px-3 py-2 transition hover:bg-elevated"
    >
      <span className={cx("flex size-7 items-center justify-center rounded-lg bg-surface", TONE_TEXT[tone])}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight text-ink">{value}</span>
        <span className="block truncate text-[10px] text-dim">{label}</span>
      </span>
    </Link>
  );
}

