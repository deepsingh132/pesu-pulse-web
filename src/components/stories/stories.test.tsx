import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  storyTimeShort,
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
    expect(storyTimeShort(new Date(Date.now() - 10 * 60_000).toISOString())).toBe("10m");
    expect(storyTimeShort(new Date(Date.now() - 2 * 60 * 60_000).toISOString())).toBe("2h");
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

describe("StoryViewer optimistic reactions", () => {
  it("shows a switched reaction immediately and rolls back on failure", async () => {
    let rejectPost: ((reason?: unknown) => void) | undefined;
    const post = vi.spyOn(api, "post").mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectPost = reject;
        }),
    );
    const onUpdate = vi.fn();
    const story = makeStory({
      public_id: "optimistic_story_1",
      reaction_counts: { heart: 1, laugh: 0, fire: 0, clap: 0, wow: 0, party: 0 },
      my_reaction: "heart",
    });
    try {
      render(
        <ToastProvider>
          <StoryViewer
            groups={[{ author: story.author, stories: [story], isMine: false }]}
            meId={5}
            onClose={() => undefined}
            onUpdateStory={onUpdate}
          />
        </ToastProvider>,
      );
      fireEvent.click(screen.getByLabelText(/Fire reaction/i));
      expect(onUpdate).toHaveBeenNthCalledWith(1, "optimistic_story_1", {
        reaction_counts: { heart: 0, laugh: 0, fire: 1, clap: 0, wow: 0, party: 0 },
        my_reaction: "fire",
      });

      await act(async () => {
        rejectPost?.(new Error("network down"));
      });
      await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(2));
      expect(onUpdate).toHaveBeenLastCalledWith("optimistic_story_1", {
        reaction_counts: { heart: 1, laugh: 0, fire: 0, clap: 0, wow: 0, party: 0 },
        my_reaction: "heart",
      });
      expect(await screen.findByText("Could not save your reaction.")).toBeInTheDocument();
    } finally {
      post.mockRestore();
    }
  });

  it("removes an existing reaction immediately when tapped again", async () => {
    const post = vi.spyOn(api, "post").mockImplementation(
      () => new Promise(() => undefined),
    );
    const onUpdate = vi.fn();
    const story = makeStory({
      public_id: "optimistic_story_2",
      reaction_counts: { heart: 2, laugh: 1, fire: 0, clap: 0, wow: 0, party: 0 },
      my_reaction: "heart",
    });
    try {
      render(
        <ToastProvider>
          <StoryViewer
            groups={[{ author: story.author, stories: [story], isMine: false }]}
            meId={5}
            onClose={() => undefined}
            onUpdateStory={onUpdate}
          />
        </ToastProvider>,
      );
      fireEvent.click(screen.getByLabelText(/Love reaction, 2/i));
      expect(onUpdate).toHaveBeenNthCalledWith(1, "optimistic_story_2", {
        reaction_counts: { heart: 1, laugh: 1, fire: 0, clap: 0, wow: 0, party: 0 },
        my_reaction: null,
      });
    } finally {
      post.mockRestore();
    }
  });
});

describe("StoryViewer autoplay", () => {
  it("automatically advances to the next story and closes after the last", async () => {
    vi.useFakeTimers();
    try {
      const first = makeStory({ public_id: "auto_story_1" });
      const second = makeStory({
        public_id: "auto_story_2",
        caption: "Second campus moment",
      });
      const onSeen = vi.fn();
      const onClose = vi.fn();
      render(
        <ToastProvider>
          <StoryViewer
            groups={[
              {
                author: first.author,
                stories: [first, second],
                isMine: false,
              },
            ]}
            meId={5}
            onClose={onClose}
            onSeen={onSeen}
          />
        </ToastProvider>,
      );
      expect(screen.getByText("Campus fest")).toBeInTheDocument();
      expect(onSeen).toHaveBeenCalledWith("auto_story_1");

      await act(async () => {
        vi.advanceTimersByTime(6_100);
      });
      expect(screen.getByText("Second campus moment")).toBeInTheDocument();
      expect(onSeen).toHaveBeenCalledWith("auto_story_2");
      expect(onClose).not.toHaveBeenCalled();

      await act(async () => {
        vi.advanceTimersByTime(6_100);
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("turns completed progress segments white and keeps the active segment lime", async () => {
    vi.useFakeTimers();
    try {
      const first = makeStory({ public_id: "progress_story_1" });
      const second = makeStory({
        public_id: "progress_story_2",
        caption: "Second campus moment",
      });
      render(
        <ToastProvider>
          <StoryViewer
            groups={[
              {
                author: first.author,
                stories: [first, second],
                isMine: false,
              },
            ]}
            meId={5}
            onClose={() => undefined}
            onSeen={() => undefined}
          />
        </ToastProvider>,
      );
      const tracks = () =>
        Array.from(document.querySelectorAll("[data-story-progress]"));
      expect(tracks().map((el) => el.getAttribute("data-story-progress"))).toEqual([
        "active",
        "upcoming",
      ]);
      expect(tracks()[0].firstElementChild?.className).toContain("bg-[#C9F56D]");

      await act(async () => {
        vi.advanceTimersByTime(6_100);
      });
      expect(tracks().map((el) => el.getAttribute("data-story-progress"))).toEqual([
        "complete",
        "active",
      ]);
      expect(tracks()[0].firstElementChild?.className).toContain("bg-white");
      expect(tracks()[1].firstElementChild?.className).toContain("bg-[#C9F56D]");
      expect(tracks()[1].firstElementChild?.className).not.toContain("bg-white");
    } finally {
      vi.useRealTimers();
    }
  });

  it("pauses autoplay while the viewer is held paused", async () => {
    vi.useFakeTimers();
    try {
      const story = makeStory({ public_id: "paused_story_1" });
      const next = makeStory({
        public_id: "paused_story_2",
        caption: "Second campus moment",
      });
      const onSeen = vi.fn();
      const onClose = vi.fn();
      render(
        <ToastProvider>
          <StoryViewer
            groups={[
              {
                author: story.author,
                stories: [story, next],
                isMine: false,
              },
            ]}
            meId={5}
            onClose={onClose}
            onSeen={onSeen}
          />
        </ToastProvider>,
      );
      fireEvent.click(screen.getByRole("button", { name: "Pause story" }));
      await act(async () => {
        vi.advanceTimersByTime(7_000);
      });
      expect(screen.getByText("Campus fest")).toBeInTheDocument();
      expect(onSeen).toHaveBeenCalledWith("paused_story_1");
      expect(onSeen).not.toHaveBeenCalledWith("paused_story_2");

      fireEvent.click(screen.getByRole("button", { name: "Resume story" }));
      await act(async () => {
        vi.advanceTimersByTime(6_100);
      });
      expect(screen.getByText("Second campus moment")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("StoryViewer profile photo privacy", () => {
  it("shows the viewer-scoped profile photo when permitted and falls back to initials otherwise", () => {
    const withPhoto = makeStory({
      author: {
        id: 10,
        name: "Aarav Sharma",
        class_label: "CSE · Section A",
        photo_url: "/api/section/10/photo",
      },
    });
    const first = render(
      <ToastProvider>
        <StoryViewer
          groups={[{ author: withPhoto.author, stories: [withPhoto], isMine: false }]}
          meId={5}
          onClose={() => undefined}
        />
      </ToastProvider>,
    );
    expect(document.querySelector('img[src="/api/section/10/photo"]')).not.toBeNull();
    first.unmount();

    const withoutPhoto = makeStory();
    render(
      <ToastProvider>
        <StoryViewer
          groups={[{ author: withoutPhoto.author, stories: [withoutPhoto], isMine: false }]}
          meId={5}
          onClose={() => undefined}
        />
      </ToastProvider>,
    );
    expect(document.querySelector('img[src="/api/section/10/photo"]')).toBeNull();
    expect(screen.getAllByText("AS").length).toBeGreaterThan(0);
  });
});

describe("StoryViewer web share feedback", () => {
  it("copies the story link and shows visible confirmation", async () => {
    const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    const originalShare = Object.getOwnPropertyDescriptor(navigator, "share");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: undefined,
    });
    try {
      const story = makeStory({ public_id: "share_story_1" });
      render(
        <ToastProvider>
          <StoryViewer
            groups={[{ author: story.author, stories: [story], isMine: false }]}
            meId={5}
            onClose={() => undefined}
          />
        </ToastProvider>,
      );
      const caption = screen.getByText("Campus fest");
      expect(caption.className).toContain("text-center");
      expect(caption.className).toContain("text-[15px]");
      fireEvent.click(screen.getByRole("button", { name: /Share story/i }));
      await waitFor(() =>
        expect(writeText).toHaveBeenCalledWith(
          `${window.location.origin}/stories/share_story_1`,
        ),
      );
      expect(await screen.findByText("Link copied")).toBeInTheDocument();
    } finally {
      if (originalClipboard) {
        Object.defineProperty(navigator, "clipboard", originalClipboard);
      } else {
        delete (navigator as unknown as { clipboard?: unknown }).clipboard;
      }
      if (originalShare) {
        Object.defineProperty(navigator, "share", originalShare);
      } else {
        delete (navigator as unknown as { share?: unknown }).share;
      }
    }
  });
});
