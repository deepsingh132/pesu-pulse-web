import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ToastProvider } from "../../context/Toast";
import { api } from "../../lib/api";
import type { StoryItem } from "../../lib/types";
import { StoryViewer } from "./StoryViewer";
import {
  groupStories,
  isStoryLive,
  pendingMineStory,
  prepareStoryImage,
  storyInitials,
  storyStatusLabel,
  storyTimeAgo,
} from "./helpers";

function makeStory(overrides: Partial<StoryItem> = {}): StoryItem {
  const now = Date.now();
  return {
    public_id: "pub_story_1",
    caption: "Campus fest",
    author: { id: 10, name: "Aarav Sharma", class_label: "CSE · Section A" },
    created_at: new Date(now).toISOString(),
    published_at: new Date(now).toISOString(),
    expires_at: new Date(now + 60 * 60 * 1000).toISOString(),
    reaction_counts: { heart: 0, laugh: 0, fire: 0, clap: 0, wow: 0, party: 0 },
    my_reaction: null,
    media: [
      {
        id: 5,
        position: 0,
        width: 1080,
        height: 1920,
        thumb_url: "/api/stories/pub_story_1/image?variant=thumb&v=5",
        display_url: "/api/stories/pub_story_1/image?variant=display&v=5",
      },
    ],
    status: "approved",
    ...overrides,
  };
}

describe("campus story helpers", () => {
  it("recognises live stories and rejects expired or removed ones", () => {
    const now = Date.now();
    expect(isStoryLive(makeStory(), now)).toBe(true);
    expect(
      isStoryLive(
        makeStory({ expires_at: new Date(now - 1000).toISOString() }),
        now,
      ),
    ).toBe(false);
    expect(isStoryLive(makeStory({ status: "pending" }), now)).toBe(false);
    expect(isStoryLive(makeStory({ status: "taken_down" }), now)).toBe(false);
  });

  it("groups live stories by author with own group first", () => {
    const now = Date.now();
    const older = makeStory({ public_id: "story-1", author: { id: 10, name: "Aarav", class_label: "" } });
    const newer = makeStory({ public_id: "story-2", author: { id: 10, name: "Aarav", class_label: "" } });
    const mine = makeStory({
      public_id: "story-3",
      author: { id: 99, name: "Me", class_label: "" },
      expires_at: new Date(now + 60_000).toISOString(),
    });
    const expired = makeStory({
      public_id: "story-4",
      author: { id: 20, name: "Old", class_label: "" },
      expires_at: new Date(now - 1000).toISOString(),
    });
    const groups = groupStories([older, newer, mine, expired], 99, now);
    expect(groups.map((group) => group.author.id)).toEqual([99, 10]);
    expect(groups[0].isMine).toBe(true);
    expect(groups[1].stories.map((story) => story.public_id)).toEqual(["story-1", "story-2"]);
  });

  it("finds pending own submissions and formats labels", () => {
    const pending = makeStory({ public_id: "story-7", status: "pending" });
    expect(pendingMineStory([makeStory({ public_id: "story-8" }), pending])?.public_id).toBe("story-7");
    expect(storyStatusLabel(pending)).toBe("In review");
    expect(storyStatusLabel(makeStory({ status: "rejected" }))).toBe("Not approved");
    expect(storyInitials("Aarav Sharma")).toBe("AS");
    expect(storyInitials("  ")).toBe("ST");
    expect(storyTimeAgo(new Date(Date.now() - 10 * 60_000).toISOString())).toBe("10m ago");
  });

  it("rejects unsupported files before upload", async () => {
    const gif = new File(["GIF89a"], "anim.gif", { type: "image/gif" });
    await expect(prepareStoryImage(gif)).rejects.toThrow(/JPEG, PNG or WebP/);
  });
});

describe("StoryViewer", () => {
  it("shows author, caption, reactions and sends a reaction", async () => {
    const story = makeStory();
    const post = vi.spyOn(api, "post").mockResolvedValue({
      reaction_counts: { heart: 0, laugh: 0, fire: 1, clap: 0, wow: 0, party: 0 },
      my_reaction: "fire",
    });
    const onUpdate = vi.fn();
    const onSeen = vi.fn();
    render(
      <ToastProvider>
        <StoryViewer
          groups={[{ author: story.author, stories: [story], isMine: false }]}
          meId={5}
          onClose={() => undefined}
          onSeen={onSeen}
          onUpdateStory={onUpdate}
        />
      </ToastProvider>,
    );
    expect(screen.getByText("Aarav Sharma")).toBeInTheDocument();
    expect(screen.getByText("Campus fest")).toBeInTheDocument();
    expect(screen.getByLabelText(/Fire reaction/i)).toBeInTheDocument();
    await waitFor(() => expect(onSeen).toHaveBeenCalledWith("pub_story_1"));
    fireEvent.click(screen.getByLabelText(/Fire reaction/i));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/stories/pub_story_1/reaction", { reaction: "fire" }));
    expect(onUpdate).toHaveBeenCalledWith("pub_story_1", {
      reaction_counts: { heart: 0, laugh: 0, fire: 1, clap: 0, wow: 0, party: 0 },
      my_reaction: "fire",
    });
    expect(screen.getByRole("button", { name: /Report/i })).toBeInTheDocument();
    post.mockRestore();
  });
});
