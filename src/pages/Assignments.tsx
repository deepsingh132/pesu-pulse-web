import {
  CalendarPlus,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
} from "../components/ui";
import { api, ApiError } from "../lib/api";
import { ICS_EXPORT_HREF } from "../lib/calendar";
import type { AssignmentItem, AssignmentSubmission } from "../lib/types";
import { useApi } from "../lib/useApi";

const FRESH_MS = 30 * 60 * 1000;

const TAG_STYLES: Record<
  AssignmentSubmission["status"],
  { label: string; className: string; dot: string }
> = {
  submitted: {
    label: "Submitted",
    className:
      "border-lime/40 bg-lime/12 text-lime shadow-[0_0_18px_-4px_var(--color-accent-glow)]",
    dot: "bg-lime shadow-[0_0_8px_var(--color-accent-glow)]",
  },
  not_submitted: {
    label: "Not submitted",
    className:
      "border-danger/40 bg-danger/12 text-danger shadow-[0_0_18px_-4px_rgba(255,125,114,0.6)]",
    dot: "bg-danger shadow-[0_0_8px_rgba(255,125,114,0.9)]",
  },
  resubmission: {
    label: "Re-submission",
    className: "border-amber/40 bg-amber/12 text-amber",
    dot: "bg-amber",
  },
  unknown: {
    label: "Unknown",
    className: "border-line bg-elevated text-muted",
    dot: "bg-dim",
  },
};

function dueLabel(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function isOverdue(item: AssignmentItem): boolean {
  return Boolean(item.due) && new Date(item.due as string).getTime() < Date.now();
}

function isFresh(submission: AssignmentSubmission | null): boolean {
  if (!submission?.fetched_at) return false;
  return Date.now() - new Date(submission.fetched_at).getTime() < FRESH_MS;
}

function checkedLabel(value: string | null): string {
  if (!value) return "never";
  const seconds = Math.max(
    0,
    Math.round((Date.now() - new Date(value).getTime()) / 1000),
  );
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function SubmissionTag({
  submission,
  checking,
}: {
  submission: AssignmentSubmission | null;
  checking: boolean;
}) {
  if (checking) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated px-2 py-0.5 text-[11px] font-medium text-muted">
        <Loader2 className="size-3 animate-spin" />
        Checking
      </span>
    );
  }
  if (!submission) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated px-2 py-0.5 text-[11px] font-medium text-muted">
        <Search className="size-3" />
        Check status
      </span>
    );
  }
  const tone = TAG_STYLES[submission.status] ?? TAG_STYLES.unknown;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${tone.className}`}
    >
      <span className={`size-1.5 rounded-full ${tone.dot}`} />
      {tone.label}
    </span>
  );
}

