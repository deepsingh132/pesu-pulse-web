import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Loader2,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useToast } from "../../context/Toast";
import { ApiError, api } from "../../lib/api";
import type { StoryItem, StoryReactionKey } from "../../lib/types";
import { confirmDialog } from "../controls";
import {
  REPORT_REASON_LABELS,
  STORY_DURATION_MS,
  STORY_REACTIONS,
  storyAltText,
  storyInitials,
  storyShareUrl,
  storyTimeAgo,
  type StoryAuthorGroup,
} from "./helpers";

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the textarea fallback */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function StoryViewer({
  groups,
  initialGroupIndex = 0,
  initialStoryIndex = 0,
  meId,
  reportReasons = ["spam", "harassment", "private_info", "off_topic", "other"],
  onClose,
  onSeen,
  onUpdateStory,
  onStoryRemoved,
}: {
  groups: StoryAuthorGroup[];
  initialGroupIndex?: number;
  initialStoryIndex?: number;
  meId?: number;
  reportReasons?: string[];
  onClose: () => void;
  onSeen?: (storyId: string) => void;
  onUpdateStory?: (storyId: string, patch: Partial<StoryItem>) => void;
  onStoryRemoved?: (storyId: string) => void;
}) {
  const toast = useToast();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [storyIndex, setStoryIndex] = useState(initialStoryIndex);
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);
  const [restartNonce, setRestartNonce] = useState(0);
  const [paused, setPaused] = useState(false);
  const [busyReaction, setBusyReaction] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(reportReasons[0] ?? "spam");
  const [reportNote, setReportNote] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const safeGroupIndex = Math.min(groupIndex, Math.max(0, groups.length - 1));
  const group = groups[safeGroupIndex];
  const stories = group?.stories ?? [];
  const safeStoryIndex = Math.min(storyIndex, Math.max(0, stories.length - 1));
  const story = stories[safeStoryIndex];
  const activeKey = story ? `${safeGroupIndex}:${safeStoryIndex}:${story.public_id}` : "none";

  useEffect(() => {
    setGroupIndex(initialGroupIndex);
    setStoryIndex(initialStoryIndex);
  }, [initialGroupIndex, initialStoryIndex]);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    elapsedRef.current = 0;
    setElapsed(0);
    setPaused(false);
  }, [activeKey]);

  useEffect(() => {
    if (story) onSeen?.(story.public_id);
    // Only mark seen when the active story changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story?.public_id]);

  function goNext() {
    if (!group) {
      onClose();
      return;
    }
    if (safeStoryIndex + 1 < stories.length) {
      setStoryIndex(safeStoryIndex + 1);
    } else if (safeGroupIndex + 1 < groups.length) {
      setGroupIndex(safeGroupIndex + 1);
      setStoryIndex(0);
    } else {
      onClose();
    }
  }

  function goPrev() {
    if (!group) return;
    if (safeStoryIndex > 0) {
      setStoryIndex(safeStoryIndex - 1);
    } else if (safeGroupIndex > 0) {
      const previous = groups[safeGroupIndex - 1];
      setGroupIndex(safeGroupIndex - 1);
      setStoryIndex(Math.max(0, previous.stories.length - 1));
    } else {
      elapsedRef.current = 0;
      setElapsed(0);
      setRestartNonce((value) => value + 1);
    }
  }

  const goNextRef = useRef(goNext);
  goNextRef.current = goNext;

  // Instagram-style autoplay: advance automatically after STORY_DURATION_MS.
  // Holding the photo or opening the report form pauses without losing elapsed
  // time; releasing resumes from where it stopped.
  useEffect(() => {
    if (!story || paused || reportOpen) return;
    const startedAt = Date.now() - elapsedRef.current;
    const timer = window.setInterval(() => {
      const next = Math.min(STORY_DURATION_MS, Date.now() - startedAt);
      elapsedRef.current = next;
      setElapsed(next);
      if (next >= STORY_DURATION_MS) {
        window.clearInterval(timer);
        goNextRef.current();
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [story?.public_id, paused, reportOpen, restartNonce]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (reportOpen) {
        if (event.key === "Escape") {
          event.preventDefault();
          setReportOpen(false);
        }
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === " ") {
        event.preventDefault();
        setPaused((value) => !value);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupIndex, storyIndex, groups, reportOpen, onClose]);

  if (!story || !group) return null;

  async function react(reaction: StoryReactionKey) {
    if (!story || busyReaction) return;
    setBusyReaction(reaction);
    try {
      const result = await api.post<{
        reaction_counts: Record<string, number>;
        my_reaction: string | null;
      }>(`/stories/${encodeURIComponent(story.public_id)}/reaction`, { reaction });
      onUpdateStory?.(story.public_id, {
        reaction_counts: result.reaction_counts,
        my_reaction: result.my_reaction,
      });
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not save your reaction.",
        "error",
      );
    } finally {
      setBusyReaction(null);
    }
  }

  async function share() {
    if (!story) return;
    const url = storyShareUrl(story.public_id);
    const title = `Campus story by ${story.author.name}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: story.caption || title, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    const copied = await copyToClipboard(url);
    toast.push(
      copied ? "Story link copied." : "Could not copy the link.",
      copied ? "success" : "error",
    );
  }

  async function submitReport() {
    if (!story || reportBusy) return;
    setReportBusy(true);
    try {
      await api.post(`/stories/${encodeURIComponent(story.public_id)}/report`, {
        reason: reportReason,
        note: reportNote.trim(),
      });
      toast.push("Report sent to moderators.", "success");
      setReportOpen(false);
      setReportNote("");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not send the report.",
        "error",
      );
    } finally {
      setReportBusy(false);
    }
  }

  async function deleteStory() {
    if (!story || deleting) return;
    const ok = await confirmDialog({
      title: "Delete this story?",
      subtitle: "It disappears for everyone immediately.",
      body: "You can submit a new story to the review queue afterwards.",
      icon: Trash2,
      tone: "danger",
      confirmLabel: "Delete story",
      confirmVariant: "danger",
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await api.del(`/stories/${encodeURIComponent(story.public_id)}`);
      toast.push("Story deleted.", "success");
      onStoryRemoved?.(story.public_id);
      onClose();
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not delete the story.",
        "error",
      );
    } finally {
      setDeleting(false);
    }
  }

  const progress = story ? Math.min(100, (elapsed / STORY_DURATION_MS) * 100) : 0;
  const ownStory = Boolean(meId && story.author.id === meId);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Campus story viewer"
      className="fixed inset-0 z-[95] flex flex-col bg-[#07080A] text-white"
      data-story-viewer
    >
      <div className="mx-auto flex h-full w-full max-w-[540px] flex-col">
        <div className="flex gap-1 px-3 pb-2 pt-3" aria-hidden="true">
          {stories.map((item, index) => (
            <div
              key={item.public_id}
              className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20"
            >
              <div
                className="h-full rounded-full bg-white transition-[width] duration-100 ease-linear"
                style={{
                  width:
                    index < safeStoryIndex
                      ? "100%"
                      : index === safeStoryIndex
                        ? `${progress}%`
                        : "0%",
                }}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2.5 px-3 pb-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-[11px] font-semibold text-white">
            {storyInitials(story.author.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold leading-4">
              {story.author.name}
              {ownStory ? <span className="ml-1.5 text-[10px] font-normal text-white/60">You</span> : null}
            </p>
            <p className="truncate text-[10px] leading-3.5 text-white/65">
              {[story.author.class_label, storyTimeAgo(story.published_at ?? story.created_at)]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            className="rounded-full border border-white/20 px-2.5 py-1 text-[10px] font-medium text-white/80 transition hover:bg-white/10"
            aria-label={paused ? "Resume story" : "Pause story"}
          >
            {paused ? "Play" : "Pause"}
          </button>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close story viewer"
            className="flex size-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/10 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div
          className="relative min-h-0 flex-1 select-none overflow-hidden bg-black/40"
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerCancel={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
        >
          {story.media[0]?.display_url ? (
            <img
              key={story.media[0].display_url}
              src={story.media[0].display_url}
              alt={storyAltText(story)}
              className="h-full w-full object-contain"
              draggable={false}
            />
          ) : (
            <div className="flex h-full items-center justify-center px-6 text-center text-sm text-white/60">
              Image is no longer available.
            </div>
          )}

          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous story"
            className="absolute left-0 top-0 z-10 flex h-full w-[28%] items-center justify-start pl-1 text-white/0 transition hover:text-white/70 focus-visible:text-white"
          >
            <ChevronLeft className="size-7" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next story"
            className="absolute right-0 top-0 z-10 flex h-full w-[28%] items-center justify-end pr-1 text-white/0 transition hover:text-white/70 focus-visible:text-white"
          >
            <ChevronRight className="size-7" aria-hidden="true" />
          </button>
        </div>

        {story.caption ? (
          <p className="px-4 pb-2 pt-3 text-[13px] leading-snug text-white/90">
            {story.caption}
          </p>
        ) : null}

        <div className="border-t border-white/10 px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1" aria-label="React to this story">
            {STORY_REACTIONS.map((item) => {
              const count = Number(story.reaction_counts?.[item.key] ?? 0);
              const active = story.my_reaction === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={busyReaction !== null}
                  aria-pressed={active}
                  aria-label={`${item.label} reaction${count ? `, ${count}` : ""}`}
                  onClick={() => void react(item.key)}
                  className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border px-2.5 text-sm transition ${
                    active
                      ? "border-[#C9F56D] bg-[#C9F56D]/15 text-white"
                      : "border-white/15 bg-white/[0.04] text-white/85 hover:bg-white/10"
                  }`}
                >
                  <span aria-hidden="true">{item.emoji}</span>
                  {count > 0 ? (
                    <span className="text-[11px] font-medium tabular-nums">{count}</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void share()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[11px] font-medium text-white/85 transition hover:bg-white/10"
              >
                <Share2 className="size-3.5" aria-hidden="true" /> Share
              </button>
              {!ownStory ? (
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[11px] font-medium text-white/85 transition hover:bg-white/10"
                >
                  <Flag className="size-3.5" aria-hidden="true" /> Report
                </button>
              ) : (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void deleteStory()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#ff7d72]/40 px-3 text-[11px] font-medium text-[#ff9d94] transition hover:bg-[#ff7d72]/10 disabled:opacity-50"
                >
                  {deleting ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  )}
                  Delete
                </button>
              )}
            </div>
            <span className="text-[10px] text-white/45">
              {safeStoryIndex + 1} / {stories.length}
            </span>
          </div>
        </div>
      </div>

      {reportOpen ? (
        <div className="absolute inset-0 z-20 flex items-end justify-center bg-black/70 p-3 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Report story"
            className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#14171D] p-4 text-white"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">Report this story</h3>
                <p className="mt-0.5 text-[11px] leading-snug text-white/60">
                  Moderators will review it. Your name isn’t shown to the author.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report form"
                className="flex size-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-3 space-y-1.5">
              {reportReasons.map((key) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/10 px-3 py-2 text-xs hover:bg-white/[0.05]"
                >
                  <input
                    type="radio"
                    name="story-report-reason"
                    value={key}
                    checked={reportReason === key}
                    onChange={() => setReportReason(key)}
                    className="accent-[#C9F56D]"
                  />
                  <span>{REPORT_REASON_LABELS[key] ?? key}</span>
                </label>
              ))}
            </div>
            <textarea
              value={reportNote}
              onChange={(event) => setReportNote(event.target.value.slice(0, 300))}
              placeholder="Optional note for moderators"
              rows={2}
              className="mt-3 w-full resize-none rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#C9F56D] focus:outline-none"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="min-h-10 rounded-full border border-white/15 px-4 text-xs text-white/80 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reportBusy}
                onClick={() => void submitReport()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#C9F56D] px-4 text-xs font-semibold text-[#0B1106] disabled:opacity-50"
              >
                {reportBusy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
                Send report
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
