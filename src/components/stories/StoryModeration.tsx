import {
  Camera,
  Check,
  Clock3,
  Flag,
  Loader2,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useState } from "react";

import { useToast } from "../../context/Toast";
import { ApiError, api } from "../../lib/api";
import { relativeTime } from "../../lib/format";
import type { AdminStoriesPayload, AdminStoryItem, StoryReportItem } from "../../lib/types";
import { useApi } from "../../lib/useApi";
import { promptDialog } from "../controls";
import { Badge, Button, Card, CardHeader, Skeleton } from "../ui";

const TABS: {
  key: "pending" | "reported" | "live" | "rejected";
  label: string;
  countKey?: "pending" | "reported" | "live";
}[] = [
  { key: "pending", label: "Pending review", countKey: "pending" },
  { key: "reported", label: "Reported", countKey: "reported" },
  { key: "live", label: "Live", countKey: "live" },
  { key: "rejected", label: "Rejected" },
];

function shortStamp(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusTone(status: string): "lime" | "amber" | "danger" | "muted" | "sky" {
  switch (status) {
    case "approved":
      return "lime";
    case "pending":
      return "amber";
    case "rejected":
    case "taken_down":
      return "danger";
    default:
      return "muted";
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case "approved":
      return "Live";
    case "pending":
      return "Pending";
    case "rejected":
      return "Rejected";
    case "taken_down":
      return "Taken down";
    case "expired":
      return "Expired";
    case "withdrawn":
      return "Withdrawn";
    default:
      return status;
  }
}

export function StoryModerationPanel() {
  const toast = useToast();
  const [tab, setTab] = useState<"pending" | "reported" | "live" | "rejected">("pending");
  const { data, error, loading, refetch } = useApi<AdminStoriesPayload>(
    `/admin/stories?status=${tab}`,
  );
  const [busy, setBusy] = useState<string | null>(null);

  async function approve(story: AdminStoryItem) {
    setBusy(`approve:${story.id}`);
    try {
      await api.post(`/admin/stories/${story.id}/approve`);
      await refetch(true);
      toast.push("Story approved — live for the next 24 hours.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not approve the story.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function reject(story: AdminStoryItem) {
    const reason = await promptDialog({
      title: "Reject this story?",
      subtitle: `${story.author.name} · ${story.author.email ?? ""}`,
      label: "REASON SHOWN TO THE STUDENT",
      defaultValue: "Not campus-related",
      placeholder: "Explain briefly why this wasn’t approved",
      hint: "The photo is deleted immediately. Keep it specific and respectful — the student sees this reason.",
      icon: Flag,
      tone: "danger",
      confirmLabel: "Reject story",
      required: true,
      maxLength: 300,
      validate: (value) =>
        value.trim().length < 3 ? "Add a short reason (at least 3 characters)." : null,
    });
    if (reason === null) return;
    setBusy(`reject:${story.id}`);
    try {
      await api.post(`/admin/stories/${story.id}/reject`, { reason: reason.trim() });
      await refetch(true);
      toast.push("Story rejected and image deleted.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not reject the story.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function takeDown(story: AdminStoryItem) {
    const reason = await promptDialog({
      title: "Take this story down?",
      subtitle: `${story.author.name} · ${story.author.email ?? ""}`,
      label: "REASON SHOWN TO THE AUTHOR",
      defaultValue: "Community guidelines violation",
      placeholder: "Why is this being removed?",
      hint: "The story disappears from Home immediately, open reports are resolved and the image is deleted.",
      icon: ShieldAlert,
      tone: "danger",
      confirmLabel: "Take story down",
      required: true,
      maxLength: 300,
      validate: (value) =>
        value.trim().length < 3 ? "Add a short reason (at least 3 characters)." : null,
    });
    if (reason === null) return;
    setBusy(`takedown:${story.id}`);
    try {
      await api.post(`/admin/stories/${story.id}/takedown`, { reason: reason.trim() });
      await refetch(true);
      toast.push("Story taken down and author notified.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not take down the story.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function dismissReport(report: StoryReportItem) {
    const reason = await promptDialog({
      title: "Dismiss this report?",
      subtitle: `Report #${report.id} · ${report.reporter.name}`,
      label: "AUDIT NOTE",
      defaultValue: "Reviewed by moderation",
      hint: "The story stays live. The note is written to the admin audit log.",
      icon: Flag,
      tone: "amber",
      confirmLabel: "Dismiss report",
      required: true,
      maxLength: 300,
      validate: (value) =>
        value.trim().length < 3 ? "Add a short note (at least 3 characters)." : null,
    });
    if (reason === null) return;
    setBusy(`dismiss:${report.id}`);
    try {
      await api.post(`/admin/stories/reports/${report.id}/dismiss`, {
        reason: reason.trim(),
      });
      await refetch(true);
      toast.push("Report dismissed.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not dismiss the report.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  const counts = data?.counts;
  const stories = data?.stories ?? [];

  return (
    <Card>
      <CardHeader
        title="Campus Stories moderation"
        subtitle="Approve or reject student photo submissions, review reports and take down live stories. Rejections delete the photo immediately."
        icon={<Camera className="size-4" />}
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            {counts ? (
              <>
                <Badge tone={counts.pending > 0 ? "amber" : "muted"}>
                  {counts.pending} pending
                </Badge>
                <Badge tone={counts.reported > 0 ? "danger" : "muted"}>
                  {counts.reported} reported
                </Badge>
                <Badge tone="lime">{counts.live} live</Badge>
              </>
            ) : null}
          </div>
        }
      />
      <div className="flex flex-wrap gap-1.5 border-b border-line/70 px-4 py-3 sm:px-5">
        {TABS.map((item) => {
          const active = tab === item.key;
          const count = item.countKey && counts ? counts[item.countKey] : null;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              aria-pressed={active}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition ${
                active
                  ? "border-lime/50 bg-success-bg text-lime"
                  : "border-line bg-elevated text-muted hover:text-ink"
              }`}
            >
              {item.label}
              {count !== null ? (
                <span className="rounded-full bg-black/20 px-1.5 py-0.5 text-[10px] tabular-nums">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-5">
        {loading && !data ? (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : error && !data ? (
          <div className="rounded-xl border border-danger/30 bg-danger-bg px-4 py-3 text-xs text-danger">
            {error}{" "}
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-semibold underline"
            >
              Try again
            </button>
          </div>
        ) : stories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Clock3 className="size-5 text-dim" aria-hidden="true" />
            <p className="mt-2 text-xs font-medium text-muted">
              {tab === "pending"
                ? "No stories waiting for review."
                : tab === "reported"
                  ? "No open story reports."
                  : tab === "live"
                    ? "No live stories right now."
                    : "No rejected stories yet."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {error ? (
              <p className="rounded-lg border border-warning/30 bg-warning-bg px-3 py-2 text-[11px] text-warning">
                {error}
              </p>
            ) : null}
            {stories.map((story) => {
              const media = story.media[0];
              const openReports = (story.reports ?? []).filter(
                (report) => report.status === "open",
              );
              return (
                <article
                  key={story.id}
                  className="rounded-2xl border border-line bg-elevated/40 p-3 sm:p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <div className="flex h-40 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-black/40 sm:w-52">
                      {media?.display_url ? (
                        <img
                          src={media.display_url}
                          alt={story.caption || `Story by ${story.author.name}`}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-dim">
                          Image deleted / unavailable
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={statusTone(story.status)}>
                          {statusLabel(story.status)}
                        </Badge>
                        <span className="text-[10px] text-dim">
                          #{story.id} · submitted {relativeTime(story.created_at)}
                          {story.reviewed_at ? ` · reviewed ${relativeTime(story.reviewed_at)}` : ""}
                        </span>
                      </div>
                      <div className="text-xs">
                        <p className="font-semibold text-ink">
                          {story.author.name}
                          {story.author.class_label ? (
                            <span className="ml-1.5 font-normal text-muted">
                              {story.author.class_label}
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 break-all text-[11px] text-dim">
                          {story.author.email ?? ""}
                          {story.author.srn ? ` · ${story.author.srn}` : ""}
                        </p>
                      </div>
                      {story.caption ? (
                        <p className="rounded-xl border border-line bg-surface px-3 py-2 text-xs leading-relaxed text-ink">
                          “{story.caption}”
                        </p>
                      ) : (
                        <p className="text-[11px] italic text-dim">No caption provided.</p>
                      )}
                      {story.review_reason ? (
                        <p className="rounded-lg border border-line bg-surface px-3 py-2 text-[11px] leading-snug text-muted">
                          <span className="font-semibold text-ink">
                            {story.status === "rejected" ? "Rejection reason: " : story.status === "taken_down" ? "Takedown reason: " : "Reason: "}
                          </span>
                          {story.review_reason}
                        </p>
                      ) : null}

                      {openReports.length > 0 ? (
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-danger">
                            {openReports.length} open report{openReports.length === 1 ? "" : "s"}
                          </p>
                          {openReports.map((report) => (
                            <div
                              key={report.id}
                              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-danger/25 bg-danger-bg px-3 py-2"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-semibold text-ink">
                                  {report.reason.replaceAll("_", " ")}
                                  <span className="ml-1.5 font-normal text-muted">
                                    · {report.reporter.name} · {shortStamp(report.created_at)}
                                  </span>
                                </p>
                                {report.note ? (
                                  <p className="mt-0.5 break-words text-[11px] text-muted">
                                    “{report.note}”
                                  </p>
                                ) : null}
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                loading={busy === `dismiss:${report.id}`}
                                disabled={busy !== null}
                                onClick={() => void dismissReport(report)}
                              >
                                Dismiss
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {story.status === "pending" ? (
                          <>
                            <Button
                              size="sm"
                              loading={busy === `approve:${story.id}`}
                              disabled={busy !== null}
                              onClick={() => void approve(story)}
                            >
                              <Check className="size-3.5" aria-hidden="true" />
                              Approve & go live
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              loading={busy === `reject:${story.id}`}
                              disabled={busy !== null}
                              onClick={() => void reject(story)}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Reject
                            </Button>
                          </>
                        ) : null}
                        {story.status === "approved" || story.status === "expired" ? (
                          <Button
                            size="sm"
                            variant="danger"
                            loading={busy === `takedown:${story.id}`}
                            disabled={busy !== null}
                            onClick={() => void takeDown(story)}
                          >
                            <ShieldAlert className="size-3.5" aria-hidden="true" />
                            Take down
                          </Button>
                        ) : null}
                        {busy?.startsWith("approve:") || busy?.startsWith("reject:") || busy?.startsWith("takedown:") ? (
                          busy.endsWith(`:${story.id}`) ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-dim">
                              <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                              Updating…
                            </span>
                          ) : null
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}
