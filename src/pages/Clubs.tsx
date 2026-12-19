import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  Briefcase,
  Check,
  CheckCheck,
  ChevronRight,
  Clock3,
  Code2,
  Gamepad2,
  GraduationCap,
  Info,
  LogOut,
  MoreHorizontal,
  Music,
  Palette,
  Pencil,
  Pin,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { useSearchParams } from "react-router-dom";

import { useAuth } from "../context/Auth";

import {
  ChatWallpaper,
  DEFAULT_CHAT_WALLPAPER,
} from "../components/ChatWallpaper";
import {
  ChatGif,
  ChatGifButton,
  isDirectGifUrl,
} from "../components/ChatGif";
import { ChatText } from "../components/ChatText";
import { ClubIconPicker, getClubIcon } from "../components/ClubIcons";
import { ChatEmojiPicker } from "../components/EmojiPicker";
import { FormattedChatInput } from "../components/FormattedChatInput";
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
  ModalButton,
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

function ClubMark({
  topic,
  icon,
  size = "md",
}: {
  topic: string;
  icon?: string;
  size?: "sm" | "md";
}) {
  const style = topicStyle(topic);
  const Icon = getClubIcon(icon) ?? style.icon;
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
  const { data, loading, error, refetch } = useApi<ClubListPayload>("/clubs", {
    pollMs: 30_000,
  });
  const clubParam = params.get("club");
  const parsedClubId = clubParam === null ? Number.NaN : Number(clubParam);
  const selectedId =
    Number.isInteger(parsedClubId) && parsedClubId > 0 ? parsedClubId : null;
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("all");
  const [joining, setJoining] = useState<number | null>(null);
  const [requestsOpen, setRequestsOpen] = useState(false);

  function selectClub(id: number | null) {
    const next = new URLSearchParams(params);
    if (id === null) next.delete("club");
    else next.set("club", String(id));
    setParams(next, { replace: true });
  }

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
  const requests = visible.filter((club) => club.status !== "active");
  const joined = visible.filter((club) => club.status === "active" && club.joined);
  const discover = visible.filter((club) => club.status === "active" && !club.joined);

  async function joinClub(club: Club) {
    setJoining(club.id);
    try {
      await api.post(`/clubs/${club.id}/join`);
      await refetch(true);
      selectClub(club.id);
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
          selectClub(id);
        }}
      />
    );
  }

  if (selectedId !== null) {
    return (
      <div className="flex h-[calc(100dvh-10rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-0 flex-col overflow-hidden lg:h-[calc(100dvh-6.5rem)]">
        <div className="min-h-0 flex-1">
          <ClubRoom
            clubId={selectedId}
            onBack={() => selectClub(null)}
            onChanged={() => void refetch(true)}
          />
        </div>
        <p className="shrink-0 pt-2 text-[10px] leading-relaxed text-dim">
          Club rooms are public to approved students. Mute notifications or leave
          the club anytime.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-1">
      <header>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-lime sm:block">
              Student communities
            </p>
            <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink sm:text-[30px]">
              E-Clubs
            </h1>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            className="shrink-0"
          >
            <Plus className="size-4" />
            Create club
          </Button>
        </div>
        <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted sm:text-sm">
          Topic-led clubs for tech, cybersecurity, sports, music and everything in
          between.
        </p>
      </header>

      <div className="sm:rounded-2xl sm:border sm:border-line sm:bg-surface sm:p-4">
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dim" />
            <input
              aria-label="Search clubs, topics or ideas"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search clubs, topics or ideas…"
              className="w-full rounded-xl border border-line bg-elevated py-2.5 pl-9 pr-3 text-[13px] text-ink outline-none placeholder:text-dim focus:border-lime/60 sm:text-sm"
            />
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0">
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
      </div>

      {loading && !data ? (
        <div className="space-y-5">
          <Skeleton className="h-12 w-full" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        </div>
      ) : error && !data ? (
        <Card>
          <EmptyState
            title="Could not load E-Clubs"
            body={error}
            action={
              <Button variant="secondary" onClick={() => void refetch()}>
                Try again
              </Button>
            }
          />
        </Card>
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
        <div className="space-y-6">
          {requests.length > 0 ? (
            <>
              <RequestsBanner
                clubs={requests}
                open={requestsOpen}
                onToggle={() => setRequestsOpen((value) => !value)}
              />
              {requestsOpen ? (
                <ClubSection
                  title="Your requests"
                  subtitle="Waiting for a moderator to review"
                  clubs={requests}
                  joining={joining}
                  onOpen={selectClub}
                  onJoin={joinClub}
                  columns={2}
                />
              ) : null}
            </>
          ) : null}
          {joined.length > 0 ? (
            <ClubSection
              title="Your clubs"
              subtitle="Rooms you already belong to"
              clubs={joined}
              joining={joining}
              onOpen={selectClub}
              onJoin={joinClub}
              columns={2}
            />
          ) : null}
          <ClubSection
            title={joined.length > 0 ? "Discover more" : "Discover clubs"}
            subtitle="Public clubs open to approved PESU Pulse students"
            clubs={discover}
            joining={joining}
            onOpen={selectClub}
            onJoin={joinClub}
            columns={3}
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

function RequestsBanner({
  clubs,
  open,
  onToggle,
}: {
  clubs: Club[];
  open: boolean;
  onToggle: () => void;
}) {
  const names = clubs
    .slice(0, 3)
    .map((club) => club.name)
    .join(" · ");
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      title={open ? "Hide requests" : "View requests"}
      className="flex w-full items-center gap-3 rounded-xl border border-amber/30 bg-amber/[0.07] px-3 py-2.5 text-left transition hover:border-amber/50 hover:bg-amber/[0.1] sm:px-4"
    >
      <Clock3 className="size-4 shrink-0 text-amber" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium text-ink sm:text-[13px]">
          {clubs.length} club {clubs.length === 1 ? "request" : "requests"}{" "}
          awaiting moderator review
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-muted">
          {names}
          {clubs.length > 3 ? ` +${clubs.length - 3} more` : ""}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-amber">
        <span className="hidden sm:inline">
          {open ? "Hide requests" : "View requests"}
        </span>
        <ArrowRight className="size-3.5 sm:size-3" aria-hidden="true" />
      </span>
    </button>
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
      aria-pressed={active}
      className={cx(
        "shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition",
        active
          ? "border-lime/40 bg-lime/10 text-lime"
          : "border-line bg-elevated/60 text-muted hover:border-line hover:text-ink",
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
  columns,
  createTile = false,
  onCreate,
}: {
  title: string;
  subtitle: string;
  clubs: Club[];
  joining: number | null;
  onOpen: (id: number) => void;
  onJoin: (club: Club) => void;
  columns: 2 | 3;
  createTile?: boolean;
  onCreate?: () => void;
}) {
  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-tight text-ink sm:text-lg">
            {title}
          </h2>
          <p className="mt-0.5 text-[11px] text-dim">{subtitle}</p>
        </div>
        <span className="shrink-0 text-[11px] text-dim">
          {clubs.length} {clubs.length === 1 ? "club" : "clubs"}
        </span>
      </div>
      <div
        className={cx(
          "grid gap-3",
          columns === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-3",
        )}
      >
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
            className="flex min-h-44 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line bg-surface/40 p-5 text-center transition hover:border-lime/40 hover:bg-lime/[0.03]"
          >
            <span className="mb-1 grid size-10 place-items-center rounded-xl border border-lime/25 bg-lime/10 text-lime">
              <Plus className="size-5" />
            </span>
            <span className="text-sm font-semibold text-ink">
              Request a club
            </span>
            <span className="max-w-[15rem] text-[11px] leading-relaxed text-dim">
              Pick a topic and name your room. A moderator reviews it before it
              goes public.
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
  const isRequest = club.status !== "active";
  return (
    <div
      className={cx(
        "group flex min-h-44 flex-col rounded-2xl border bg-surface p-4 transition sm:p-5",
        isRequest
          ? "border-amber/25 hover:border-amber/40"
          : club.joined
            ? "border-lime/20 hover:border-lime/35"
            : "border-line hover:border-lime/30",
      )}
    >
      <div className="flex items-start gap-3">
        <ClubMark topic={club.topic} icon={club.icon} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <button
              type="button"
              onClick={onOpen}
              className="min-w-0 max-w-full text-left"
            >
              <span className="block truncate text-[15px] font-semibold leading-tight text-ink">
                {club.name}
              </span>
            </button>
            {isRequest ? (
              <Badge tone={club.status === "pending" ? "amber" : "danger"}>
                {club.status === "pending" ? "pending" : "declined"}
              </Badge>
            ) : club.is_feedback && club.unread === 0 ? (
              <Badge tone="sky">feedback</Badge>
            ) : club.unread > 0 ? (
              <span className="inline-flex min-w-[18px] shrink-0 items-center justify-center rounded-full bg-lime px-1.5 text-[10px] font-bold leading-[18px] text-on-primary">
                {club.unread}
              </span>
            ) : club.joined ? (
              <Badge tone="lime">Joined</Badge>
            ) : null}
          </div>
          <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-dim">
            {club.topic_label}
          </p>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 min-h-8 text-xs leading-relaxed text-muted">
        {club.description || "A new student club. Drop in and say hello."}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] text-dim">
          {isRequest ? (
            <>
              <Clock3 className="size-3 shrink-0" />
              {club.status === "pending" ? "Under review" : "Not approved"}
            </>
          ) : (
            <>
              <Users className="size-3 shrink-0" />
              <span className="truncate">
                {club.member_count}{" "}
                {club.member_count === 1 ? "member" : "members"}
                {club.muted ? (
                  <BellOff
                    className="ml-1 inline size-3 text-dim"
                    aria-label="Notifications muted"
                  />
                ) : null}
                {club.last_activity_at ? (
                  <>
                    {" "}
                    · {relativeTime(club.last_activity_at)}
                  </>
                ) : null}
              </span>
            </>
          )}
        </span>
        {isRequest ? (
          <Button size="sm" variant="secondary" onClick={onOpen}>
            View
          </Button>
        ) : club.joined ? (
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
  const { user } = useAuth();
  const { data, loading, error, refetch } = useApi<ClubDetail>(
    `/clubs/${clubId}`,
    { pollMs: 30_000 },
  );
  const [membersOpen, setMembersOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"leave" | "delete" | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [muteBusy, setMuteBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editIcon, setEditIcon] = useState("");
  const [editBusy, setEditBusy] = useState(false);

  const club = data?.club;
  const style = club ? topicStyle(club.topic) : TOPIC_STYLE.other;
  const DisplayIcon = getClubIcon(club?.icon) ?? style.icon;
  const clubStatus = club?.status ?? "active";
  const isActive = clubStatus === "active";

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
        confirmAction === "delete"
          ? isActive
            ? "Club deleted"
            : clubStatus === "pending"
              ? "Club request cancelled"
              : "Club request removed"
          : "Left the club",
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

  async function toggleMute() {
    if (!club || !club.joined) return;
    setMuteBusy(true);
    try {
      if (club.muted) {
        await api.del(`/clubs/${clubId}/mute`);
      } else {
        await api.post(`/clubs/${clubId}/mute`);
      }
      await refetch(true);
      onChanged();
      toast.push(
        club.muted
          ? "Notifications unmuted for this club"
          : "Muted this club",
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not update mute setting",
        "error",
      );
    } finally {
      setMuteBusy(false);
    }
  }

  function openEdit() {
    if (!club) return;
    setEditName(club.name);
    setEditDescription(club.description || "");
    setEditIcon(club.icon || "");
    setEditOpen(true);
  }

  async function saveEdit() {
    if (!club) return;
    const name = editName.trim();
    if (name.length < 3) {
      toast.push("Club name needs at least 3 characters", "error");
      return;
    }
    setEditBusy(true);
    try {
      await api.patch(`/clubs/${clubId}`, {
        name,
        description: editDescription.trim(),
        icon: editIcon,
      });
      await refetch(true);
      onChanged();
      setEditOpen(false);
      toast.push("Club updated", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not update the club",
        "error",
      );
    } finally {
      setEditBusy(false);
    }
  }

  function closeMenu(event: ReactMouseEvent<HTMLElement>) {
    event.currentTarget.closest("details")?.removeAttribute("open");
  }

  if (loading && !data) {
    return (
      <Card className="flex h-full min-h-0 flex-col gap-3 p-4">
        <Skeleton className="h-14 w-full shrink-0" />
        <Skeleton className="min-h-0 w-full flex-1" />
      </Card>
    );
  }

  if (!data || !club) {
    return (
      <Card className="flex h-full min-h-0 items-center justify-center">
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
      <Card className="flex h-full min-h-0 flex-col overflow-hidden p-0">
        <div className="shrink-0 border-b border-line/70">
          <div className="flex items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-5 sm:py-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to E-Clubs"
              className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-elevated text-muted transition hover:text-ink"
            >
              <ArrowLeft className="size-4" />
            </button>
            <span className="shrink-0 sm:hidden">
              <ClubMark topic={club.topic} icon={club.icon} size="sm" />
            </span>
            <span className="hidden shrink-0 sm:block">
              <ClubMark topic={club.topic} icon={club.icon} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                <h1 className="min-w-0 truncate text-[13px] font-semibold text-ink sm:text-base">
                  {club.name}
                </h1>
                <span className="hidden shrink-0 sm:block">
                  <Badge tone="muted">{club.topic_label}</Badge>
                </span>
                {club.is_feedback ? (
                  <Badge tone="sky" className="shrink-0">
                    feedback
                  </Badge>
                ) : null}
                {isActive && club.joined ? (
                  <Badge tone="lime" className="shrink-0">
                    member
                  </Badge>
                ) : null}
                {clubStatus === "pending" ? (
                  <Badge tone="amber" className="shrink-0">
                    pending approval
                  </Badge>
                ) : null}
                {clubStatus === "rejected" ? (
                  <Badge tone="danger" className="shrink-0">
                    declined
                  </Badge>
                ) : null}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-dim">
                {!isActive ? (
                  clubStatus === "pending"
                    ? "Waiting for moderator approval"
                    : club.status_reason || "Request declined"
                ) : (
                  <>
                    <span className="sm:hidden">
                      {club.member_count}{" "}
                      {club.member_count === 1 ? "member" : "members"} ·{" "}
                      {club.topic_label}
                    </span>
                    <span className="hidden sm:inline">
                      {club.member_count}{" "}
                      {club.member_count === 1 ? "member" : "members"}
                      {club.description ? ` · ${club.description}` : ""}
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="hidden shrink-0 items-center gap-2 md:flex">
              {isActive && club.joined && data.members_visible !== false ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setMembersOpen(true)}
                  className="gap-1.5"
                >
                  <Users className="size-3.5" />
                  Members
                </Button>
              ) : null}
              {data.can_edit ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={openEdit}
                  className="gap-1.5"
                >
                  <Pencil className="size-3.5" /> Edit
                </Button>
              ) : null}
              {!isActive ? (
                data.can_manage ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmAction("delete")}
                    className="gap-1.5 text-danger hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                    {clubStatus === "pending"
                      ? "Cancel request"
                      : "Delete request"}
                  </Button>
                ) : null
              ) : club.joined ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void toggleMute()}
                    loading={muteBusy}
                    aria-label={
                      club.muted
                        ? "Unmute notifications for this club"
                        : "Mute notifications for this club"
                    }
                    title={
                      club.muted
                        ? "Unmute notifications for this club"
                        : "Mute notifications for this club"
                    }
                    className="px-2.5"
                  >
                    {club.muted ? (
                      <BellOff className="size-3.5" />
                    ) : (
                      <Bell className="size-3.5" />
                    )}
                  </Button>
                  {data.can_manage && !club.is_feedback ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmAction("delete")}
                      aria-label="Delete club"
                      title="Delete club"
                      className="px-2.5 text-danger hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : !(data.can_manage && club.is_feedback) ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmAction("leave")}
                      aria-label="Leave club"
                      title="Leave club"
                      className="px-2.5"
                    >
                      <LogOut className="size-3.5" />
                    </Button>
                  ) : null}
                </>
              ) : (
                <Button onClick={() => void join()} loading={busy}>
                  <Plus className="size-4" />
                  Join club
                </Button>
              )}
            </div>

            <details className="relative shrink-0 md:hidden">
              <summary
                aria-label="More club actions"
                className="grid size-9 cursor-pointer list-none place-items-center rounded-lg border border-line bg-elevated text-muted transition hover:text-ink [&::-webkit-details-marker]:hidden"
              >
                <MoreHorizontal className="size-4" />
              </summary>
              <div className="absolute right-0 z-30 mt-1 w-52 rounded-xl border border-line bg-surface p-1.5 shadow-2xl">
                {isActive && club.joined && data.members_visible !== false ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start gap-2"
                    onClick={(event) => {
                      closeMenu(event);
                      setMembersOpen(true);
                    }}
                  >
                    <Users className="size-3.5" /> Members
                  </Button>
                ) : null}
                {data.can_edit ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start gap-2"
                    onClick={(event) => {
                      closeMenu(event);
                      openEdit();
                    }}
                  >
                    <Pencil className="size-3.5" /> Edit club
                  </Button>
                ) : null}
                {!isActive ? (
                  data.can_manage ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start gap-2 text-danger hover:text-danger"
                      onClick={(event) => {
                        closeMenu(event);
                        setConfirmAction("delete");
                      }}
                    >
                      <Trash2 className="size-3.5" />
                      {clubStatus === "pending"
                        ? "Cancel request"
                        : "Delete request"}
                    </Button>
                  ) : null
                ) : club.joined ? (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start gap-2"
                      onClick={(event) => {
                        closeMenu(event);
                        void toggleMute();
                      }}
                      loading={muteBusy}
                    >
                      {club.muted ? (
                        <BellOff className="size-3.5" />
                      ) : (
                        <Bell className="size-3.5" />
                      )}
                      {club.muted ? "Unmute notifications" : "Mute notifications"}
                    </Button>
                    {data.can_manage && !club.is_feedback ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start gap-2 text-danger hover:text-danger"
                        onClick={(event) => {
                          closeMenu(event);
                          setConfirmAction("delete");
                        }}
                      >
                        <Trash2 className="size-3.5" /> Delete club
                      </Button>
                    ) : !(data.can_manage && club.is_feedback) ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start gap-2"
                        onClick={(event) => {
                          closeMenu(event);
                          setConfirmAction("leave");
                        }}
                      >
                        <LogOut className="size-3.5" /> Leave club
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <Button
                    size="sm"
                    className="w-full justify-start gap-2"
                    onClick={(event) => {
                      closeMenu(event);
                      void join();
                    }}
                    loading={busy}
                  >
                    <Plus className="size-4" /> Join club
                  </Button>
                )}
              </div>
            </details>
          </div>

          <div className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden">
            {isActive && club.joined && data.members_visible !== false ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setMembersOpen(true)}
                className="shrink-0 gap-1 px-2.5 py-1.5"
              >
                <Users className="size-3.5" />
                Members · {club.member_count}
              </Button>
            ) : null}
            {data.can_edit ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={openEdit}
                className="shrink-0 gap-1 px-2.5 py-1.5"
              >
                <Pencil className="size-3.5" /> Edit
              </Button>
            ) : null}
            {!isActive ? (
              data.can_manage ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmAction("delete")}
                  className="shrink-0 gap-1 px-2.5 py-1.5 text-danger hover:text-danger"
                >
                  <Trash2 className="size-3.5" />
                  {clubStatus === "pending"
                    ? "Cancel request"
                    : "Delete request"}
                </Button>
              ) : null
            ) : club.joined ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void toggleMute()}
                  loading={muteBusy}
                  className="shrink-0 gap-1 px-2.5 py-1.5"
                >
                  {club.muted ? (
                    <BellOff className="size-3.5" />
                  ) : (
                    <Bell className="size-3.5" />
                  )}
                  {club.muted ? "Muted" : "Mute"}
                </Button>
                {data.can_manage && !club.is_feedback ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmAction("delete")}
                    aria-label="Delete club"
                    title="Delete club"
                    className="shrink-0 gap-1 px-2.5 py-1.5 text-danger hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                ) : !(data.can_manage && club.is_feedback) ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmAction("leave")}
                    className="shrink-0 gap-1 px-2.5 py-1.5"
                  >
                    <LogOut className="size-3.5" /> Leave
                  </Button>
                ) : null}
              </>
            ) : (
              <Button
                size="sm"
                onClick={() => void join()}
                loading={busy}
                className="shrink-0 gap-1 px-2.5 py-1.5"
              >
                <Plus className="size-4" /> Join club
              </Button>
            )}
          </div>
        </div>

        {!isActive ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="mx-auto flex max-w-md flex-col items-center text-center">
              <span
                className={cx(
                  "grid size-16 place-items-center rounded-2xl border",
                  style.text,
                  style.bg,
                  style.border,
                )}
              >
                <DisplayIcon className="size-8" />
              </span>
              <Badge
                tone={clubStatus === "pending" ? "amber" : "danger"}
                className="mt-4"
              >
                {clubStatus === "pending"
                  ? "Waiting for moderator approval"
                  : "Request declined"}
              </Badge>
              <h2 className="mt-3 text-lg font-semibold text-ink">
                {club.name}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {clubStatus === "pending"
                  ? "Your request has been sent to the moderators. It won't be visible to other students or open for chat until a moderator or admin approves it."
                  : club.status_reason ||
                    "A moderator declined this request. You can delete it and submit a new one."}
              </p>
              {clubStatus === "pending" ? (
                <p className="mt-2 text-[11px] text-dim">
                  You can keep this page open — it updates as soon as a moderator
                  reviews it.
                </p>
              ) : null}
            </div>
          </div>
        ) : club.joined && club.thread_id ? (
          <ClubChat
            clubId={club.id}
            threadId={club.thread_id}
            clubName={club.name}
            canPin={data.can_manage}
            onActivity={onChanged}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center p-8">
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
                <DisplayIcon className="size-8" />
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
        open={editOpen}
        onClose={() => {
          if (!editBusy) setEditOpen(false);
        }}
        title="Edit club"
        subtitle={club.name}
        icon={Pencil}
        tone="lime"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setEditOpen(false)}
              disabled={editBusy}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="primary"
              onClick={() => void saveEdit()}
              loading={editBusy}
              disabled={editName.trim().length < 3}
            >
              <Check className="size-3.5" aria-hidden="true" /> Save changes
            </ModalButton>
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-medium leading-[14px] text-muted">
              Club name
            </span>
            <input
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
              maxLength={60}
              placeholder="Club name"
              className="h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/60"
            />
            <span className="text-[10px] leading-[14px] text-dim">
              3–60 characters, unique across E-Clubs.
            </span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-medium leading-[14px] text-muted">
              Description
            </span>
            <textarea
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
              rows={3}
              maxLength={280}
              placeholder="Short description"
              className="min-h-[70px] w-full resize-none rounded-[8px] border border-line bg-elevated px-3 py-2 text-[12px] leading-5 text-ink outline-none placeholder:text-dim focus:border-lime/60"
            />
            <span className="text-[10px] leading-[14px] text-dim">
              Optional — what happens in this club?
            </span>
          </label>
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
              Club icon
            </p>
            <ClubIconPicker value={editIcon} onChange={setEditIcon} />
          </div>
        </div>
      </Modal>

      <Modal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        title={`${club.name} members`}
        subtitle={`${club.member_count} ${
          club.member_count === 1 ? "student" : "students"
        } in this club`}
        icon={Users}
        tone="sky"
        footer={
          <ModalButton variant="secondary" onClick={() => setMembersOpen(false)}>
            Close
          </ModalButton>
        }
      >
        {(data.members ?? []).length ? (
          <div className="max-h-[290px] overflow-y-auto pr-0.5">
            {(data.members ?? []).map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                isMe={member.id === user?.id}
              />
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-[11px] text-muted">
            No members to show yet.
          </p>
        )}
      </Modal>

      <Modal
        open={confirmAction !== null}
        onClose={() => {
          if (!busy) setConfirmAction(null);
        }}
        title={
          confirmAction === "delete"
            ? !isActive
              ? clubStatus === "pending"
                ? "Cancel this club request?"
                : "Delete this club request?"
              : "Delete this club?"
            : "Leave this club?"
        }
        subtitle={
          confirmAction === "delete"
            ? !isActive
              ? "The request will be removed from moderator review."
              : "The club, its members and every message will be removed."
            : "You can join this public club again later."
        }
        icon={confirmAction === "delete" ? Trash2 : LogOut}
        tone={confirmAction === "delete" ? "danger" : "amber"}
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setConfirmAction(null)}
              disabled={busy}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant={confirmAction === "delete" ? "danger" : "secondary"}
              onClick={() => void performAction()}
              loading={busy}
            >
              {confirmAction === "delete" ? (
                <Trash2 className="size-3.5" aria-hidden="true" />
              ) : (
                <LogOut className="size-3.5" aria-hidden="true" />
              )}
              {confirmAction === "delete"
                ? !isActive
                  ? clubStatus === "pending"
                    ? "Cancel request"
                    : "Delete request"
                  : "Delete club"
                : "Leave"}
            </ModalButton>
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5 rounded-[10px] border border-line bg-elevated px-3 py-2.5">
            <span
              className={cx(
                "flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-line bg-surface",
                confirmAction === "delete" ? "text-danger" : "text-amber",
              )}
            >
              <DisplayIcon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold leading-4 text-ink">
                {club.name}
              </p>
              <p className="mt-0.5 truncate text-[10px] leading-[14px] text-dim">
                {club.member_count}{" "}
                {club.member_count === 1 ? "member" : "members"} · Public club
                room
              </p>
            </div>
          </div>
          {confirmAction === "delete" ? (
            !isActive ? (
              <p className="text-[11px] leading-[1.5] text-muted">
                {clubStatus === "pending"
                  ? `${club.name} will no longer be considered for approval.`
                  : `${club.name} will be removed from moderator review.`}
              </p>
            ) : (
              <>
                <div className="flex items-start gap-2 rounded-[10px] border border-danger/30 bg-danger/[0.05] px-3 py-2.5">
                  <TriangleAlert
                    className="mt-px size-3.5 shrink-0 text-danger"
                    aria-hidden="true"
                  />
                  <p className="text-[11px] leading-[1.45] text-muted">
                    {club.name}, its members and every message will be
                    permanently removed. This cannot be undone.
                  </p>
                </div>
                <p className="text-[10px] leading-[14px] text-dim">
                  Members will lose access to the club room and its chat
                  history.
                </p>
              </>
            )
          ) : (
            <div className="flex items-start gap-2 rounded-[10px] border border-warning-border bg-warning-bg px-3 py-2.5">
              <TriangleAlert
                className="mt-px size-3.5 shrink-0 text-amber"
                aria-hidden="true"
              />
              <p className="text-[11px] leading-[1.45] text-muted">
                Leave {club.name}? You will stop receiving its messages and
                notifications. You can join this public club again later.
              </p>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}

function MemberRow({
  member,
  isMe = false,
}: {
  member: ClubMember;
  isMe?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-line/60 py-2.5 last:border-b-0">
      <Avatar photo={member.photo} name={member.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-medium leading-4 text-ink">
          {member.name}
        </p>
        <p className="mt-0.5 truncate text-[10px] leading-[14px] text-dim">
          {member.srn || "PESU Pulse member"} ·{" "}
          {member.online ? "Online" : "Offline"}
        </p>
      </div>
      {member.role === "owner" ? (
        <span className="shrink-0 rounded-full border border-amber/35 bg-amber/[0.08] px-2 py-0.5 text-[10px] font-medium leading-[14px] text-amber">
          Owner
        </span>
      ) : isMe ? (
        <span className="shrink-0 rounded-full border border-lime/35 bg-lime/[0.08] px-2 py-0.5 text-[10px] font-medium leading-[14px] text-lime">
          You
        </span>
      ) : member.online ? (
        <span
          role="img"
          aria-label="Online"
          title="Online"
          className="size-1.5 shrink-0 rounded-full bg-lime"
        />
      ) : null}
    </div>
  );
}
function ClubChat({
  clubId,
  threadId,
  clubName,
  canPin,
  onActivity,
}: {
  clubId: number;
  threadId: number;
  clubName: string;
  canPin: boolean;
  onActivity: () => void;
}) {
  const toast = useToast();
  const visible = useDocumentVisible();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pinnedMessage, setPinnedMessage] = useState<ChatMessage | null>(null);
  const [pinning, setPinning] = useState<number | null>(null);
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
    setPinnedMessage(null);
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
          pinned_message?: ChatMessage | null;
        }>(
          `/chat/threads/${threadId}/messages?after_id=${
            first ? 0 : lastIdRef.current
          }&limit=200`,
        );
        if (cancelled) return;
        setTyping(response.typing ?? []);
        setPinnedMessage(response.pinned_message ?? null);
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

  async function togglePin(message: ChatMessage) {
    if (
      !canPin ||
      pinning !== null ||
      message.id < 1 ||
      message.deleted
    ) {
      return;
    }
    const currentlyPinned = pinnedMessage?.id === message.id;
    setPinning(message.id);
    try {
      if (currentlyPinned) {
        await api.del(`/clubs/${clubId}/messages/${message.id}/pin`);
        setPinnedMessage(null);
      } else {
        await api.post(`/clubs/${clubId}/messages/${message.id}/pin`);
        setPinnedMessage({ ...message, deleted: false, pinned: true });
      }
      setMessages((prev) =>
        prev.map((item) => {
          if (item.id === message.id) {
            return { ...item, pinned: !currentlyPinned };
          }
          return item.pinned ? { ...item, pinned: false } : item;
        }),
      );
      toast.push(
        currentlyPinned ? "Message unpinned" : "Message pinned",
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not update the pinned message",
        "error",
      );
    } finally {
      setPinning(null);
    }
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
      if (pinnedMessage?.id === deleteTarget.id) setPinnedMessage(null);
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
      {pinnedMessage && !pinnedMessage.deleted ? (
        <div className="flex shrink-0 items-center gap-2 border-b border-sky/20 bg-sky/[0.07] px-3 py-2 sm:px-4">
          <Info className="size-3.5 shrink-0 text-sky" aria-hidden="true" />
          <button
            type="button"
            onClick={() => jumpToMessage(pinnedMessage.id)}
            className="min-w-0 flex-1 text-left"
            title="Jump to pinned message"
          >
            <span className="line-clamp-2 text-[11px] leading-snug text-muted sm:line-clamp-1">
              <span className="font-medium text-sky">
                Pinned
                {pinnedMessage.is_mine
                  ? " by you"
                  : ` by ${pinnedMessage.author_name}`}
                :
              </span>{" "}
              {pinnedMessage.kind === "gif" ? "[GIF]" : pinnedMessage.body}
            </span>
          </button>
          <button
            type="button"
            onClick={() => jumpToMessage(pinnedMessage.id)}
            aria-label="Jump to pinned message"
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-sky transition hover:underline"
          >
            <span className="hidden sm:inline">Jump</span>
            <ArrowRight className="hidden size-3 sm:block" aria-hidden="true" />
            <ChevronRight className="size-4 sm:hidden" aria-hidden="true" />
          </button>
          {canPin ? (
            <button
              type="button"
              onClick={() => void togglePin(pinnedMessage)}
              disabled={pinning !== null}
              aria-label="Unpin pinned message"
              title="Unpin message"
              className="tap-target flex shrink-0 items-center justify-center rounded-lg text-dim transition hover:bg-elevated hover:text-ink disabled:opacity-40"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <ChatWallpaper wallpaper={wallpaper} />
        <div className="relative z-10 h-full space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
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
              <div className="group relative max-w-[82%] sm:max-w-[70%]">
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
                      <p className="mb-0.5 text-[11px] font-semibold leading-tight text-lime">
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
                      <ChatText body={message.body} mine={message.is_mine} />
                    )}
                    <p
                      className={cx(
                        "mt-0.5 flex items-center justify-end gap-1 text-[9px]",
                        message.is_mine
                          ? "text-on-primary/60"
                          : "text-dim",
                      )}
                    >
                      {message.pinned && !message.deleted ? (
                        <Pin
                          className="size-2.5"
                          aria-label="Pinned message"
                        />
                      ) : null}
                      <span>
                        {message.created_at
                          ? new Date(message.created_at).toLocaleTimeString(
                              "en-IN",
                              { hour: "2-digit", minute: "2-digit" },
                            )
                          : ""}
                      </span>
                      <MessageTicks message={message} />
                      {canPin && !message.deleted && message.id > 0 ? (
                        <button
                          type="button"
                          onClick={() => void togglePin(message)}
                          disabled={pinning === message.id}
                          aria-label={
                            pinnedMessage?.id === message.id
                              ? "Unpin message"
                              : "Pin message"
                          }
                          title={
                            pinnedMessage?.id === message.id
                              ? "Unpin message"
                              : "Pin message"
                          }
                          className={cx(
                            "chat-inline-action ml-0.5 flex size-6 items-center justify-center rounded transition disabled:opacity-40",
                            message.is_mine
                              ? "text-on-primary/55 hover:bg-black/10 hover:text-on-primary"
                              : "text-dim hover:bg-elevated hover:text-lime",
                          )}
                        >
                          <Pin className="size-3" aria-hidden="true" />
                        </button>
                      ) : null}
                      {canDeleteMessage(message) ? (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(message)}
                          aria-label="Delete message"
                          title="Delete message"
                          className={cx(
                            "chat-inline-action ml-0.5 flex size-6 items-center justify-center rounded transition",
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
        <p className="shrink-0 px-4 pb-1 text-[11px] text-lime">
          {typing.join(", ")} {typing.length === 1 ? "is" : "are"} typing…
        </p>
      ) : null}

      <div className="shrink-0 border-t border-line/70">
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
          className="flex items-end gap-1.5 p-2.5 [&_textarea::placeholder]:text-[11px] sm:gap-2 sm:p-3 sm:px-4 sm:[&_textarea::placeholder]:text-sm"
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
          <FormattedChatInput
            textareaRef={textareaRef}
            value={draft}
            onValueChange={(value) => {
              setDraft(value);
              if (
                value.trim() &&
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
            placeholder={`Message ${clubName}…`}
            ariaLabel={`Message ${clubName}`}
          />
          <Button
            type="submit"
            size="sm"
            loading={sending}
            disabled={!draft.trim()}
            aria-label="Send message"
            className="size-10 shrink-0 px-0"
          >
            <Send className="size-4" />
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
        icon={Trash2}
        tone="danger"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setDeleteTarget(null)}
              disabled={deletingMessage}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="danger"
              onClick={() => void removeMessage()}
              loading={deletingMessage}
            >
              <Trash2 className="size-3.5" aria-hidden="true" /> Delete
            </ModalButton>
          </>
        }
      >
        {deleteTarget ? (
          <div className="flex flex-col gap-2.5">
            <div className="rounded-[10px] border border-line bg-elevated px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[10px] leading-3">
                <span className="font-semibold text-lime">You</span>
                <span className="text-dim">{clubName}</span>
              </p>
              <p className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-[12px] leading-5 text-ink">
                {deleteTarget.kind === "gif" ? "GIF" : deleteTarget.body}
              </p>
            </div>
            <div className="flex items-start gap-2 rounded-[10px] border border-amber/25 bg-amber/[0.05] px-3 py-2.5">
              <TriangleAlert
                className="mt-px size-3.5 shrink-0 text-amber"
                aria-hidden="true"
              />
              <p className="text-[11px] leading-[1.45] text-muted">
                You can delete your own messages for up to 24 hours after
                sending them. This action cannot be undone.
              </p>
            </div>
          </div>
        ) : null}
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
      toast.push(
        `${created.club.name} request sent for moderator approval.`,
        "success",
      );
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
          className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-elevated text-muted transition hover:text-ink"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-lime">
            Student communities
          </p>
          <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-tight text-ink sm:text-[30px]">
            Request an E-Club
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted sm:text-sm">
            A public room for a subject, hobby or idea. New clubs need a
            moderator’s approval before they become visible to other students;
            once approved, you will be the owner.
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
            hint="3–60 characters, unique across active and pending E-Clubs."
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
              Submit request
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
