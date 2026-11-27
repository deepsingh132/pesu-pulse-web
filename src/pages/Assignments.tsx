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

function SubmissionDetail({
  submission,
  loading,
  error,
  onRefresh,
}: {
  submission: AssignmentSubmission | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}) {
  return (
    <div className="border-t border-line/60 bg-elevated/30 px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-ink">
            {submission?.raw_status || "Not checked yet"}
          </p>
          <p className="mt-0.5 text-[11px] text-dim">
            {submission
              ? `${submission.stale ? "Saved result" : "Checked"} ${checkedLabel(
                  submission.fetched_at,
                )}`
              : "Checking the portal gets the exact status and file list."}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] text-muted transition hover:text-ink disabled:opacity-50"
        >
          <RefreshCw className={`size-3 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
      {submission?.error ? (
        <p className="mt-2 text-xs text-amber">{submission.error}</p>
      ) : null}

      {submission?.status === "not_submitted" ? (
        <p className="mt-3 text-xs text-muted">
          The portal says this assignment has not been submitted. Nothing was
          uploaded.
        </p>
      ) : null}

      {submission &&
      submission.status !== "not_submitted" &&
      submission.files.length > 0 ? (
        <div className="mt-3">
          <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
            Submitted files
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {submission.files.map((file) => (
              <li key={`${file.file_id}-${file.name}`}>
                {file.url ? (
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-full items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-sky transition hover:border-sky/40 hover:underline"
                  >
                    <FileText className="size-3.5 shrink-0" />
                    <span className="truncate">{file.name}</span>
                    <ExternalLink className="size-3 shrink-0" />
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-2 text-xs text-muted">
                    <FileText className="size-3.5" />
                    {file.name}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] leading-relaxed text-dim">
            PESU serves these files inside your portal session, so the link may
            ask you to sign in again.
          </p>
        </div>
      ) : submission?.status === "submitted" ? (
        <p className="mt-3 text-xs text-muted">
          Marked submitted, but the portal did not list a file.
        </p>
      ) : null}
    </div>
  );
}

export function AssignmentsPage() {
  const { data, loading, error, refetch } = useApi<{
    assignments: AssignmentItem[];
  }>("/assignments");
  const [overrides, setOverrides] = useState<
    Record<number, AssignmentSubmission>
  >({});
  const [expanded, setExpanded] = useState<number | null>(null);
  const [checking, setChecking] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [params] = useSearchParams();
  const dueToday = params.get("due") === "today";
  const focusId = Number(params.get("assignment") ?? "");
  const focusedRef = useRef<number | null>(null);
  const allItems = data?.assignments ?? [];
  const items = dueToday
    ? allItems.filter((item) => {
        if (!item.due) return false;
        const due = new Date(item.due);
        const now = new Date();
        return (
          due.getFullYear() === now.getFullYear() &&
          due.getMonth() === now.getMonth() &&
          due.getDate() === now.getDate()
        );
      })
    : allItems;

  const effective = (item: AssignmentItem) =>
    overrides[item.id] ?? item.submission;

  async function check(item: AssignmentItem, refresh = false) {
    if (checking !== null) return;
    setChecking(item.id);
    setErrors((prev) => {
      if (!(item.id in prev)) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    try {
      const submission = await api.get<AssignmentSubmission>(
        `/assignments/${item.id}/submission${refresh ? "?refresh=true" : ""}`,
      );
      setOverrides((prev) => ({ ...prev, [item.id]: submission }));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [item.id]:
          err instanceof ApiError
            ? err.message
            : "Could not check the submission status.",
      }));
    } finally {
      setChecking(null);
    }
  }

  function toggle(item: AssignmentItem) {
    if (expanded === item.id) {
      setExpanded(null);
      return;
    }
    setExpanded(item.id);
    const current = effective(item);
    if (!current || !isFresh(current)) {
      void check(item);
    }
  }

  // Deep link: /assignments?assignment=<id> opens and centres that row.
  useEffect(() => {
    if (!data || !Number.isFinite(focusId) || focusId <= 0) return;
    if (focusedRef.current === focusId) return;
    const item = items.find((entry) => entry.id === focusId);
    if (!item) return;
    focusedRef.current = focusId;
    setExpanded(item.id);
    const current = effective(item);
    if (!current || !isFresh(current)) void check(item);
    window.setTimeout(() => {
      document
        .getElementById(`assignment-${item.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);
  }, [data, focusId, items]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Assignments</h1>
          <p className="mt-1 text-sm text-muted">
            Deadlines from the portal, plus submission status and uploaded files
            checked on demand.
          </p>
        </div>
        <a href={ICS_EXPORT_HREF} download>
          <Button variant="secondary" size="sm">
            <CalendarPlus className="size-3.5" />
            Add to calendar
          </Button>
        </a>
        <Link
          to="/materials"
          className="inline-flex items-center gap-1 text-xs text-lime hover:underline"
        >
          Course materials
        </Link>
        <a
          href="https://www.pesuacademy.com/Academy/s/studentProfilePESU"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-sky hover:underline"
        >
          Open in portal
          <ExternalLink className="size-3" />
        </a>
      </header>

      <Card>
        <CardHeader
          title={dueToday ? "Due today" : "This semester"}
          subtitle={`${items.length} assignment${
            items.length === 1 ? "" : "s"
          } ${dueToday ? "due today" : "recorded by PESU"} · tap a row to check submission`}
          icon={<ClipboardList className="size-4" />}
          action={
            dueToday ? (
              <Link
                to="/assignments"
                className="text-[11px] text-lime hover:underline"
              >
                Clear filter
              </Link>
            ) : undefined
          }
        />
        {loading && !data ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load assignments"
            body={error}
            onRetry={() => void refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title={dueToday ? "Nothing due today" : "No assignments yet"}
            body={
              dueToday
                ? "No assignment deadline falls on today. Clear the filter to see the full semester."
                : "They appear here after the next portal sync."
            }
          />
        ) : (
          <div className="divide-y divide-line/60">
            {items.map((item) => {
              const submission = effective(item);
              const isOpen = expanded === item.id;
              return (
                <div key={item.id} id={`assignment-${item.id}`}>
                  <button
                    type="button"
                    onClick={() => toggle(item)}
                    aria-expanded={isOpen}
                    className="flex w-full flex-wrap items-start gap-3 px-5 py-3 text-left transition hover:bg-elevated/40"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                        <span className="truncate">{item.title}</span>
                        <Badge
                          tone={
                            item.status.toLowerCase() === "closed"
                              ? "muted"
                              : "lime"
                          }
                        >
                          {item.status || "—"}
                        </Badge>
                        <SubmissionTag
                          submission={submission}
                          checking={checking === item.id}
                        />
                      </span>
                      <span className="mt-0.5 block text-[11px] text-dim">
                        {item.subject} · {item.type}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-right">
                        <span
                          className={`block text-xs ${
                            isOverdue(item) ? "text-amber" : "text-muted"
                          }`}
                        >
                          {dueLabel(item.due)}
                        </span>
                        <span className="block text-[10px] text-dim">
                          {item.evaluation_status || "Not evaluated"}
                          {item.marks
                            ? ` · ${item.marks}/${item.max_marks ?? "?"}`
                            : ""}
                        </span>
                      </span>
                      <ChevronDown
                        className={`size-4 shrink-0 text-dim transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </span>
                  </button>
                  {isOpen ? (
                    <SubmissionDetail
                      submission={submission}
                      loading={checking === item.id}
                      error={errors[item.id] ?? null}
                      onRefresh={() => void check(item, true)}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <p className="text-[11px] leading-relaxed text-dim">
        Submission status is not in the assignment list, so PESU Pulse checks a
        row only when you open it. Results are cached for 30 minutes, and a sync
        warms a few in the background.
      </p>
    </div>
  );
}
