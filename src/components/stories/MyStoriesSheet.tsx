import { Clock3, ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";

import { useToast } from "../../context/Toast";
import { ApiError, api } from "../../lib/api";
import type { StoryItem } from "../../lib/types";
import { confirmDialog } from "../controls";
import { Badge, Button, Modal, ModalButton } from "../ui";
import {
  pendingMineStory,
  storyStatusLabel,
  storyTimeAgo,
} from "./helpers";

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

export function MyStoriesSheet({
  open,
  mine,
  onClose,
  onChanged,
  onNewStory,
}: {
  open: boolean;
  mine: StoryItem[];
  onClose: () => void;
  onChanged: () => Promise<void> | void;
  onNewStory: () => void;
}) {
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const pending = pendingMineStory(mine);

  async function remove(story: StoryItem) {
    const live = story.status === "approved";
    const ok = await confirmDialog({
      title: live ? "Delete this story?" : "Withdraw this submission?",
      subtitle: live
        ? "It disappears for everyone immediately."
        : "The photo is removed from the review queue.",
      icon: Trash2,
      tone: "danger",
      confirmLabel: live ? "Delete story" : "Withdraw",
      confirmVariant: "danger",
    });
    if (!ok) return;
    setBusyId(story.public_id);
    try {
      await api.del(`/stories/${encodeURIComponent(story.public_id)}`);
      toast.push(live ? "Story deleted." : "Submission withdrawn.", "success");
      await onChanged();
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not remove the story.",
        "error",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Your Campus Stories"
      subtitle="Track review decisions and manage your live photos."
      icon={ImagePlus}
      tone="lime"
      footer={
        <>
          <ModalButton variant="secondary" onClick={onClose}>
            Close
          </ModalButton>
          <Button
            onClick={() => {
              onClose();
              onNewStory();
            }}
            disabled={Boolean(pending)}
          >
            <ImagePlus className="size-4" aria-hidden="true" />
            {pending ? "One in review" : "New story"}
          </Button>
        </>
      }
    >
      {mine.length === 0 ? (
        <div className="py-6 text-center">
          <Clock3 className="mx-auto size-6 text-dim" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-ink">No stories yet</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Have something interesting from campus? Share a campus moment. A moderator reviews it before it goes live.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {mine.map((story) => {
            const live = story.status === "approved" && Boolean(story.expires_at) &&
              new Date(story.expires_at as string).getTime() > Date.now();
            const removable = story.status === "pending" || live;
            return (
              <div
                key={story.public_id}
                className="flex items-start gap-3 rounded-xl border border-line bg-elevated/50 p-2.5"
              >
                <div className="size-14 shrink-0 overflow-hidden rounded-lg border border-line bg-black/30">
                  {story.media[0]?.thumb_url ? (
                    <img
                      src={story.media[0].thumb_url}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[9px] text-dim">
                      No photo
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={statusTone(story.status)}>
                      {live ? "Live" : storyStatusLabel(story)}
                    </Badge>
                    <span className="text-[10px] text-dim">
                      {storyTimeAgo(story.created_at)}
                    </span>
                  </div>
                  <p className="mt-1 break-words text-xs text-ink">
                    {story.caption || <span className="text-dim">No caption</span>}
                  </p>
                  {story.review_reason && (story.status === "rejected" || story.status === "taken_down") ? (
                    <p className="mt-1 break-words rounded-lg border border-danger/30 bg-danger-bg px-2.5 py-1.5 text-[11px] leading-snug text-danger">
                      Reason: {story.review_reason}
                    </p>
                  ) : null}
                  {story.status === "pending" ? (
                    <p className="mt-1 text-[10px] leading-snug text-muted">
                      Waiting for a moderator. You can submit another once this is reviewed or withdrawn.
                    </p>
                  ) : null}
                </div>
                {removable ? (
                  <button
                    type="button"
                    disabled={busyId === story.public_id}
                    onClick={() => void remove(story)}
                    aria-label={story.status === "approved" ? "Delete story" : "Withdraw submission"}
                    className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg text-dim transition hover:bg-hover hover:text-danger disabled:opacity-50"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
