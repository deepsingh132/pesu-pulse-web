import {
  ArrowLeft,
  Briefcase,
  Check,
  CheckCheck,
  Clock3,
  Code2,
  Compass,
  Gamepad2,
  GraduationCap,
  LogOut,
  Music,
  Palette,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  ChatWallpaper,
  DEFAULT_CHAT_WALLPAPER,
} from "../components/ChatWallpaper";
import {
  ChatGif,
  ChatGifButton,
  isDirectGifUrl,
} from "../components/ChatGif";
import { ChatEmojiPicker } from "../components/EmojiPicker";
import {
  QuotedChatReply,
  ReplyComposerBar,
  ReplyHoverButton,
  SwipeToReply,
} from "../components/ChatReply";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Skeleton,
  cx,
} from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { initials, relativeTime } from "../lib/format";
import type {
  ChatMessage,
  ChatReceipt,
  ChatReplyPreview,
  ChatWallpaper as ChatWallpaperConfig,
  Club,
  ClubDetail,
  ClubListPayload,
  ClubMember,
  ClubTopic,
} from "../lib/types";
import { useApi } from "../lib/useApi";
import { useDocumentVisible } from "../lib/useDocumentVisible";

const POLL_MS = 3000;

const FALLBACK_TOPICS: ClubTopic[] = [
  { key: "tech", label: "Tech" },
  { key: "cybersecurity", label: "Cybersecurity" },
  { key: "sports", label: "Sports" },
  { key: "music", label: "Music" },
  { key: "academics", label: "Academics" },
  { key: "career", label: "Career" },
  { key: "gaming", label: "Gaming" },
  { key: "design", label: "Design" },
  { key: "other", label: "Other" },
];

const TOPIC_STYLE: Record<
  string,
  { icon: LucideIcon; text: string; bg: string; border: string }
> = {
  tech: {
    icon: Code2,
    text: "text-sky",
    bg: "bg-sky/10",
    border: "border-sky/25",
  },
  cybersecurity: {
    icon: ShieldCheck,
    text: "text-danger",
    bg: "bg-danger/10",
    border: "border-danger/25",
  },
  sports: {
    icon: Trophy,
    text: "text-lime",
    bg: "bg-lime/10",
    border: "border-lime/25",
  },
  music: {
    icon: Music,
    text: "text-amber",
    bg: "bg-amber/10",
    border: "border-amber/25",
  },
  academics: {
    icon: GraduationCap,
    text: "text-sky",
    bg: "bg-sky/10",
    border: "border-sky/25",
  },
  career: {
    icon: Briefcase,
    text: "text-lime",
    bg: "bg-lime/10",
    border: "border-lime/25",
  },
  gaming: {
    icon: Gamepad2,
    text: "text-danger",
    bg: "bg-danger/10",
    border: "border-danger/25",
  },
  design: {
    icon: Palette,
    text: "text-amber",
    bg: "bg-amber/10",
    border: "border-amber/25",
  },
  other: {
    icon: Sparkles,
    text: "text-muted",
    bg: "bg-elevated",
    border: "border-line",
  },
};

function topicStyle(topic: string) {
  return TOPIC_STYLE[topic] ?? TOPIC_STYLE.other;
}

function TopicMark({ topic, size = "md" }: { topic: string; size?: "sm" | "md" }) {
  const style = topicStyle(topic);
  const Icon = style.icon;
  return (
    <span
      className={cx(
        "grid shrink-0 place-items-center rounded-xl border",
        style.text,
        style.bg,
        style.border,
        size === "sm" ? "size-8" : "size-11",
      )}
    >
      <Icon className={size === "sm" ? "size-4" : "size-5"} />
    </span>
  );
}

function Avatar({ photo, name }: { photo: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className="size-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-elevated text-[10px] font-semibold text-ink">
      {initials(name)}
    </span>
  );
}

function mergeMessages(prev: ChatMessage[], batch: ChatMessage[]): ChatMessage[] {
  const updates = new Map(batch.map((message) => [message.id, message]));
  const seen = new Set(prev.map((message) => message.id));
  return [
    ...prev.map((message) =>
      updates.has(message.id) ? { ...message, ...updates.get(message.id) } : message,
    ),
    ...batch.filter((message) => !seen.has(message.id)),
  ];
}

function applyDeletions(
  messages: ChatMessage[],
  deletions: Array<{ id: number }> | undefined,
): ChatMessage[] {
  if (!deletions?.length) return messages;
  const ids = new Set(deletions.map((item) => item.id));
  return messages.map((message) => {
    const ownsDeletion = ids.has(message.id);
    const quoteDeletion = ids.has(message.reply_to?.id ?? -1);
    if (!ownsDeletion && !quoteDeletion) return message;
    return {
      ...message,
      ...(ownsDeletion
        ? { deleted: true, body: "", reply_to: null }
        : {}),
      ...(quoteDeletion && message.reply_to
        ? {
            reply_to: {
              ...message.reply_to,
              deleted: true,
              body: "",
            },
          }
        : {}),
    };
  });
}

function applyReceipts(
  messages: ChatMessage[],
  receipts: ChatReceipt[] | undefined,
): ChatMessage[] {
  if (!receipts?.length) return messages;
  const byId = new Map(receipts.map((receipt) => [receipt.message_id, receipt]));
  return messages.map((message) => {
    const receipt = byId.get(message.id);
    if (!receipt) return message;
    return {
      ...message,
      receipt: receipt.state,
      read_count: receipt.read_count,
      delivered_count: receipt.delivered_count,
    };
  });
}

function MessageTicks({ message }: { message: ChatMessage }) {
  if (!message.is_mine) return null;
  const state = message.receipt ?? "sent";
  const readCount = message.read_count ?? 0;
  const deliveredCount = message.delivered_count ?? 0;
  const title =
    state === "read"
      ? `Read by ${readCount} ${readCount === 1 ? "person" : "people"}`
      : state === "delivered"
        ? `Delivered to ${deliveredCount} ${
            deliveredCount === 1 ? "person" : "people"
          }`
        : state === "sending"
          ? "Sending"
          : "Sent";

  if (state === "sending") {
    return (
      <span role="img" aria-label={title} title={title}>
        <Clock3 className="size-3 text-on-primary/45" />
      </span>
    );
  }
  if (state === "sent") {
    return (
      <span role="img" aria-label={title} title={title}>
        <Check className="size-3 text-on-primary/55" />
      </span>
    );
  }
  if (state === "delivered") {
    return (
      <span role="img" aria-label={title} title={title}>
        <CheckCheck className="size-3 text-on-primary/55" />
      </span>
    );
  }
  return (
    <span role="img" aria-label={title} title={title}>
      <CheckCheck className="size-3 text-[#075985] drop-shadow-[0_0_3px_rgba(124,199,255,0.9)]" />
    </span>
  );
}

export function ClubsPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const { data, loading, refetch } = useApi<ClubListPayload>("/clubs", {
    pollMs: 30_000,
  });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("all");
  const [joining, setJoining] = useState<number | null>(null);

  useEffect(() => {
    const clubParam = params.get("club");
    if (!clubParam) return;
    const id = Number(clubParam);
    if (Number.isFinite(id)) setSelectedId(id);
    const next = new URLSearchParams(params);
    next.delete("club");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const topics = data?.topics?.length ? data.topics : FALLBACK_TOPICS;
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const clubs = data?.clubs ?? [];
    return clubs.filter((club) => {
      if (topic !== "all" && club.topic !== topic) return false;
      if (!needle) return true;
      return `${club.name} ${club.description} ${club.topic_label}`
        .toLowerCase()
        .includes(needle);
    });
  }, [data, query, topic]);
  const joined = visible.filter((club) => club.joined);
  const discover = visible.filter((club) => !club.joined);

  async function joinClub(club: Club) {
    setJoining(club.id);
    try {
      await api.post(`/clubs/${club.id}/join`);
      await refetch(true);
      setSelectedId(club.id);
      toast.push(`Joined ${club.name}`, "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not join this club",
        "error",
      );
    } finally {
      setJoining(null);
    }
  }

  if (createOpen) {
    return (
      <CreateClubPage
        topics={topics}
        onClose={() => setCreateOpen(false)}
        onCreated={async (id) => {
          setCreateOpen(false);
          await refetch(true);
          setSelectedId(id);
        }}
      />
    );
  }

  if (selectedId !== null) {
    return (
      <div className="space-y-4">
        <ClubRoom
          clubId={selectedId}
          onBack={() => setSelectedId(null)}
          onChanged={() => void refetch(true)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-dim">
            Student communities
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Compass className="size-6 text-lime" />
            E-Clubs
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Topic-led clubs for tech, cybersecurity, sports, music and everything
            in between. Join a room, meet your people and keep the conversation
            going.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Create club
          </Button>
        </div>
      </header>

      <Card className="p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-dim" />
            <input
              aria-label="Search clubs, topics or ideas"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search clubs, topics or ideas…"
              className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-3 text-sm text-ink outline-none placeholder:text-dim focus:border-lime/60"
            />
          </div>
          <div className="flex gap-1 overflow-x-auto pb-1 lg:pb-0">
            <TopicChip
              active={topic === "all"}
              label="All"
              onClick={() => setTopic("all")}
            />
            {topics.map((item) => (
              <TopicChip
                key={item.key}
                active={topic === item.key}
                label={item.label}
                onClick={() => setTopic(item.key)}
              />
            ))}
          </div>
        </div>
      </Card>

      {loading && !data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            title={query || topic !== "all" ? "No clubs match" : "No clubs yet"}
            body={
              query || topic !== "all"
                ? "Try a different topic or search term."
                : "Start the first E-Club for something you care about."
            }
            action={
              !query && topic === "all" ? (
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="size-4" />
                  Create the first club
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-7">
          {joined.length > 0 ? (
            <ClubSection
              title="Your clubs"
              subtitle="Rooms you already belong to"
              clubs={joined}
              joining={joining}
              onOpen={setSelectedId}
              onJoin={joinClub}
            />
          ) : null}
          <ClubSection
            title={joined.length > 0 ? "Discover more" : "Discover clubs"}
            subtitle="Public clubs open to approved PESU Pulse students"
            clubs={discover}
            joining={joining}
            onOpen={setSelectedId}
            onJoin={joinClub}
            createTile
            onCreate={() => setCreateOpen(true)}
          />
        </div>
      )}

      <p className="pb-1 text-[11px] leading-relaxed text-dim">
        E-Clubs are public to approved students. Be kind, stay on topic, and
        report anything that breaks the classroom code of conduct.
      </p>

    </div>
  );
}

function TopicChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition",
        active
          ? "border-lime/40 bg-lime/10 text-lime"
          : "border-line bg-elevated/60 text-muted hover:text-ink",
      )}
    >
      {label}
    </button>
  );
}

function ClubSection({
  title,
  subtitle,
  clubs,
  joining,
  onOpen,
  onJoin,
  createTile = false,
  onCreate,
}: {
  title: string;
  subtitle: string;
  clubs: Club[];
  joining: number | null;
  onOpen: (id: number) => void;
  onJoin: (club: Club) => void;
  createTile?: boolean;
  onCreate?: () => void;
}) {
  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <p className="text-[11px] text-dim">{subtitle}</p>
        </div>
        <span className="text-[10px] text-dim">
          {clubs.length} {clubs.length === 1 ? "club" : "clubs"}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {clubs.map((club) => (
          <ClubCard
            key={club.id}
            club={club}
            joining={joining === club.id}
            onOpen={() => onOpen(club.id)}
            onJoin={() => onJoin(club)}
          />
        ))}
        {createTile ? (
          <button
            type="button"
            onClick={onCreate}
            className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface/40 p-5 text-center transition hover:border-lime/40 hover:bg-lime/[0.03]"
          >
            <span className="grid size-11 place-items-center rounded-xl border border-lime/25 bg-lime/10 text-lime">
              <Plus className="size-5" />
            </span>
            <span className="text-sm font-medium text-ink">Start a club</span>
            <span className="max-w-[14rem] text-[11px] leading-relaxed text-dim">
              Pick a topic, name your room and invite people in.
            </span>
          </button>
        ) : null}
      </div>
    </section>
  );
}

function ClubCard({
  club,
  joining,
  onOpen,
  onJoin,
}: {
  club: Club;
  joining: boolean;
  onOpen: () => void;
  onJoin: () => void;
}) {
  return (
    <div
      className={cx(
        "group flex min-h-44 flex-col rounded-2xl border bg-surface p-4 transition",
        club.joined
          ? "border-lime/20 hover:border-lime/35"
          : "border-line hover:border-lime/25",
      )}
    >
      <div className="flex items-start gap-3">
        <TopicMark topic={club.topic} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={onOpen}
              className="min-w-0 text-left"
            >
              <p className="truncate text-sm font-semibold text-ink group-hover:text-ink">
                {club.name}
              </p>
              <p className="mt-0.5 text-[10px] uppercase tracking-wider text-dim">
                {club.topic_label}
              </p>
            </button>
            {club.unread > 0 ? (
              <span className="mt-0.5 min-w-4 rounded-full bg-lime px-1 text-center text-[9px] font-bold leading-4 text-on-primary">
                {club.unread}
              </span>
            ) : club.joined ? (
              <Badge tone="lime">joined</Badge>
            ) : null}
          </div>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 min-h-8 text-[11px] leading-relaxed text-muted">
        {club.description || "A new student club. Drop in and say hello."}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <span className="inline-flex items-center gap-1 text-[10px] text-dim">
          <Users className="size-3" />
          {club.member_count} {club.member_count === 1 ? "member" : "members"}
          {club.last_activity_at ? (
            <>
              <span className="text-line">·</span>
              {relativeTime(club.last_activity_at)}
            </>
          ) : null}
        </span>
        {club.joined ? (
          <Button size="sm" variant="secondary" onClick={onOpen}>
            Open
          </Button>
        ) : (
          <Button size="sm" onClick={onJoin} loading={joining}>
            Join
          </Button>
        )}
      </div>
    </div>
  );
}

function ClubRoom({
  clubId,
  onBack,
  onChanged,
}: {
  clubId: number;
  onBack: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<ClubDetail>(
    `/clubs/${clubId}`,
    { pollMs: 30_000 },
  );
  const [membersOpen, setMembersOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"leave" | "delete" | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  const club = data?.club;
  const style = club ? topicStyle(club.topic) : TOPIC_STYLE.other;
  const Icon = style.icon;

  async function join() {
    setBusy(true);
    try {
      await api.post(`/clubs/${clubId}/join`);
      await refetch(true);
      onChanged();
      toast.push("Joined the club", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not join this club",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function performAction() {
    if (!confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction === "delete") {
        await api.del(`/clubs/${clubId}`);
      } else {
        await api.del(`/clubs/${clubId}/leave`);
      }
      setConfirmAction(null);
      onChanged();
      onBack();
      toast.push(
        confirmAction === "delete" ? "Club deleted" : "Left the club",
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not update the club",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (!data || !club) {
    return (
      <Card>
        <EmptyState
          title="Club not found"
          body={error ?? "This club may have been deleted."}
          action={
            <Button variant="secondary" onClick={onBack}>
              <ArrowLeft className="size-4" />
              Back to clubs
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <>
      <Card className="flex h-[36rem] min-h-[32rem] flex-col overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-line/70 px-4 py-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to E-Clubs"
            className="rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink"
          >
            <ArrowLeft className="size-4" />
          </button>
          <TopicMark topic={club.topic} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-semibold text-ink">
                {club.name}
              </h1>
              <Badge tone="muted">{club.topic_label}</Badge>
              {club.joined ? <Badge tone="lime">member</Badge> : null}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-dim">
              {club.member_count} {club.member_count === 1 ? "member" : "members"}
              {club.description ? ` · ${club.description}` : ""}
            </p>
          </div>
          {club.joined ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMembersOpen(true)}
              >
                <Users className="size-3.5" />
                Members
              </Button>
              {data.can_manage ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmAction("delete")}
                  className="text-danger hover:text-danger"
                >
                  <Trash2 className="size-3.5" />
                  Delete
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmAction("leave")}
                >
                  <LogOut className="size-3.5" />
                  Leave
                </Button>
              )}
            </>
          ) : (
            <Button onClick={() => void join()} loading={busy}>
              <Plus className="size-4" />
              Join club
            </Button>
          )}
        </div>

        {club.joined && club.thread_id ? (
          <ClubChat
            threadId={club.thread_id}
            clubName={club.name}
            onActivity={onChanged}
          />
        ) : (
          <div className="p-8">
            <div
              className={cx(
                "mx-auto flex max-w-md flex-col items-center text-center",
              )}
            >
              <span
                className={cx(
                  "grid size-16 place-items-center rounded-2xl border",
                  style.text,
                  style.bg,
                  style.border,
                )}
              >
                <Icon className="size-8" />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-ink">
                {club.name}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {club.description || "A student-run room for this topic."}
              </p>
              <p className="mt-2 text-[11px] text-dim">
                Join to see the members and open the club chat.
              </p>
              <Button className="mt-4" onClick={() => void join()} loading={busy}>
                <Plus className="size-4" />
                Join {club.name}
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Modal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        title={`${club.name} members`}
        subtitle={`${club.member_count} ${
          club.member_count === 1 ? "student" : "students"
        } in this club`}
      >
        <div className="-mx-2 max-h-[26rem] overflow-y-auto">
          {(data.members ?? []).map((member) => (
            <MemberRow key={member.id} member={member} />
          ))}
        </div>
      </Modal>

      <Modal
        open={confirmAction !== null}
        onClose={() => {
          if (!busy) setConfirmAction(null);
        }}
        title={
          confirmAction === "delete" ? "Delete this club?" : "Leave this club?"
        }
        subtitle={
          confirmAction === "delete"
            ? "The club, its members and every message will be removed."
            : "You can join this public club again later."
        }
      >
        <p className="text-sm text-muted">
          {confirmAction === "delete"
            ? `Delete ${club.name}? This cannot be undone.`
            : `Leave ${club.name}? You will stop receiving its messages.`}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => setConfirmAction(null)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            variant={confirmAction === "delete" ? "danger" : "secondary"}
            onClick={() => void performAction()}
            loading={busy}
          >
            {confirmAction === "delete" ? (
              <Trash2 className="size-3.5" />
            ) : (
              <LogOut className="size-3.5" />
            )}
            {confirmAction === "delete" ? "Delete club" : "Leave"}
          </Button>
        </div>
      </Modal>
    </>
  );
}

function MemberRow({ member }: { member: ClubMember }) {
  return (
    <div className="flex items-center gap-3 rounded-lg px-2 py-2">
      <Avatar photo={member.photo} name={member.name} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm text-ink">
          <span className="truncate">{member.name}</span>
          {member.role === "owner" ? (
            <span className="rounded bg-lime/10 px-1 text-[9px] uppercase tracking-wider text-lime">
              owner
            </span>
          ) : null}
        </p>
        <p className="truncate text-[11px] text-dim">
          {member.srn || "PESU Pulse member"}
        </p>
      </div>
      <span
        role="img"
        aria-label={member.online ? "Online" : "Offline"}
        className={cx(
          "size-1.5 shrink-0 rounded-full",
          member.online ? "bg-lime" : "bg-line",
        )}
        title={member.online ? "Online" : "Offline"}
      />
    </div>
  );
}

function ClubChat({
  threadId,
  clubName,
  onActivity,
}: {
  threadId: number;
  clubName: string;
  onActivity: () => void;
}) {
  const toast = useToast();
  const visible = useDocumentVisible();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ChatReplyPreview | null>(null);
  const [flashId, setFlashId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState<string[]>([]);
  const { data: wallpaperData } = useApi<ChatWallpaperConfig>("/chat/wallpaper");
  const wallpaper = wallpaperData ?? DEFAULT_CHAT_WALLPAPER;
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastIdRef = useRef(0);
  const lastTypingSent = useRef(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let timer: number | undefined;
    setMessages([]);
    setTyping([]);
    setReplyTo(null);
    lastIdRef.current = 0;

    async function pull(first = false) {
      if (inFlight || cancelled) return;
      inFlight = true;
      try {
        const response = await api.get<{
          messages: ChatMessage[];
          typing: string[];
          receipts?: ChatReceipt[];
          deletions?: Array<{ id: number }>;
        }>(
          `/chat/threads/${threadId}/messages?after_id=${
            first ? 0 : lastIdRef.current
          }&limit=200`,
        );
        if (cancelled) return;
        setTyping(response.typing ?? []);
        const batch = response.messages ?? [];
        if (
          batch.length > 0 ||
          response.receipts?.length ||
          response.deletions?.length
        ) {
          if (batch.length > 0) {
            lastIdRef.current = Math.max(
              lastIdRef.current,
              ...batch.map((message) => message.id),
            );
            requestAnimationFrame(() =>
              bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
            );
          }
          setMessages((prev) =>
            applyDeletions(
              applyReceipts(mergeMessages(prev, batch), response.receipts),
              response.deletions,
            ),
          );
        }
        void api.post(`/chat/threads/${threadId}/read`).catch(() => undefined);
      } catch {
        /* keep the last good state */
      } finally {
        inFlight = false;
      }
    }

    if (!visible) {
      return () => {
        cancelled = true;
      };
    }
    void pull(true).then(() => {
      if (!cancelled) {
        timer = window.setInterval(() => void pull(false), POLL_MS);
      }
    });
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [threadId, visible]);

  function startReply(message: ChatMessage) {
    if (message.id < 1 || message.deleted) return;
    setReplyTo({
      id: message.id,
      body: message.body,
      kind: message.kind,
      deleted: false,
      author_id: message.author_id,
      author_name: message.is_mine ? "You" : message.author_name,
      is_mine: message.is_mine,
    });
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function jumpToMessage(id: number) {
    const node = document.getElementById(`club-message-${id}`);
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlashId(id);
    window.setTimeout(() => {
      setFlashId((current) => (current === id ? null : current));
    }, 1500);
  }

  async function deliver(
    bodyText: string,
    kind: "text" | "gif",
  ): Promise<boolean> {
    const body = bodyText.trim();
    if (!body || sending) return false;
    const resolvedKind =
      kind === "text" && isDirectGifUrl(body) ? "gif" : kind;
    const replyingTo = replyTo;
    setSending(true);
    const optimistic: ChatMessage = {
      id: -Date.now(),
      body,
      kind: resolvedKind,
      deleted: false,
      author_id: -1,
      author_name: "You",
      created_at: new Date().toISOString(),
      is_mine: true,
      reply_to: replyingTo,
      receipt: "sending",
    };
    setMessages((prev) => [...prev, optimistic]);
    if (kind === "text") setDraft("");
    setReplyTo(null);
    try {
      const saved = await api.post<ChatMessage>(
        `/chat/threads/${threadId}/messages`,
        { body, kind: resolvedKind, reply_to_id: replyingTo?.id ?? null },
      );
      setMessages((prev) =>
        mergeMessages(
          prev.filter((message) => message.id !== optimistic.id),
          [saved],
        ),
      );
      lastIdRef.current = Math.max(lastIdRef.current, saved.id);
      onActivity();
      return true;
    } catch (err) {
      setMessages((prev) =>
        prev.filter((message) => message.id !== optimistic.id),
      );
      if (kind === "text") setDraft(body);
      setReplyTo(replyingTo);
      toast.push(
        err instanceof ApiError ? err.message : "Could not send",
        "error",
      );
      return false;
    } finally {
      setSending(false);
    }
  }

  function send() {
    void deliver(draft, "text");
  }

  async function sendGif(url: string): Promise<boolean> {
    return deliver(url, "gif");
  }

  function canDeleteMessage(message: ChatMessage): boolean {
    if (!message.is_mine || message.deleted || message.id < 1) return false;
    if (!message.created_at) return false;
    return (
      now - new Date(message.created_at).getTime() <
      24 * 60 * 60 * 1000
    );
  }

  async function removeMessage() {
    if (!deleteTarget) return;
    setDeletingMessage(true);
    try {
      await api.del(
        `/chat/threads/${threadId}/messages/${deleteTarget.id}`,
      );
      setMessages((prev) =>
        prev.map((message) => {
          if (message.id === deleteTarget.id) {
            return {
              ...message,
              deleted: true,
              body: "",
              reply_to: null,
            };
          }
          if (message.reply_to?.id === deleteTarget.id) {
            return {
              ...message,
              reply_to: { ...message.reply_to, deleted: true, body: "" },
            };
          }
          return message;
        }),
      );
      if (replyTo?.id === deleteTarget.id) setReplyTo(null);
      setDeleteTarget(null);
      onActivity();
      toast.push("Message deleted", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not delete the message",
        "error",
      );
    } finally {
      setDeletingMessage(false);
    }
  }

  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <ChatWallpaper wallpaper={wallpaper} />
        <div className="relative z-10 h-full space-y-2 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-ink">
              Welcome to {clubName}
            </p>
            <p className="mt-1 text-[11px] text-dim">
              No messages yet. Say hi and start the conversation.
            </p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              id={`club-message-${message.id}`}
              className={cx(
                "flex items-end gap-2",
                message.is_mine ? "justify-end" : "justify-start",
              )}
            >
              {!message.is_mine ? (
                <Avatar
                  photo={message.author_photo ?? null}
                  name={message.author_name}
                />
              ) : null}
              <div className="group relative max-w-[78%]">
                {!message.deleted ? (
                  <ReplyHoverButton
                    mine={message.is_mine}
                    label={`Reply to ${
                      message.is_mine ? "your message" : message.author_name
                    }`}
                    onClick={() => startReply(message)}
                  />
                ) : null}
                <SwipeToReply
                  onReply={() => startReply(message)}
                  disabled={message.deleted}
                >
                  <div
                    className={cx(
                      "rounded-2xl px-3.5 py-2 transition-shadow",
                      message.is_mine
                        ? "rounded-br-md bg-lime text-on-primary"
                        : "rounded-bl-md border border-line bg-elevated text-ink",
                      flashId === message.id &&
                        "ring-2 ring-sky/60 ring-offset-2 ring-offset-base",
                    )}
                  >
                    {!message.is_mine ? (
                      <p className="mb-0.5 text-[10px] font-semibold text-lime">
                        {message.author_name}
                      </p>
                    ) : null}
                    {message.reply_to ? (
                      <QuotedChatReply
                        reply={message.reply_to}
                        mine={message.is_mine}
                        onJump={() => jumpToMessage(message.reply_to!.id)}
                      />
                    ) : null}
                    {message.deleted ? (
                      <p className="text-sm italic text-current/65">
                        This message was deleted
                      </p>
                    ) : message.kind === "gif" ? (
                      <ChatGif url={message.body} />
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-sm">
                        {message.body}
                      </p>
                    )}
                    <p
                      className={cx(
                        "mt-0.5 flex items-center justify-end gap-1 text-[9px]",
                        message.is_mine
                          ? "text-on-primary/60"
                          : "text-dim",
                      )}
                    >
                      <span>
                        {message.created_at
                          ? new Date(message.created_at).toLocaleTimeString(
                              "en-IN",
                              { hour: "2-digit", minute: "2-digit" },
                            )
                          : ""}
                      </span>
                      <MessageTicks message={message} />
                      {canDeleteMessage(message) ? (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(message)}
                          aria-label="Delete message"
                          title="Delete message"
                          className={cx(
                            "ml-0.5 flex size-6 items-center justify-center rounded transition",
                            message.is_mine
                              ? "text-on-primary/55 hover:bg-black/10 hover:text-on-primary"
                              : "text-dim hover:bg-elevated hover:text-danger",
                          )}
                        >
                          <Trash2 className="size-3" aria-hidden="true" />
                        </button>
                      ) : null}
                    </p>
                  </div>
                </SwipeToReply>
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
        </div>
      </div>

      {typing.length > 0 ? (
        <p className="px-4 pb-1 text-[11px] text-lime">
          {typing.join(", ")} {typing.length === 1 ? "is" : "are"} typing…
        </p>
      ) : null}

      <div className="border-t border-line/70">
        {replyTo ? (
          <ReplyComposerBar
            reply={replyTo}
            onCancel={() => {
              setReplyTo(null);
              window.requestAnimationFrame(() => textareaRef.current?.focus());
            }}
          />
        ) : null}
        <form
          className="flex items-end gap-2 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <ChatEmojiPicker
            value={draft}
            onChange={setDraft}
            textareaRef={textareaRef}
          />
          <ChatGifButton onSend={sendGif} disabled={sending} />
          <textarea
            ref={textareaRef}
            aria-label={`Message ${clubName}`}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (
                event.target.value.trim() &&
                Date.now() - lastTypingSent.current > 3000
              ) {
                lastTypingSent.current = Date.now();
                void api
                  .post(`/chat/threads/${threadId}/typing`)
                  .catch(() => undefined);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && replyTo) {
                event.preventDefault();
                setReplyTo(null);
                return;
              }
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder={`Message ${clubName}…`}
            className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-line bg-elevated px-3 py-2.5 text-sm text-ink placeholder:text-dim focus:outline-none focus:ring-1 focus:ring-lime/40"
          />
          <Button type="submit" loading={sending} disabled={!draft.trim()}>
            <Send className="size-3.5" />
          </Button>
        </form>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deletingMessage) setDeleteTarget(null);
        }}
        title="Delete this message?"
        subtitle="This removes the message for everyone in the club."
      >
        <p className="text-sm text-muted">
          You can delete your own messages for up to 24 hours after sending
          them. This action cannot be undone.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => setDeleteTarget(null)}
            disabled={deletingMessage}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => void removeMessage()}
            loading={deletingMessage}
          >
            <Trash2 className="size-3.5" /> Delete
          </Button>
        </div>
      </Modal>
    </>
  );
}

function CreateClubPage({
  topics,
  onClose,
  onCreated,
}: {
  topics: ClubTopic[];
  onClose: () => void;
  onCreated: (id: number) => void;
}) {
  const toast = useToast();
  const formRef = useRef<HTMLFormElement | null>(null);
  const [busy, setBusy] = useState(false);

  async function create() {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const topic = String(data.get("topic") ?? "tech");
    const description = String(data.get("description") ?? "").trim();
    if (name.length < 3) {
      toast.push("Club name needs at least 3 characters", "error");
      return;
    }
    setBusy(true);
    try {
      const created = await api.post<ClubDetail>("/clubs", {
        name,
        topic,
        description,
      });
      toast.push(`${created.club.name} created`, "success");
      onCreated(created.club.id);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not create the club",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex items-start gap-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to E-Clubs"
          className="mt-1 rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-dim">
            Student communities
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Plus className="size-6 text-lime" />
            Create an E-Club
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            A public room for a subject, hobby or idea. You will be the owner
            and can delete it later.
          </p>
        </div>
      </header>

      <Card className="mx-auto w-full max-w-2xl p-5">
        <form
          ref={formRef}
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <Field
            label="Club name"
            hint="3–60 characters, unique across E-Clubs."
          >
            <Input
              name="name"
              maxLength={60}
              placeholder="e.g. Cybersec Guild"
            />
          </Field>

          <div>
            <p className="mb-2 text-xs font-medium text-ink">Topic</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {topics.map((item) => {
                const style = topicStyle(item.key);
                const Icon = style.icon;
                return (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-elevated/50 px-2 py-2 text-left text-[11px] text-muted hover:text-ink has-[:checked]:border-lime/40 has-[:checked]:bg-lime/10 has-[:checked]:text-lime"
                  >
                    <input
                      type="radio"
                      name="topic"
                      value={item.key}
                      defaultChecked={item.key === "tech"}
                      className="sr-only"
                    />
                    <Icon className="size-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <Field
            label="Short description"
            hint="Optional — what happens in this club?"
          >
            <textarea
              name="description"
              maxLength={280}
              rows={3}
              placeholder="Weekly build nights, CTF practice, robotics…"
              className="w-full resize-none rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink placeholder:text-dim focus:border-lime/60 focus:outline-none"
            />
          </Field>

          <div className="flex justify-end gap-2 border-t border-line/60 pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              <Plus className="size-4" />
              Create club
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
