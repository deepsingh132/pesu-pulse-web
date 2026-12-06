import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  ClipboardCheck,
  Clock3,
  GraduationCap,
  Layers,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
  Toggle,
  cx,
} from "../components/ui";
import { ApiError, api } from "../lib/api";
import type {
  StudyBuddyMcq,
  StudyBuddyOverview,
  StudyBuddyPaper,
  StudyBuddySubject,
  StudyBuddyTheory,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const ATTEMPT_KEY = "pesu-pulse-study-buddy-attempts";

type Mode = "mock" | "practice";

interface Attempt {
  at: string;
  subject: string;
  isa: number;
  score: number;
  total: number;
  mcq: number;
  theory: number;
  mode: Mode;
}

function loadAttempts(): Attempt[] {
  try {
    const value = JSON.parse(localStorage.getItem(ATTEMPT_KEY) || "[]");
    return Array.isArray(value) ? value.slice(0, 6) : [];
  } catch {
    return [];
  }
}

function formatTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const minutes = Math.floor(clamped / 60);
  return `${minutes}:${String(clamped % 60).padStart(2, "0")}`;
}

function suggestedTheoryScore(question: StudyBuddyTheory, answer: string): number {
  const text = answer.trim().toLowerCase();
  if (!text) return 0;
  const keywords = question.keywords.filter(Boolean);
  if (!keywords.length) return text.length >= 40 ? 2 : 0;
  const matched = keywords.filter((word) => text.includes(word)).length;
  const coverage = matched / Math.min(keywords.length, 6);
  let score = Math.round(coverage * question.marks);
  if (text.length >= 120 && score < question.marks) score += 1;
  return Math.max(0, Math.min(question.marks, score));
}

function ScoreBox({
  label,
  value,
  total,
  tone,
}: {
  label: string;
  value: number;
  total: number;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-elevated/40 px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-wider text-dim">{label}</p>
      <p className={`mt-0.5 font-mono text-xl font-semibold ${tone}`}>
        {value}
        <span className="text-xs font-normal text-dim"> / {total}</span>
      </p>
    </div>
  );
}

