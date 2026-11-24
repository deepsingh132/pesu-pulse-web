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

