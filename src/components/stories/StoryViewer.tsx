import { Check, Flag, Loader2, Pause, Play, Share2, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useToast } from "../../context/Toast";
import { ApiError, api } from "../../lib/api";
import type { StoryItem, StoryReactionKey } from "../../lib/types";
import { confirmDialog } from "../controls";
import { StoryAvatar } from "./StoryAvatar";
import {
  REPORT_REASON_LABELS,
  STORY_DURATION_MS,
  STORY_FONT_FAMILY,
  STORY_REACTIONS,
  storyAltText,
  storyShareUrl,
  storyTimeShort,
  type StoryAuthorGroup,
} from "./helpers";

function optimisticReactionPatch(
  story: StoryItem,
  reaction: StoryReactionKey,
): Pick<StoryItem, "reaction_counts" | "my_reaction"> {
  const counts = { ...(story.reaction_counts ?? {}) };
  const previous = story.my_reaction ?? null;
  if (previous === reaction) {
    counts[reaction] = Math.max(0, Number(counts[reaction] ?? 0) - 1);
    return { reaction_counts: counts, my_reaction: null };
  }
  if (previous) {
    counts[previous] = Math.max(0, Number(counts[previous] ?? 0) - 1);
  }
  counts[reaction] = Math.max(0, Number(counts[reaction] ?? 0)) + 1;
  return { reaction_counts: counts, my_reaction: reaction };
}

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
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const shareTimerRef = useRef<number | null>(null);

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
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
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
    const storyId = story.public_id;
    const previousPatch: Pick<StoryItem, "reaction_counts" | "my_reaction"> = {
      reaction_counts: { ...(story.reaction_counts ?? {}) },
      my_reaction: story.my_reaction ?? null,
    };
    const optimisticPatch = optimisticReactionPatch(story, reaction);
    setBusyReaction(reaction);
    // Update the UI immediately; replace or roll back when the server answers.
    onUpdateStory?.(storyId, optimisticPatch);
    try {
      const result = await api.post<{
        reaction_counts: Record<string, number>;
        my_reaction: string | null;
      }>(`/stories/${encodeURIComponent(storyId)}/reaction`, { reaction });
      onUpdateStory?.(storyId, {
        reaction_counts: result.reaction_counts,
        my_reaction: result.my_reaction,
      });
    } catch (err) {
      onUpdateStory?.(storyId, previousPatch);
      toast.push(
        err instanceof ApiError ? err.message : "Could not save your reaction.",
        "error",
      );
    } finally {
      setBusyReaction(null);
    }
  }

  function flashShare(message: string) {
    setShareFeedback(message);
    if (shareTimerRef.current !== null) {
      window.clearTimeout(shareTimerRef.current);
    }
    shareTimerRef.current = window.setTimeout(() => {
      setShareFeedback(null);
      shareTimerRef.current = null;
    }, 2200);
  }

  async function share() {
    if (!story) return;
    const url = storyShareUrl(story.public_id);
    const title = `Campus story by ${story.author.name}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: story.caption || title, url });
        flashShare("Shared");
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    const copied = await copyToClipboard(url);
    if (copied) {
      toast.push("Story link copied.", "success");
      flashShare("Link copied");
    } else {
      toast.push("Could not copy the link.", "error");
      flashShare("Could not copy link");
    }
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

  const progress = Math.min(100, (elapsed / STORY_DURATION_MS) * 100);
  const ownStory = Boolean(meId && story.author.id === meId);
  const mediaUrl = story.media[0]?.display_url;

  const pressPause = {
    onPointerDown: () => setPaused(true),
    onPointerUp: () => setPaused(false),
    onPointerCancel: () => setPaused(false),
    onPointerLeave: () => setPaused(false),
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Campus story viewer"
      className="fixed inset-0 z-[95] bg-black text-white"
      style={{ fontFamily: STORY_FONT_FAMILY }}
      data-story-viewer
    >
      <div className="relative mx-auto h-full w-full max-w-[540px] overflow-hidden bg-black">
        <div
          className="absolute inset-0 z-0 flex items-center justify-center bg-black"
          onContextMenu={(event) => event.preventDefault()}
        >
          {mediaUrl ? (
            <img
              key={mediaUrl}
              src={mediaUrl}
              alt={storyAltText(story)}
              className="h-full w-full select-none object-contain"
              draggable={false}
            />
          ) : (
            <p className="px-6 text-center text-[14px] leading-5 text-white/65">
              Image is no longer available.
            </p>
          )}
        </div>

        <div className="absolute inset-0 z-10 flex">
          <button
            type="button"
            aria-label="Previous story"
            onClick={goPrev}
            {...pressPause}
            className="h-full w-1/2 focus:outline-none"
          />
          <button
            type="button"
            aria-label="Next story"
            onClick={goNext}
            {...pressPause}
            className="h-full w-1/2 focus:outline-none"
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[15] h-36 bg-gradient-to-b from-black/75 via-black/35 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-80 bg-gradient-to-t from-black/90 via-black/45 to-transparent"
        />

        <div
          className="absolute inset-x-0 top-0 z-20 flex gap-1 px-2.5 pb-2 pt-2.5"
          aria-hidden="true"
        >
          {stories.map((item, index) => {
            const complete = index < safeStoryIndex;
            return (
              <div
                key={item.public_id}
                data-story-progress={
                  complete ? "complete" : index === safeStoryIndex ? "active" : "upcoming"
                }
                className="h-[2.5px] flex-1 overflow-hidden rounded-full bg-[#C9F56D]/25"
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-100 ease-linear ${
                    complete ? "bg-white" : "bg-[#C9F56D]"
                  }`}
                  style={{
                    width: complete
                      ? "100%"
                      : index === safeStoryIndex
                        ? `${progress}%`
                        : "0%",
                  }}
                />
              </div>
            );
          })}
        </div>

        <div className="absolute inset-x-0 top-[19px] z-20 flex items-center gap-2.5 px-3 pt-2.5">
          <StoryAvatar
            name={story.author.name}
            photoUrl={story.author.photo_url}
            className="h-8 w-8 border border-white/25 bg-white/15"
            fallbackClassName="h-8 w-8 border border-white/25 bg-white/15 text-[11px] font-semibold text-white"
          />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-[13px] font-semibold leading-4 text-white">
                {story.author.name}
              </span>
              <span className="shrink-0 text-[12px] leading-4 text-white/65">
                {storyTimeShort(story.published_at ?? story.created_at)}
              </span>
            </div>
            {story.author.class_label ? (
              <p className="truncate text-[11.5px] leading-4 text-white/65">
                {story.author.class_label}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-black/25 text-white/90 transition hover:bg-black/40"
            aria-label={paused ? "Resume story" : "Pause story"}
          >
            {paused ? (
              <Play className="size-4 fill-current" aria-hidden="true" />
            ) : (
              <Pause className="size-4 fill-current" aria-hidden="true" />
            )}
          </button>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close story viewer"
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-white/95 transition hover:bg-white/10"
          >
            <X className="size-6" aria-hidden="true" />
          </button>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2.5 px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-10">
          {story.caption ? (
            <p
              className="max-h-24 w-full overflow-y-auto px-1 text-center text-[15px] font-medium leading-[1.35] text-white [overflow-wrap:anywhere] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              style={{
                textShadow: "0 1px 4px rgba(0,0,0,0.65), 0 0 2px rgba(0,0,0,0.5)",
              }}
            >
              {story.caption}
            </p>
          ) : null}
          <div className="flex items-end justify-between gap-2">
            <div
              className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              aria-label="React to this story"
            >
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
                    className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[15px] leading-none transition ${
                      active
                        ? "border-white/60 bg-white/25 text-white"
                        : "border-white/15 bg-black/30 text-white hover:bg-white/15"
                    }`}
                  >
                    <span aria-hidden="true">{item.emoji}</span>
                    {count > 0 ? (
                      <span className="text-[12px] font-medium tabular-nums text-white">
                        {count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 pb-0.5">
              <button
                type="button"
                onClick={() => void share()}
                aria-label={shareFeedback === "Link copied" || shareFeedback === "Shared" ? "Story link shared" : "Share story"}
                className={`flex size-9 items-center justify-center rounded-full border transition ${
                  shareFeedback
                    ? "border-white/50 bg-white/20 text-white"
                    : "border-white/15 bg-black/30 text-white hover:bg-white/15"
                }`}
              >
                {shareFeedback && shareFeedback !== "Could not copy link" ? (
                  <Check className="size-[19px]" aria-hidden="true" />
                ) : (
                  <Share2 className="size-[20px]" aria-hidden="true" />
                )}
              </button>
              {!ownStory ? (
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  aria-label="Report story"
                  className="flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/30 text-white transition hover:bg-white/15"
                >
                  <Flag className="size-[19px]" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void deleteStory()}
                  aria-label="Delete story"
                  className="flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/30 text-[#ff9d94] transition hover:bg-white/15 disabled:opacity-50"
                >
                  {deleting ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="size-[19px]" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {shareFeedback ? (
        <div
          role="status"
          className="pointer-events-none absolute inset-x-0 bottom-[76px] z-30 flex justify-center"
        >
          <span className="rounded-full border border-white/15 bg-black/75 px-3.5 py-1.5 text-[12px] font-medium leading-4 text-white shadow-lg">
            {shareFeedback}
          </span>
        </div>
      ) : null}

      {reportOpen ? (
        <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/70 p-3 sm:items-center">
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
                {reportBusy ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : null}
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
