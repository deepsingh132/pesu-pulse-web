import { ArrowLeft, Clock3, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { StoryViewer } from "../components/stories/StoryViewer";
import {
  isStoryLive,
  storyStatusLabel,
  type StoryAuthorGroup,
} from "../components/stories/helpers";
import { useAuth } from "../context/Auth";
import type { StoryItem } from "../lib/types";
import { useApi } from "../lib/useApi";
import { Card, Skeleton } from "../components/ui";

export function StoryPage() {
  const { storyId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const token = storyId ?? "";
  const valid = /^[A-Za-z0-9_-]{8,64}$/.test(token);
  const { data, error, loading } = useApi<{ story: StoryItem }>(
    valid ? `/stories/${encodeURIComponent(token)}` : null,
  );
  const [story, setStory] = useState<StoryItem | null>(null);

  useEffect(() => {
    if (data?.story) setStory(data.story);
  }, [data]);

  if (loading && !story) {
    return (
      <div className="mx-auto max-w-sm space-y-3 py-8">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !story) {
    return (
      <div className="mx-auto max-w-md py-8">
        <Card className="p-6 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-full border border-line bg-elevated">
            <Clock3 className="size-5 text-muted" aria-hidden="true" />
          </div>
          <h1 className="mt-3 text-base font-semibold text-ink">
            This story has ended
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {error || "Campus Stories stay live for 24 hours after approval, or they may have been removed."}
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-lime px-4 text-xs font-semibold text-on-primary"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Back to Today
          </Link>
        </Card>
      </div>
    );
  }

  const live = isStoryLive(story);
  if (!live) {
    const removed = story.status === "rejected" || story.status === "taken_down";
    return (
      <div className="mx-auto max-w-md py-8">
        <Card className="p-6 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-full border border-line bg-elevated">
            {removed ? (
              <ShieldAlert className="size-5 text-danger" aria-hidden="true" />
            ) : (
              <Clock3 className="size-5 text-muted" aria-hidden="true" />
            )}
          </div>
          <h1 className="mt-3 text-base font-semibold text-ink">
            {removed ? `Story ${storyStatusLabel(story).toLowerCase()}` : "This story isn’t live"}
          </h1>
          {story.review_reason && (story.status === "rejected" || story.status === "taken_down") ? (
            <p className="mt-2 rounded-xl border border-danger/30 bg-danger-bg px-3 py-2 text-xs leading-relaxed text-danger">
              Reason: {story.review_reason}
            </p>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {story.status === "pending"
                ? "A moderator is still reviewing this submission."
                : "This story is no longer visible."}
            </p>
          )}
          <Link
            to="/"
            className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-lime px-4 text-xs font-semibold text-on-primary"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Back to Today
          </Link>
        </Card>
      </div>
    );
  }

  const group: StoryAuthorGroup = {
    author: story.author,
    stories: [story],
    isMine: Boolean(user?.id && story.author.id === user.id),
  };

  return (
    <StoryViewer
      groups={[group]}
      initialGroupIndex={0}
      initialStoryIndex={0}
      meId={user?.id}
      onClose={() => navigate("/")}
      onUpdateStory={(storyKey, patch) => {
        if (storyKey === story.public_id) {
          setStory((current) => (current ? { ...current, ...patch } : current));
        }
      }}
      onStoryRemoved={() => navigate("/")}
    />
  );
}
