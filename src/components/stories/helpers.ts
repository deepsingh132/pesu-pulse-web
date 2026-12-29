import type { StoryAuthor, StoryItem, StoryReactionKey } from "../../lib/types";

export const STORY_DURATION_MS = 6000;
export const STORY_CAPTION_LIMIT = 160;
export const SEEN_STORAGE_KEY = "pulse.story-seen.v1";
/** System UI font stack used by Instagram stories (no bundled Inter here). */
export const STORY_FONT_FAMILY =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export const STORY_REACTIONS: {
  key: StoryReactionKey;
  emoji: string;
  label: string;
}[] = [
  { key: "heart", emoji: "❤️", label: "Love" },
  { key: "laugh", emoji: "😂", label: "Laugh" },
  { key: "fire", emoji: "🔥", label: "Fire" },
  { key: "clap", emoji: "👏", label: "Clap" },
  { key: "wow", emoji: "😮", label: "Wow" },
  { key: "party", emoji: "🎉", label: "Party" },
];

export const REPORT_REASON_LABELS: Record<string, string> = {
  spam: "Spam or repeated posts",
  harassment: "Harassment or bullying",
  private_info: "Private information or IDs",
  off_topic: "Not campus-related",
  other: "Something else",
};

export interface StoryAuthorGroup {
  author: StoryAuthor;
  stories: StoryItem[];
  isMine: boolean;
}

export function storyInitials(name: string): string {
  const parts = (name || "Student")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function isStoryLive(story: StoryItem, now = Date.now()): boolean {
  if (story.status !== "approved" || story.deleted_at) return false;
  if (!story.expires_at) return false;
  const expires = new Date(story.expires_at).getTime();
  return Number.isFinite(expires) && expires > now;
}

/** Group live stories into one bubble per author, newest story/author first. */
export function groupStories(
  stories: StoryItem[],
  meId: number | undefined,
  now = Date.now(),
): StoryAuthorGroup[] {
  const groups: StoryAuthorGroup[] = [];
  const byAuthor = new Map<number, StoryAuthorGroup>();
  for (const story of stories) {
    if (!isStoryLive(story, now) || story.media.length === 0) continue;
    const existing = byAuthor.get(story.author.id);
    if (existing) {
      existing.stories.push(story);
      continue;
    }
    const group: StoryAuthorGroup = {
      author: story.author,
      stories: [story],
      isMine: Boolean(meId && story.author.id === meId),
    };
    byAuthor.set(story.author.id, group);
    groups.push(group);
  }
  // Keep the viewer's own group first, then everyone else newest-first.
  return groups.sort((a, b) => Number(b.isMine) - Number(a.isMine));
}

export function activeMineStories(mine: StoryItem[]): StoryItem[] {
  return mine.filter((story) => isStoryLive(story));
}

export function pendingMineStory(mine: StoryItem[]): StoryItem | null {
  return mine.find((story) => story.status === "pending") ?? null;
}

export function latestRejected(mine: StoryItem[]): StoryItem | null {
  return mine.find((story) => story.status === "rejected") ?? null;
}

export function storyShareUrl(storyId: string): string {
  if (typeof window === "undefined") return `/stories/${storyId}`;
  return `${window.location.origin}/stories/${storyId}`;
}

export function storyTimeShort(value: string | null | undefined, now = Date.now()): string {
  if (!value) return "";
  const ms = new Date(value).getTime();
  if (!Number.isFinite(ms)) return "";
  const minutes = Math.max(0, Math.round((now - ms) / 60000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function storyTimeAgo(value: string | null | undefined, now = Date.now()): string {
  if (!value) return "";
  const ms = new Date(value).getTime();
  if (!Number.isFinite(ms)) return "";
  const minutes = Math.max(0, Math.round((now - ms) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

export function readSeenStories(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((value): value is string => typeof value === "string"),
    );
  } catch {
    return new Set();
  }
}

export function writeSeenStories(ids: Iterable<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify([...ids].slice(-300)));
  } catch {
    /* storage may be disabled */
  }
}

export function storyStatusLabel(story: StoryItem): string {
  switch (story.status) {
    case "pending":
      return "In review";
    case "approved":
      return "Live";
    case "rejected":
      return "Not approved";
    case "taken_down":
      return "Taken down";
    case "withdrawn":
      return "Withdrawn";
    case "expired":
      return "Ended";
    default:
      return story.status;
  }
}

export function storyAltText(story: StoryItem): string {
  const caption = story.caption?.trim();
  return caption
    ? `Campus story by ${story.author.name}: ${caption}`
    : `Campus story by ${story.author.name}`;
}

const COMPRESS_MAX_EDGE = 1600;

/**
 * Decode, rotate/resize and re-encode a picked photo as JPEG before upload.
 * Keeps campus Wi-Fi uploads small; the server still re-validates and strips
 * all metadata. Returns the original file if canvas decoding is unavailable.
 */
export async function prepareStoryImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    throw new Error("Use a JPEG, PNG or WebP photo.");
  }
  if (file.size <= 0) throw new Error("That file is empty.");
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") {
    return file;
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () =>
        reject(new Error("That photo could not be opened. Try a JPEG or PNG."));
      element.src = url;
    });
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error("That photo has no usable pixels.");
    const scale = Math.min(1, COMPRESS_MAX_EDGE / Math.max(width, height));
    const outW = Math.max(1, Math.round(width * scale));
    const outH = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, outW, outH);
    context.drawImage(image, 0, 0, outW, outH);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), "image/jpeg", 0.86),
    );
    if (!blob) return file;
    return new File([blob], "story.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}
