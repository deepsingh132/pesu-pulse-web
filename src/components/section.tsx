import {
  CalendarClock,
  Check,
  Download,
  Layers,
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { Button, Card, EmptyState, Input, Skeleton, cx } from "./ui";
import { Checkbox, confirmDialog } from "./controls";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { initials, pct, relativeTime, shortDate } from "../lib/format";
import type {
  SectionDoubt,
  SectionPoll,
  SectionPost,
  SectionPulse,
  SharedDeck,
} from "../lib/types";
import { useApi } from "../lib/useApi";

type Tone = "lime" | "amber" | "sky";

const TONE_TILE: Record<Tone, string> = {
  lime: "border-lime/20 bg-lime/10 text-lime",
  amber: "border-amber/20 bg-amber/10 text-amber",
  sky: "border-sky/20 bg-sky/10 text-sky",
};

const TEXTAREA =
  "w-full resize-none rounded-lg border border-line bg-elevated px-3 py-2 text-[12px] leading-5 text-ink outline-none transition placeholder:text-dim focus:border-lime/60 focus:ring-2 focus:ring-lime/10";

function BoardIntro({
  icon,
  title,
  subtitle,
  tone,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  tone: Tone;
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        className={cx(
          "flex size-9 shrink-0 items-center justify-center rounded-[10px] border",
          TONE_TILE[tone],
        )}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="text-[14px] font-semibold leading-5 text-ink">{title}</h2>
        <p className="mt-0.5 text-[11px] leading-4 text-dim">{subtitle}</p>
      </div>
    </div>
  );
}

function Composer({
  placeholder,
  value,
  onChange,
  onSubmit,
  busy,
  action = "Post",
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  busy: boolean;
  action?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-elevated transition focus-within:border-lime/60 focus-within:ring-2 focus-within:ring-lime/10">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={2}
        maxLength={1200}
        className="block min-h-[44px] w-full resize-none bg-transparent px-3 pt-2.5 text-[12px] leading-5 text-ink placeholder:text-dim outline-none focus-visible:outline-none"
      />
      <div className="flex justify-end px-2 pb-2">
        <Button
          size="sm"
          onClick={onSubmit}
          loading={busy}
          disabled={!value.trim()}
          className="min-h-0 h-8 px-3 text-[11px] font-semibold"
        >
          {action}
        </Button>
      </div>
    </div>
  );
}

function AnonymousCheck({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <Checkbox
      checked={checked}
      onChange={onChange}
      label={<span className="text-[11px] leading-4">{label}</span>}
    />
  );
}

export function SectionPolls({
  sectionShort = "your section",
}: {
  sectionShort?: string;
} = {}) {
  const toast = useToast();
  const { data, loading, refetch } = useApi<{ polls: SectionPoll[] }>(
    "/section/polls",
    { pollMs: 60_000 },
  );
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [busy, setBusy] = useState(false);

  async function create() {
    const clean = options.map((value) => value.trim()).filter(Boolean);
    if (question.trim().length < 3 || clean.length < 2) {
      toast.push("Add a question and at least two options", "error");
      return;
    }
    setBusy(true);
    try {
      await api.post("/section/polls", {
        question: question.trim(),
        options: clean,
      });
      setQuestion("");
      setOptions(["", ""]);
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not create poll",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function vote(poll: SectionPoll, optionId: number) {
    try {
      await api.post(`/section/polls/${poll.id}/vote`, { option_id: optionId });
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not vote", "error");
    }
  }

  async function close(poll: SectionPoll) {
    try {
      await api.post(`/section/polls/${poll.id}/close`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not close", "error");
    }
  }

  async function remove(poll: SectionPoll) {
    const confirmed = await confirmDialog({
      title: "Delete this poll?",
      subtitle: poll.question,
      callout: {
        title: "This cannot be undone.",
        body: "The poll and its votes will be removed from the section.",
        tone: "danger",
      },
      icon: Trash2,
      tone: "danger",
      confirmVariant: "danger",
      confirmLabel: "Delete poll",
    });
    if (!confirmed) return;
    try {
      await api.del(`/section/polls/${poll.id}`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete", "error");
    }
  }

  const polls = data?.polls ?? [];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start xl:grid-cols-[minmax(0,372px)_minmax(0,1fr)]">
      <Card className="p-3.5 sm:p-4">
        <h2 className="text-[14px] font-semibold leading-5 text-ink">
          Create a poll
        </h2>
        <p className="mt-0.5 text-[11px] leading-4 text-dim">
          Ask {sectionShort} about electives, slots or lab batches.
        </p>
        <div className="mt-3 space-y-2">
          <div>
            <label htmlFor="poll-question" className="sr-only">
              Poll question
            </label>
            <Input
              id="poll-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Which elective are you taking?"
              maxLength={240}
              className="h-9 text-[12px]"
            />
          </div>
          {options.map((option, index) => (
            <div key={index} className="flex items-center gap-1">
              <div className="relative min-w-0 flex-1">
                <label htmlFor={`poll-option-${index}`} className="sr-only">
                  Option {index + 1}
                </label>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-dim"
                >
                  {index + 1}
                </span>
                <Input
                  id={`poll-option-${index}`}
                  value={option}
                  onChange={(event) =>
                    setOptions((prev) =>
                      prev.map((value, i) =>
                        i === index ? event.target.value : value,
                      ),
                    )
                  }
                  placeholder={`Option ${index + 1}`}
                  maxLength={120}
                  className="h-9 pl-7 text-[12px]"
                />
              </div>
              {options.length > 2 ? (
                <button
                  type="button"
                  onClick={() =>
                    setOptions((prev) => prev.filter((_, i) => i !== index))
                  }
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg text-dim transition hover:text-danger"
                  aria-label="Remove option"
                >
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOptions((prev) => [...prev, ""])}
            disabled={options.length >= 8}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-sky transition hover:underline disabled:opacity-40 disabled:hover:no-underline"
          >
            <Plus className="size-3" /> Add option
          </button>
          <Button
            size="sm"
            onClick={() => void create()}
            loading={busy}
            className="min-h-0 h-9 px-3.5 text-[11px] font-semibold"
          >
            Create poll
          </Button>
        </div>
      </Card>

      <div className="min-w-0 space-y-3">
        {loading && !data ? (
          <Skeleton className="h-40 w-full rounded-2xl" />
        ) : polls.length === 0 ? (
          <Card>
            <EmptyState
              title="No polls yet"
              body="Ask about electives, study slots, lab batches or anything the whole class needs to decide."
            />
          </Card>
        ) : (
          polls.map((poll) => (
            <Card key={poll.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold leading-5 text-ink">
                    {poll.question}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-4 text-dim">
                    {poll.author_name} · {relativeTime(poll.created_at)} ·{" "}
                    {poll.total_votes} vote{poll.total_votes === 1 ? "" : "s"}
                    {poll.closed ? " · closed" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span
                    className={cx(
                      "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-4",
                      poll.closed
                        ? "border-line bg-elevated text-muted"
                        : "border-lime/20 bg-lime/10 text-lime",
                    )}
                  >
                    {poll.closed ? "Closed" : "Open"}
                  </span>
                  {!poll.closed && poll.can_manage ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void close(poll)}
                      className="min-h-0 h-7 px-2 text-[10px]"
                    >
                      Close
                    </Button>
                  ) : null}
                  {poll.can_manage ? (
                    <button
                      type="button"
                      onClick={() => void remove(poll)}
                      className="rounded p-1 text-dim transition hover:text-danger"
                      aria-label="Delete poll"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="mt-3 space-y-2.5">
                {poll.options.map((option) => {
                  const share = poll.total_votes
                    ? (option.votes / poll.total_votes) * 100
                    : 0;
                  const selected = poll.my_vote === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={poll.closed}
                      onClick={() => void vote(poll, option.id)}
                      className={cx(
                        "group block w-full text-left",
                        poll.closed ? "cursor-default" : "cursor-pointer",
                      )}
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span
                          className={cx(
                            "flex min-w-0 items-center gap-1.5 text-[12px] leading-4 transition",
                            selected
                              ? "font-semibold text-lime"
                              : "font-medium text-muted group-hover:text-ink",
                          )}
                        >
                          {selected ? (
                            <Check className="size-3.5 shrink-0" />
                          ) : null}
                          <span className="truncate">{option.text}</span>
                        </span>
                        <span
                          className={cx(
                            "shrink-0 font-mono text-[10px] leading-4",
                            selected
                              ? "font-semibold text-lime"
                              : "font-medium text-muted",
                          )}
                        >
                          {option.votes}
                        </span>
                      </span>
                      <span className="mt-1.5 block h-1 w-full overflow-hidden rounded-full bg-line/60">
                        <span
                          className={cx(
                            "block h-full rounded-full transition-[width] duration-300",
                            selected ? "bg-lime" : "bg-muted/50",
                          )}
                          style={{ width: `${share}%` }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>
          ))
        )}
        <p className="px-1 pt-1 text-[10px] leading-4 text-dim">
          Polls are visible to {sectionShort}. Anyone can vote once; creators can
          close or delete their poll.
        </p>
      </div>
    </div>
  );
}

export function SectionPosts({
  kind,
  sectionShort = "your section",
}: {
  kind: "lost_found" | "study_group";
  sectionShort?: string;
}) {
  const toast = useToast();
  const { data, loading, refetch } = useApi<{ posts: SectionPost[] }>(
    `/section/posts?kind=${kind}`,
    { pollMs: 60_000 },
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const copy =
    kind === "lost_found"
      ? {
          title: "Lost & found",
          subtitle: "Return what you found, find what you lost",
          placeholder: "Found a blue water bottle in A 506",
          body: "Where/when, colour, identifying detail…",
          note: `Posts are visible to ${sectionShort}. Mark your post resolved when it is sorted.`,
          tone: "amber" as Tone,
          icon: <MapPin className="size-4" />,
          contactIcon: <MapPin className="size-3" />,
        }
      : {
          title: "Study groups",
          subtitle: "Find a group for a subject, lab or exam",
          placeholder: "DBMS study group before ISA 2",
          body: "Subject, topic, meeting time and where you meet…",
          note: `Posts are visible to ${sectionShort}. Mark your post resolved when it is sorted.`,
          tone: "lime" as Tone,
          icon: <Users className="size-4" />,
          contactIcon: <Users className="size-3" />,
        };

  async function create() {
    if (title.trim().length < 2) return;
    setBusy(true);
    try {
      await api.post("/section/posts", {
        kind,
        title: title.trim(),
        body: body.trim(),
        contact: contact.trim(),
      });
      setTitle("");
      setBody("");
      setContact("");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not post", "error");
    } finally {
      setBusy(false);
    }
  }

  async function resolve(post: SectionPost) {
    try {
      await api.patch(`/section/posts/${post.id}`, {
        status: post.status === "open" ? "resolved" : "open",
      });
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not update", "error");
    }
  }

  async function remove(post: SectionPost) {
    const confirmed = await confirmDialog({
      title: "Delete this post?",
      callout: {
        title: "This cannot be undone.",
        body: "The post and its replies will be removed from the section.",
        tone: "danger",
      },
      icon: Trash2,
      tone: "danger",
      confirmVariant: "danger",
      confirmLabel: "Delete post",
    });
    if (!confirmed) return;
    try {
      await api.del(`/section/posts/${post.id}`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete", "error");
    }
  }

  const posts = data?.posts ?? [];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start xl:grid-cols-[minmax(0,372px)_minmax(0,1fr)]">
      <Card className="p-3.5 sm:p-4">
        <BoardIntro
          icon={copy.icon}
          title={copy.title}
          subtitle={copy.subtitle}
          tone={copy.tone}
        />
        <div className="mt-3 space-y-2">
          <div>
            <label htmlFor={`post-title-${kind}`} className="sr-only">
              {copy.title} title
            </label>
            <Input
              id={`post-title-${kind}`}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={copy.placeholder}
              maxLength={160}
              className="h-9 text-[12px]"
            />
          </div>
          <div>
            <label htmlFor={`post-body-${kind}`} className="sr-only">
              Details
            </label>
            <textarea
              id={`post-body-${kind}`}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder={copy.body}
              rows={2}
              maxLength={1200}
              className={TEXTAREA}
            />
          </div>
          <div>
            <label htmlFor={`post-contact-${kind}`} className="sr-only">
              Contact
            </label>
            <Input
              id={`post-contact-${kind}`}
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              placeholder="Contact: room, WhatsApp, or leave blank"
              maxLength={200}
              className="h-9 text-[12px]"
            />
          </div>
          <div className="flex justify-end pt-0.5">
            <Button
              size="sm"
              onClick={() => void create()}
              loading={busy}
              disabled={!title.trim()}
              className="min-h-0 h-9 px-4 text-[11px] font-semibold"
            >
              Post
            </Button>
          </div>
        </div>
      </Card>

      <div className="min-w-0 space-y-3">
        {loading && !data ? (
          <Skeleton className="h-28 w-full rounded-2xl" />
        ) : posts.length === 0 ? (
          <Card>
            <EmptyState
              title={`No ${copy.title.toLowerCase()} posts`}
              body="Start the first one."
            />
          </Card>
        ) : (
          posts.map((post) => (
            <Card key={post.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold leading-5 text-ink">
                    {post.title}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-4 text-dim">
                    {post.author_name} · {relativeTime(post.created_at)}
                    {post.status === "resolved" ? " · resolved" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {post.can_edit ? (
                    <button
                      type="button"
                      onClick={() => void resolve(post)}
                      data-tooltip={
                        post.status === "open"
                          ? "Mark as resolved"
                          : "Reopen post"
                      }
                      aria-label={
                        post.status === "open"
                          ? "Open — mark post as resolved"
                          : "Resolved — reopen post"
                      }
                      className={cx(
                        "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-4 transition",
                        post.status === "open"
                          ? "border-lime/20 bg-lime/10 text-lime hover:bg-lime/20"
                          : "border-line bg-elevated text-muted hover:text-ink",
                      )}
                    >
                      {post.status === "open" ? "Open" : "Resolved"}
                    </button>
                  ) : (
                    <span
                      className={cx(
                        "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-4",
                        post.status === "open"
                          ? "border-lime/20 bg-lime/10 text-lime"
                          : "border-line bg-elevated text-muted",
                      )}
                    >
                      {post.status === "open" ? "Open" : "Resolved"}
                    </span>
                  )}
                  {post.can_edit ? (
                    <button
                      type="button"
                      onClick={() => void remove(post)}
                      className="rounded p-1 text-dim transition hover:text-danger"
                      aria-label="Delete post"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
              {post.body ? (
                <p className="mt-2 whitespace-pre-wrap break-words text-[12px] leading-relaxed text-muted">
                  {post.body}
                </p>
              ) : null}
              {post.contact ? (
                <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-4 text-sky">
                  <span className="mt-0.5 shrink-0">{copy.contactIcon}</span>
                  <span className="min-w-0 break-words">Contact: {post.contact}</span>
                </p>
              ) : null}
            </Card>
          ))
        )}
        <p className="px-1 pt-1 text-[10px] leading-4 text-dim">{copy.note}</p>
      </div>
    </div>
  );
}

export function SectionDoubts({
  sectionShort = "your section",
}: {
  sectionShort?: string;
} = {}) {
  const toast = useToast();
  const { data, loading, refetch } = useApi<{ doubts: SectionDoubt[] }>(
    "/section/doubts",
    { pollMs: 60_000 },
  );
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(true);
  const [busy, setBusy] = useState(false);
  const [answerFor, setAnswerFor] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");
  const [answerAnonymous, setAnswerAnonymous] = useState(false);

  async function create() {
    if (body.trim().length < 3) return;
    setBusy(true);
    try {
      await api.post("/section/doubts", {
        body: body.trim(),
        anonymous,
      });
      setBody("");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not post doubt", "error");
    } finally {
      setBusy(false);
    }
  }

  async function vote(doubt: SectionDoubt) {
    try {
      await api.post(`/section/doubts/${doubt.id}/vote`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not upvote", "error");
    }
  }

  async function sendAnswer(doubt: SectionDoubt) {
    if (answer.trim().length < 1) return;
    setBusy(true);
    try {
      await api.post(`/section/doubts/${doubt.id}/answers`, {
        body: answer.trim(),
        anonymous: answerAnonymous,
      });
      setAnswer("");
      setAnswerFor(null);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not answer", "error");
    } finally {
      setBusy(false);
    }
  }

  async function verify(answerId: number) {
    try {
      await api.post(`/section/doubts/answers/${answerId}/verify`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not verify", "error");
    }
  }

  async function removeDoubt(doubt: SectionDoubt) {
    const confirmed = await confirmDialog({
      title: "Delete this doubt?",
      callout: {
        title: "This cannot be undone.",
        body: "The doubt and its answers will be removed from the section.",
        tone: "danger",
      },
      icon: Trash2,
      tone: "danger",
      confirmVariant: "danger",
      confirmLabel: "Delete doubt",
    });
    if (!confirmed) return;
    try {
      await api.del(`/section/doubts/${doubt.id}`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete", "error");
    }
  }

  const doubts = data?.doubts ?? [];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start xl:grid-cols-[minmax(0,372px)_minmax(0,1fr)]">
      <Card className="p-3.5 sm:p-4">
        <h2 className="text-[14px] font-semibold leading-5 text-ink">
          Ask the section
        </h2>
        <p className="mt-0.5 text-[11px] leading-4 text-dim">
          Your name is hidden on anonymous doubts, but moderation still applies.
        </p>
        <div className="mt-3">
          <div className="rounded-xl border border-line bg-elevated px-3 pb-2.5 pt-2.5 transition focus-within:border-lime/60 focus-within:ring-2 focus-within:ring-lime/10">
            <label htmlFor="doubt-body" className="sr-only">
              Your doubt
            </label>
            <textarea
              id="doubt-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="What is the difference between 3NF and BCNF?"
              rows={2}
              maxLength={1200}
              className="block min-h-[44px] w-full resize-none bg-transparent text-[12px] leading-5 text-ink placeholder:text-dim outline-none focus-visible:outline-none"
            />
            <div className="mt-1.5">
              <AnonymousCheck
                checked={anonymous}
                onChange={setAnonymous}
                label="Post anonymously"
              />
            </div>
          </div>
          <div className="mt-2.5 flex justify-end">
            <Button
              size="sm"
              onClick={() => void create()}
              loading={busy}
              disabled={!body.trim()}
              className="min-h-0 h-9 px-4 text-[11px] font-semibold"
            >
              Ask
            </Button>
          </div>
        </div>
      </Card>

      <div className="min-w-0 space-y-3">
        {loading && !data ? (
          <Skeleton className="h-40 w-full rounded-2xl" />
        ) : doubts.length === 0 ? (
          <Card>
            <EmptyState
              title="No doubts yet"
              body="Ask the first question — anonymously if you prefer."
            />
          </Card>
        ) : (
          doubts.map((doubt) => (
            <Card key={doubt.id} className="p-3.5 sm:p-4">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => void vote(doubt)}
                  aria-pressed={doubt.upvoted}
                  className={cx(
                    "flex w-10 shrink-0 flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] font-semibold leading-4 transition",
                    doubt.upvoted
                      ? "border-lime/30 bg-lime/10 text-lime"
                      : "border-line bg-elevated/40 text-muted hover:text-ink",
                  )}
                >
                  <ThumbsUp className="size-3.5" />
                  {doubt.upvotes}
                  <span className="sr-only">
                    {doubt.upvotes === 1 ? "upvote" : "upvotes"} —{" "}
                    {doubt.upvoted ? "remove upvote" : "upvote"}
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap break-words text-[13px] font-medium leading-5 text-ink">
                    {doubt.body}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] leading-4 text-dim">
                    <span>{doubt.author_name}</span>
                    <span>·</span>
                    <span>{relativeTime(doubt.created_at)}</span>
                    {doubt.can_delete ? (
                      <button
                        type="button"
                        onClick={() => void removeDoubt(doubt)}
                        className="text-danger/90 transition hover:text-danger hover:underline"
                      >
                        Delete
                      </button>
                    ) : null}
                  </p>

                  {doubt.answers.length ? (
                    <div className="mt-2.5 space-y-2">
                      {doubt.answers.map((item) => (
                        <div
                          key={item.id}
                          className={cx(
                            "rounded-xl border px-3 py-2",
                            item.verified
                              ? "border-lime/25 bg-lime/[0.06]"
                              : "border-line/70 bg-elevated/30",
                          )}
                        >
                          <p className="whitespace-pre-wrap break-words text-[12px] leading-relaxed text-muted">
                            {item.body}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10px] leading-4 text-dim">
                            <span>{item.author_name}</span>
                            <span>·</span>
                            <span>{relativeTime(item.created_at)}</span>
                            {item.verified ? (
                              <span className="inline-flex items-center gap-1 font-medium text-lime">
                                <ShieldCheck className="size-3" /> verified
                              </span>
                            ) : null}
                            {item.can_verify ? (
                              <button
                                type="button"
                                onClick={() => void verify(item.id)}
                                className="font-medium text-lime hover:underline"
                              >
                                {item.verified ? "Unverify" : "Verify"}
                              </button>
                            ) : null}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {answerFor === doubt.id ? (
                    <div className="mt-2.5 space-y-2">
                      <Composer
                        placeholder="Write a helpful answer…"
                        value={answer}
                        onChange={setAnswer}
                        onSubmit={() => void sendAnswer(doubt)}
                        busy={busy}
                        action="Answer"
                      />
                      <AnonymousCheck
                        checked={answerAnonymous}
                        onChange={setAnswerAnonymous}
                        label="Answer anonymously"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAnswerFor(doubt.id);
                        setAnswer("");
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-sky transition hover:underline"
                    >
                      <MessageCircle className="size-3" />
                      Answer
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))
        )}
        <p className="px-1 pt-1 text-[10px] leading-4 text-dim">
          Doubts are visible to {sectionShort}. Verified answers are marked by
          askers or moderators.
        </p>
      </div>
    </div>
  );
}

export function SectionSharedDecks() {
  const toast = useToast();
  const { data, loading, refetch } = useApi<{ decks: SharedDeck[] }>(
    "/section/decks",
    { pollMs: 60_000 },
  );
  const [busy, setBusy] = useState<number | null>(null);

  async function copy(deck: SharedDeck) {
    setBusy(deck.id);
    try {
      const result = await api.post<{
        id: number;
        cards: number;
        already_imported: boolean;
      }>(`/section/decks/${deck.id}/copy`);
      toast.push(
        result.already_imported
          ? `“${deck.title}” is already in your study decks.`
          : `Imported ${result.cards} cards to your study decks`,
        "success",
      );
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not import", "error");
    } finally {
      setBusy(null);
    }
  }

  const decks = data?.decks ?? [];
  return (
    <div className="space-y-3">
      <Card>
        <div className="flex items-start justify-between gap-3 border-b border-line/70 px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={cx(
                "flex size-9 shrink-0 items-center justify-center rounded-[10px] border",
                TONE_TILE.sky,
              )}
            >
              <Layers className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold leading-5 text-ink">
                Shared decks
              </h2>
              <p className="mt-0.5 text-[11px] leading-4 text-dim">
                Decks shared with your section or course — import a copy to study
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-line bg-elevated px-2.5 py-1 text-[10px] font-medium leading-4 text-muted">
            {decks.length} shared
          </span>
        </div>
        {loading && !data ? (
          <Skeleton className="m-4 h-20" />
        ) : decks.length === 0 ? (
          <EmptyState
            title="No shared decks yet"
            body="Share a deck from Study to make it available to your section. Only share decks you have permission to distribute."
          />
        ) : (
          <div className="divide-y divide-line/60">
            {decks.map((deck) => (
              <div
                key={deck.id}
                className={cx(
                  "flex items-center gap-3 px-4 py-3 sm:px-5",
                  deck.is_mine && "bg-lime/[0.04]",
                )}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-line/70 bg-elevated/60 text-sky">
                  <Layers className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium leading-4 text-ink">
                    <span className="min-w-0 break-words">{deck.title}</span>
                    {deck.share_scope === "course" ? (
                      <span className="rounded-full border border-sky/25 bg-sky/10 px-2 py-0.5 text-[9px] font-medium leading-3 text-sky">
                        Course
                      </span>
                    ) : deck.share_scope === "section" ? (
                      <span className="rounded-full border border-line bg-elevated px-2 py-0.5 text-[9px] font-medium leading-3 text-muted">
                        Section
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-[10px] leading-4 text-dim">
                    {deck.author_name} · {deck.card_count} cards
                    {deck.subject_title ? ` · ${deck.subject_title}` : ""}
                    {deck.is_mine ? " · yours" : ""}
                  </p>
                </div>
                {deck.is_mine ? (
                  <span className="shrink-0 rounded-full border border-lime/20 bg-lime/10 px-2.5 py-1 text-[10px] font-semibold leading-4 text-lime">
                    Yours
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void copy(deck)}
                    disabled={busy === deck.id}
                    aria-busy={busy === deck.id || undefined}
                    className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-lime px-3 text-[11px] font-semibold text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy === deck.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Download className="size-3.5" />
                    )}
                    Import
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
      <p className="px-1 text-[10px] leading-4 text-dim">
        Importing copies a deck into your Study library. Only share decks you have
        permission to distribute.
      </p>
    </div>
  );
}

export function ClassPulse({
  pulse,
  sectionShort,
  loading: loadingOverride,
}: {
  pulse?: SectionPulse | null;
  sectionShort?: string;
  loading?: boolean;
} = {}) {
  const own = useApi<SectionPulse>(pulse === undefined ? "/section/pulse" : null, {
    pollMs: 120_000,
  });
  const data = pulse === undefined ? own.data : pulse;
  const loading = pulse === undefined ? own.loading : (loadingOverride ?? false);
  if (loading && !data) return <Skeleton className="h-[150px] w-full rounded-2xl" />;
  if (!data) return null;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-sky/10 bg-sky/[0.10] px-4 py-2 sm:px-5">
        <p className="text-[10px] font-semibold uppercase leading-4 tracking-[0.16em] text-sky">
          Class pulse · this week
        </p>
        {sectionShort ? (
          <p className="shrink-0 text-[10px] leading-4 text-muted">
            <span className="sm:hidden">{sectionShort}</span>
            <span className="hidden sm:inline">
              {sectionShort} · live from your section
            </span>
          </p>
        ) : null}
      </div>
      <div className="grid divide-y divide-line/70 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
        <div className="px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <p className="font-mono text-[28px] font-semibold leading-none text-sky">
              {data.active_discussions}
            </p>
            <p className="text-[12px] leading-4 text-ink">active discussions</p>
          </div>
          <p className="mt-1.5 text-[10px] leading-4 text-dim">
            {data.counts.polls} polls · {data.counts.doubts} doubts ·{" "}
            {data.counts.notices} notices
          </p>
          <p className="mt-2 hidden items-center gap-1.5 text-[10px] leading-4 text-muted lg:flex">
            <Layers className="size-3 shrink-0 text-sky" />
            {data.shared_decks} shared deck
            {data.shared_decks === 1 ? "" : "s"} this week
          </p>
        </div>
        <div className="px-4 py-3.5 sm:px-5 sm:py-4">
          <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase leading-4 tracking-[0.14em] text-dim">
            <CalendarClock className="size-3.5 shrink-0 text-amber" /> Top
            deadlines
          </p>
          {data.deadlines.length ? (
            <div className="mt-2.5 space-y-2.5">
              {data.deadlines.map((item) => (
                <div
                  key={`${item.title}-${item.due}`}
                  className="flex items-center justify-between gap-3 text-[11px] leading-4"
                >
                  <span className="min-w-0 truncate text-ink">
                    {item.title}
                    {item.count > 1 ? (
                      <span className="text-dim"> · {item.count} students</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 font-medium text-amber">
                    {shortDate(item.due)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2.5 text-[11px] text-muted">
              No deadlines in the next 7 days.
            </p>
          )}
        </div>
        <div className="px-4 py-3.5 sm:px-5 sm:py-4">
          <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase leading-4 tracking-[0.14em] text-dim">
            <Trophy className="size-3.5 shrink-0 text-lime" /> Attendance
            leaders
          </p>
          {data.leaders.length ? (
            <div className="mt-2.5 space-y-2.5">
              {data.leaders.map((leader) => (
                <div
                  key={leader.id}
                  className="flex items-center gap-2 text-[11px] leading-4"
                >
                  <span className="w-3.5 shrink-0 text-center font-mono text-[10px] text-dim">
                    {leader.rank}
                  </span>
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-sky/10 text-[8px] font-semibold text-sky">
                    {initials(leader.name)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-ink">
                    {leader.name}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-lime">
                    {pct(leader.percentage)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2.5 text-[11px] text-muted">
              Nobody is sharing attendance yet.
            </p>
          )}
        </div>
        <p className="flex items-center gap-1.5 px-4 py-3 text-[10px] leading-4 text-muted lg:hidden">
          <Layers className="size-3.5 shrink-0 text-sky" />
          {data.shared_decks} shared deck
          {data.shared_decks === 1 ? "" : "s"} this week
        </p>
      </div>
    </Card>
  );
}
