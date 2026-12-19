import {
  BookOpen,
  CalendarPlus,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  EmptyState,
  ErrorState,
  Skeleton,
  cx,
} from "../components/ui";
import { api, ApiError } from "../lib/api";
import { ICS_EXPORT_HREF } from "../lib/calendar";
import type { AssignmentItem, AssignmentSubmission } from "../lib/types";
import { useApi } from "../lib/useApi";

const FRESH_MS = 30 * 60 * 1000;

const STATUS_META: Record<
  AssignmentSubmission["status"],
  { label: string; dot: string; text: string; pill: string }
> = {
  submitted: {
    label: "Submitted",
    dot: "bg-lime",
    text: "text-lime",
    pill: "border-lime/30 bg-lime/10 text-lime",
  },
  not_submitted: {
    label: "Not submitted",
    dot: "bg-danger",
    text: "text-danger",
    pill: "border-danger/30 bg-danger/10 text-danger",
  },
  resubmission: {
    label: "Re-submission",
    dot: "bg-amber",
    text: "text-amber",
    pill: "border-amber/30 bg-amber/10 text-amber",
  },
  unknown: {
    label: "Unknown",
    dot: "bg-dim",
    text: "text-muted",
    pill: "border-line bg-elevated text-muted",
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

function isClosed(item: AssignmentItem): boolean {
  return item.status.toLowerCase() === "closed";
}

function evalLabel(item: AssignmentItem): string {
  const base = item.evaluation_status || "Not evaluated";
  return item.marks
    ? `${base} · ${item.marks}/${item.max_marks ?? "?"}`
    : base;
}

function SubmissionTag({
  submission,
  checking,
  variant,
}: {
  submission: AssignmentSubmission | null;
  checking: boolean;
  variant: "pill" | "inline";
}) {
  if (checking) {
    if (variant === "inline") {
      return (
        <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-muted lg:text-[11px]">
          <span className="size-1.5 animate-pulse rounded-full bg-dim" />
          Checking
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated px-2 py-0.5 text-[10px] font-medium leading-4 text-muted">
        <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        Checking
      </span>
    );
  }
  if (!submission) {
    if (variant === "inline") {
      return (
        <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-muted lg:text-[11px]">
          <span className="size-1.5 rounded-full bg-dim" />
          Check status
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated px-2 py-0.5 text-[10px] font-medium leading-4 text-muted">
        Check status
      </span>
    );
  }
  const tone = STATUS_META[submission.status] ?? STATUS_META.unknown;
  if (variant === "inline") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-medium lg:text-[11px]">
        <span className={`size-1.5 shrink-0 rounded-full ${tone.dot}`} />
        <span className={tone.text}>{tone.label}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium leading-4 ${tone.pill}`}
    >
      <span className={`size-1.5 shrink-0 rounded-full ${tone.dot}`} />
      {tone.label}
    </span>
  );
}

function SubmissionDetail({
  submission,
  loading,
  error,
  onRefresh,
  inset = false,
}: {
  submission: AssignmentSubmission | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  inset?: boolean;
}) {
  const tone =
    submission && submission.status in STATUS_META
      ? STATUS_META[submission.status]
      : STATUS_META.unknown;
  const pending = loading && !submission;
  const label = pending
    ? "Checking"
    : submission
      ? tone.label
      : "Not checked yet";
  let meta = "Checking the portal gets the exact status and file list.";
  if (submission) {
    const when = `${submission.stale ? "Saved result" : "Checked"} ${checkedLabel(
      submission.fetched_at,
    )}`;
    if (submission.status === "not_submitted") {
      meta = `${when} · nothing uploaded`;
    } else if (submission.status === "submitted" && submission.files.length === 0) {
      meta = `${when} · no file listed by the portal`;
    } else if (submission.files.length) {
      meta = `${when} · ${submission.files.length} file${
        submission.files.length === 1 ? "" : "s"
      }`;
    } else {
      meta = when;
    }
  }

  return (
    <div
      className={cx(
        "bg-elevated/30",
        inset
          ? "rounded-[10px] border border-line/60 px-2.5 py-2"
          : "border-t border-line/60 px-3.5 py-3.5 lg:px-4",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <span
            aria-hidden="true"
            className={cx(
              "mt-1.5 size-1.5 shrink-0 rounded-full",
              pending ? "animate-pulse bg-dim" : tone.dot,
            )}
          />
          <div className="min-w-0">
            <p className="text-[12px] font-semibold leading-4 text-ink">
              Submission · {label}
            </p>
            <p className="mt-0.5 text-[10px] leading-[14px] text-dim">{meta}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2 text-[11px] font-medium text-ink transition hover:bg-elevated disabled:opacity-50"
        >
          <RefreshCw
            className={`size-3 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-[11px] text-danger">
          {error}
        </p>
      ) : null}
      {submission?.error ? (
        <p className="mt-2 text-[11px] text-amber">{submission.error}</p>
      ) : null}

      {submission?.status === "not_submitted" ? (
        <p className="mt-2 text-[11px] leading-4 text-muted">
          The portal says this assignment has not been submitted. Nothing was
          uploaded.
        </p>
      ) : null}

      {submission &&
      submission.status !== "not_submitted" &&
      submission.files.length > 0 ? (
        <div className="mt-2.5">
          <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-dim">
            Submitted files
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {submission.files.map((file) => (
              <li key={`${file.file_id}-${file.name}`}>
                {file.url ? (
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1.5 text-[11px] text-sky transition hover:border-sky/40 hover:underline"
                  >
                    <FileText className="size-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{file.name}</span>
                    <ExternalLink
                      className="size-2.5 shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                    <FileText className="size-3" aria-hidden="true" />
                    {file.name}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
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
  const [showAllClosed, setShowAllClosed] = useState(false);
  const [params] = useSearchParams();
  const dueToday = params.get("due") === "today";
  const focusId = Number(params.get("assignment") ?? "");
  const focusedRef = useRef<number | null>(null);
  const autoOpenedRef = useRef(false);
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

  const activeItems = items.filter((item) => !isClosed(item));
  const closedItems = items.filter(isClosed);
  const submittedCount = items.filter((item) => {
    const status = (overrides[item.id] ?? item.submission)?.status;
    return status === "submitted" || status === "resubmission";
  }).length;
  const notSubmittedCount = items.filter(
    (item) =>
      (overrides[item.id] ?? item.submission)?.status === "not_submitted",
  ).length;
  const evaluatedCount = items.filter((item) => {
    const status = (item.evaluation_status || "").trim();
    return (
      Boolean(item.marks) ||
      Boolean(item.max_marks) ||
      (Boolean(status) && !/^(not evaluated|pending)$/i.test(status))
    );
  }).length;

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

  // Open the first active row once loaded so the page shows a concrete
  // submission status, unless a deep link is selecting a specific row.
  useEffect(() => {
    if (!data || autoOpenedRef.current || focusId > 0) return;
    autoOpenedRef.current = true;
    const firstActive = items.find((item) => !isClosed(item));
    if (!firstActive) return;
    setExpanded(firstActive.id);
    const current = effective(firstActive);
    if (!current || !isFresh(current)) void check(firstActive);
  }, [data, dueToday, focusId]);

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

  const expandedActive = activeItems.find((item) => item.id === expanded);

  return (
    <div className="flex flex-col gap-2.5 lg:gap-3">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] font-semibold leading-9 tracking-[-0.02em] text-ink">
            Assignments
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-4 text-muted lg:leading-5">
            <span className="hidden sm:inline">
              Deadlines from the portal, submission status and files checked on
              demand.
            </span>
            <span className="sm:hidden">
              Deadlines, submission status &amp; files — checked on demand.
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:gap-3">
          <a
            href={ICS_EXPORT_HREF}
            download
            className="inline-flex h-8 items-center gap-1 rounded-[10px] border border-line bg-elevated px-2 text-[10px] font-semibold whitespace-nowrap text-ink transition hover:bg-hover lg:gap-1.5 lg:px-2.5 lg:text-xs"
          >
            <CalendarPlus className="size-3 lg:size-3.5" aria-hidden="true" /> Add
            to calendar
          </a>
          <Link
            to="/materials"
            className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold text-lime transition hover:underline lg:gap-1.5 lg:text-xs"
          >
            <BookOpen className="size-3 lg:size-3.5" aria-hidden="true" /> Course
            materials
          </Link>
          <a
            href="https://www.pesuacademy.com/Academy/s/studentProfilePESU"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold text-muted transition hover:text-ink lg:gap-1.5 lg:text-xs"
          >
            <ExternalLink className="size-3 lg:size-3.5" aria-hidden="true" /> Open
            in portal
          </a>
        </div>
      </header>

      {dueToday ? (
        <div className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-elevated/30 px-3 py-2 text-[11px] text-muted">
          <span>Showing assignments due today</span>
          <Link to="/assignments" className="font-medium text-lime hover:underline">
            Clear filter
          </Link>
        </div>
      ) : null}

      <section
        aria-label="Assignment summary"
        className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-[14px] border border-line bg-surface lg:grid-cols-4"
      >
        <div className="px-3.5 py-3 lg:px-4 lg:py-3.5">
          <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim lg:text-[10px]">
            Active
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-sky lg:text-[24px]">
            {activeItems.length}
          </p>
        </div>
        <div className="px-3.5 py-3 lg:px-4 lg:py-3.5">
          <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim lg:text-[10px]">
            Submitted
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-lime lg:text-[24px]">
            {submittedCount}
          </p>
        </div>
        <div className="px-3.5 py-3 lg:px-4 lg:py-3.5">
          <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim lg:text-[10px]">
            Not submitted
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-danger lg:text-[24px]">
            {notSubmittedCount}
          </p>
        </div>
        <div className="hidden px-3.5 py-3 lg:block lg:px-4 lg:py-3.5">
          <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
            Evaluated
          </p>
          <p className="mt-1 text-[24px] font-semibold leading-7 text-amber">
            {evaluatedCount}
          </p>
        </div>
      </section>

      {loading && !data ? (
        <section className="rounded-[14px] border border-line bg-surface p-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="mt-2 h-12 w-full" />
        </section>
      ) : error ? (
        <section className="rounded-[14px] border border-line bg-surface">
          <ErrorState
            title="Could not load assignments"
            body={error}
            onRetry={() => void refetch()}
          />
        </section>
      ) : items.length === 0 ? (
        <section className="rounded-[14px] border border-line bg-surface">
          <EmptyState
            icon={<ClipboardList className="size-4" />}
            title={dueToday ? "Nothing due today" : "No assignments yet"}
            body={
              dueToday
                ? "No assignment deadline falls on today. Clear the filter to see the full semester."
                : "They appear here after the next portal sync."
            }
          />
        </section>
      ) : (
        <>
          <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 lg:px-4 lg:pb-2 lg:pt-3">
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink">
                  {dueToday ? "Due today" : "Active now"}
                </h2>
                <p className="mt-0.5 text-[11px] leading-[15px] text-dim">
                  {activeItems.length} open assignment
                  {activeItems.length === 1 ? "" : "s"} · select one to check
                  submission
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center rounded-full border border-lime/24 bg-lime/10 px-2.5 py-1 text-[10px] font-medium leading-4 text-lime">
                {activeItems.length} active
              </span>
            </div>

            {activeItems.length === 0 ? (
              <p className="border-t border-line/60 px-3.5 py-4 text-[11px] text-muted lg:px-4">
                No active assignments. Closed work is below.
              </p>
            ) : (
              <>
                <div className="border-t border-line/60 lg:border-t-0 lg:px-4 lg:pb-3.5">
                  <div className="divide-y divide-line/60 lg:grid lg:grid-cols-3 lg:gap-3 lg:divide-y-0">
                    {activeItems.map((item) => {
                      const submission = effective(item);
                      const isOpen = expanded === item.id;
                      return (
                        <button
                          key={item.id}
                          id={`assignment-${item.id}`}
                          type="button"
                          onClick={() => toggle(item)}
                          aria-expanded={isOpen}
                          className={cx(
                            "flex w-full scroll-mt-24 flex-col items-start gap-0.5 px-3.5 py-2 text-left transition hover:bg-elevated/40 lg:min-h-[86px] lg:justify-center lg:gap-1 lg:rounded-[10px] lg:border lg:px-3 lg:py-3",
                            isOpen
                              ? "bg-elevated/40 lg:border-sky/30 lg:bg-elevated/40"
                              : "lg:border-line lg:bg-elevated/20",
                          )}
                        >
                          <span className="flex w-full items-start justify-between gap-2">
                            <span className="min-w-0 truncate text-[12px] font-semibold leading-[18px] text-ink lg:text-[13px] lg:leading-5">
                              {item.title}
                            </span>
                            <SubmissionTag
                              submission={submission}
                              checking={checking === item.id}
                              variant="pill"
                            />
                          </span>
                          <span className="block w-full truncate text-[10px] leading-[14px] text-dim lg:text-[11px]">
                            {item.subject}
                            {item.type ? ` · ${item.type}` : ""}
                          </span>
                          <span className="flex w-full items-center justify-between gap-2">
                            <span
                              className={cx(
                                "text-[10px] leading-4 lg:text-[11px]",
                                isOverdue(item) ? "text-amber" : "text-muted",
                              )}
                            >
                              {dueLabel(item.due)}
                            </span>
                            <span className="truncate text-[10px] leading-4 text-dim">
                              {evalLabel(item)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {expandedActive ? (
                    <div className="px-3 pb-3.5 pt-2 lg:px-0 lg:pb-0 lg:pt-2.5">
                      <SubmissionDetail
                        inset
                        submission={effective(expandedActive)}
                        loading={checking === expandedActive.id}
                        error={errors[expandedActive.id] ?? null}
                        onRefresh={() => void check(expandedActive, true)}
                      />
                    </div>
                  ) : null}
                </div>
              </>
            )}
          </section>

          <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 lg:px-4 lg:pb-2 lg:pt-3">
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink">
                  Closed
                </h2>
                <p className="mt-0.5 text-[11px] leading-[15px] text-dim">
                  {closedItems.length} past window
                  {closedItems.length === 1 ? "" : "s"} · select a row to check
                  submission
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center rounded-full border border-line bg-elevated/60 px-2.5 py-1 text-[10px] font-medium leading-4 text-muted">
                {closedItems.length} closed
              </span>
            </div>

            {closedItems.length === 0 ? (
              <p className="border-t border-line/60 px-3.5 py-4 text-[11px] text-muted lg:px-4">
                No closed assignments in this view.
              </p>
            ) : (
              <>
                <div className="border-t border-line/60 lg:grid lg:grid-cols-2 lg:pb-3.5">
                  {closedItems.map((item, index) => {
                    const submission = effective(item);
                    const isOpen = expanded === item.id;
                    const hiddenOnMobile = !showAllClosed && index >= 5;
                    return (
                      <div
                        key={item.id}
                        id={`assignment-${item.id}`}
                        className={cx(
                          "scroll-mt-24 border-b border-line/60 lg:border-b",
                          hiddenOnMobile && "hidden lg:block",
                          isOpen && "lg:col-span-2",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => toggle(item)}
                          aria-expanded={isOpen}
                          className="flex h-[46px] w-full items-center gap-3 px-3.5 py-0 text-left transition hover:bg-elevated/40 lg:h-11 lg:px-4"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12px] font-semibold leading-4 text-ink">
                              {item.title}
                            </span>
                            <span className="block truncate text-[10px] leading-[14px] text-dim">
                              {item.subject}
                              {item.type ? ` · ${item.type}` : ""}
                            </span>
                          </span>
                          <span className="flex max-w-[58%] shrink-0 flex-wrap items-center justify-end gap-x-2 gap-y-0.5 lg:max-w-none">
                            {item.marks || item.max_marks ? (
                              <span className="inline-flex items-center rounded-full border border-line bg-elevated px-1.5 py-0.5 text-[9px] font-semibold leading-3 text-lime">
                                {item.marks ?? "—"}
                                {item.max_marks ? `/${item.max_marks}` : ""}
                              </span>
                            ) : null}
                            <SubmissionTag
                              submission={submission}
                              checking={checking === item.id}
                              variant="inline"
                            />
                            <span className="whitespace-nowrap text-[10px] leading-4 text-dim">
                              {dueLabel(item.due)}
                            </span>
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
                  <div className="hidden h-11 items-center gap-2 px-4 text-[10px] leading-4 text-dim lg:flex">
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full border border-dim"
                    />
                    Open a row to check its submission files.
                  </div>
                </div>
                {closedItems.length > 5 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllClosed((value) => !value)}
                    className="flex h-[38px] w-full items-center justify-center gap-1 border-t border-line/60 py-0 text-[11px] font-medium text-muted transition hover:text-ink lg:hidden"
                  >
                    {showAllClosed
                      ? "Show fewer"
                      : `Show all ${closedItems.length} closed`}
                    <ChevronDown
                      className={cx(
                        "size-3.5 transition",
                        showAllClosed && "rotate-180",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                ) : null}
              </>
            )}
          </section>
        </>
      )}

      <p className="text-[11px] leading-4 text-dim">
        Submission status isn&apos;t in the assignment list — PESU Pulse checks a
        row when you open it. Results are cached for 30 minutes, and a sync warms
        a few in the background.
      </p>
    </div>
  );
}
