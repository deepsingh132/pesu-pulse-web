import { Clock3, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "../../context/Auth";
import type { StoriesFeed, StoryItem } from "../../lib/types";
import { useApi } from "../../lib/useApi";
import { MyStoriesSheet } from "./MyStoriesSheet";
import { StoryComposer } from "./StoryComposer";
import { StoryViewer } from "./StoryViewer";
import {
  activeMineStories,
  groupStories,
  pendingMineStory,
  readSeenStories,
  storyInitials,
  writeSeenStories,
  type StoryAuthorGroup,
} from "./helpers";

function ownBubbleLabel(mine: StoryItem[]): string {
  if (pendingMineStory(mine)) return "In review";
  if (activeMineStories(mine).length > 0) return "Your story";
  return "Your story";
}

export function StoriesRail() {
  const { user } = useAuth();
  const { data, error, loading, refetch, setData } = useApi<StoriesFeed>(
    "/stories/feed",
    { pollMs: 60_000 },
  );
  const [seen, setSeen] = useState<Set<string>>(() => readSeenStories());
  const [viewer, setViewer] = useState<{ groupIndex: number; storyIndex: number } | null>(
    null,
  );
  const [composerOpen, setComposerOpen] = useState(false);
  const [mineOpen, setMineOpen] = useState(false);

  const stories = data?.stories ?? [];
  const mine = data?.mine ?? [];
  const liveIds = useMemo(
    () => stories.map((story) => story.public_id).sort((a, b) => a.localeCompare(b)).join(","),
    [stories],
  );

  useEffect(() => {
    const live = new Set(stories.map((story) => story.public_id));
    setSeen((current) => {
      const next = new Set([...current].filter((id) => live.has(id)));
      if (next.size === current.size) return current;
      writeSeenStories(next);
      return next;
    });
    // Only prune when the live story set changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveIds]);

  if (loading && !data) {
    return (
      <section aria-label="Campus stories" className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="h-3 w-32 animate-pulse rounded bg-elevated" />
          <div className="h-8 w-24 animate-pulse rounded-full bg-elevated" />
        </div>
        <div className="flex gap-3 overflow-hidden px-1">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
              <div className="size-[62px] animate-pulse rounded-full bg-elevated" />
              <div className="h-2.5 w-12 animate-pulse rounded bg-elevated" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (error && !data) return null;
  if (!data?.enabled) return null;

  const meId = user?.id;
  const groups = groupStories(stories, meId);
  const ownGroup = groups.find((group) => group.isMine) ?? null;
  const otherGroups = groups.filter((group) => !group.isMine);
  const pending = pendingMineStory(mine);
  const ownLive = activeMineStories(mine);
  const viewerGroups = ownGroup
    ? [ownGroup, ...otherGroups]
    : [...otherGroups];

  function markSeen(storyId: string) {
    setSeen((current) => {
      if (current.has(storyId)) return current;
      const next = new Set(current);
      next.add(storyId);
      writeSeenStories(next);
      return next;
    });
  }

  function openGroup(group: StoryAuthorGroup) {
    const index = viewerGroups.findIndex(
      (entry) => entry.author.id === group.author.id,
    );
    if (index < 0) return;
    setViewer({ groupIndex: index, storyIndex: 0 });
  }

  function openMine() {
    if (ownGroup && ownLive.length > 0) {
      const index = viewerGroups.findIndex((entry) => entry.isMine);
      if (index >= 0) {
        setViewer({ groupIndex: index, storyIndex: 0 });
        return;
      }
    }
    if (mine.length > 0) {
      setMineOpen(true);
    } else {
      setComposerOpen(true);
    }
  }

  function updateStory(storyId: string, patch: Partial<StoryItem>) {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        stories: current.stories.map((story) =>
          story.public_id === storyId ? { ...story, ...patch } : story,
        ),
        mine: current.mine.map((story) =>
          story.public_id === storyId ? { ...story, ...patch } : story,
        ),
      };
    });
  }

  async function removeStory(storyId: string) {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        stories: current.stories.filter((story) => story.public_id !== storyId),
        mine: current.mine.filter((story) => story.public_id !== storyId),
      };
    });
    await refetch(true);
  }

  const refresh = async () => {
    await refetch(true);
  };

  return (
    <>
      <section aria-label="Campus stories" className="space-y-2">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-lime">
              Campus today
            </p>
            <h2 className="text-[13px] font-semibold leading-tight text-ink">
              Stories
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-lime/35 bg-success-bg px-3 text-[11px] font-semibold text-lime transition hover:border-lime/60"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add story
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto px-0.5 pb-1 pt-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={openMine}
            className="flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center outline-none"
            aria-label={
              pending
                ? "Your story is in review"
                : ownGroup
                  ? "Open your story"
                  : "Add your story"
            }
          >
            <span
              className={`relative rounded-full border-2 p-[2px] transition ${
                pending
                  ? "border-warning"
                  : ownGroup
                    ? "border-lime"
                    : "border-line"
              }`}
            >
              <span className="flex size-[58px] items-center justify-center overflow-hidden rounded-full border border-line bg-elevated">
                {ownGroup?.stories[0]?.media[0]?.thumb_url ? (
                  <img
                    src={ownGroup.stories[0].media[0].thumb_url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : pending ? (
                  <Clock3 className="size-5 text-warning" aria-hidden="true" />
                ) : user ? (
                  <span className="text-xs font-semibold text-ink">
                    {storyInitials(user.name ?? user.display_name ?? "You")}
                  </span>
                ) : (
                  <Plus className="size-5 text-lime" aria-hidden="true" />
                )}
              </span>
              {!ownGroup && !pending ? (
                <span className="absolute -bottom-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full border-2 border-canvas bg-lime text-on-primary">
                  <Plus className="size-3" aria-hidden="true" />
                </span>
              ) : null}
            </span>
            <span
              className={`w-full truncate text-[10.5px] font-medium leading-3.5 ${
                pending ? "text-warning" : "text-ink"
              }`}
            >
              {ownBubbleLabel(mine)}
            </span>
          </button>

          {otherGroups.map((group) => {
            const unseen = group.stories.some((story) => !seen.has(story.public_id));
            const thumb = group.stories[0]?.media[0]?.thumb_url;
            const firstName = group.author.name.trim().split(/\s+/)[0] || "Student";
            return (
              <button
                key={group.author.id}
                type="button"
                onClick={() => openGroup(group)}
                className="flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center outline-none"
                aria-label={`Open ${group.author.name}'s story${unseen ? ", new" : ""}`}
              >
                <span
                  className={`rounded-full border-2 p-[2px] transition ${
                    unseen ? "border-lime" : "border-line"
                  }`}
                >
                  <span className="flex size-[58px] items-center justify-center overflow-hidden rounded-full border border-line bg-elevated">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-semibold text-ink">
                        {storyInitials(group.author.name)}
                      </span>
                    )}
                  </span>
                </span>
                <span className="flex w-full items-center justify-center gap-1">
                  {unseen ? (
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-lime"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="truncate text-[10.5px] font-medium leading-3.5 text-muted">
                    {firstName}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {otherGroups.length === 0 && !ownGroup && !pending ? (
          <p className="px-1 text-[10.5px] leading-relaxed text-dim">
            {data.can_post
              ? "Have something interesting from campus? Share it — not everything needs to be posted. A moderator reviews it first."
              : "Link your PESU Academy account in Settings to share a campus story."}
          </p>
        ) : null}
      </section>

      {viewer && viewerGroups.length > 0 ? (
        <StoryViewer
          groups={viewerGroups}
          initialGroupIndex={viewer.groupIndex}
          initialStoryIndex={viewer.storyIndex}
          meId={meId}
          reportReasons={data.report_reasons}
          onClose={() => {
            setViewer(null);
            void refetch(true);
          }}
          onSeen={markSeen}
          onUpdateStory={updateStory}
          onStoryRemoved={(storyId) => void removeStory(storyId)}
        />
      ) : null}

      <StoryComposer
        open={composerOpen}
        canPost={data.can_post}
        pending={pending}
        limits={data.limits}
        onClose={() => setComposerOpen(false)}
        onChanged={refresh}
      />

      <MyStoriesSheet
        open={mineOpen}
        mine={mine}
        onClose={() => setMineOpen(false)}
        onChanged={refresh}
        onNewStory={() => setComposerOpen(true)}
      />
    </>
  );
}
