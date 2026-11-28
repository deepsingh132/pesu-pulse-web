import {
  CalendarClock,
  Check,
  Layers,
  Megaphone,
  MessageCircle,
  Plus,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  Skeleton,
  cx,
} from "./ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { pct, relativeTime, shortDate } from "../lib/format";
import type {
  SectionDoubt,
  SectionPoll,
  SectionPost,
  SectionPulse,
  SharedDeck,
} from "../lib/types";
import { useApi } from "../lib/useApi";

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
    <div className="flex items-end gap-2">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={2}
        maxLength={1200}
        className="min-h-10 flex-1 resize-none rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink placeholder:text-dim outline-none focus:border-lime/60"
      />
      <Button
        size="sm"
        onClick={onSubmit}
        loading={busy}
        disabled={!value.trim()}
      >
        {action}
      </Button>
    </div>
  );
}

export function SectionPolls() {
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
    if (!window.confirm("Delete this poll?")) return;
    try {
      await api.del(`/section/polls/${poll.id}`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete", "error");
    }
  }

  const polls = data?.polls ?? [];
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <p className="mb-2 text-sm font-semibold text-ink">Ask your section</p>
        <Input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Which elective are you taking?"
          maxLength={240}
        />
        <div className="mt-2 space-y-2">
          {options.map((option, index) => (
            <div key={index} className="flex gap-2">
              <Input
                value={option}
                onChange={(event) =>
                  setOptions((prev) =>
                    prev.map((value, i) => (i === index ? event.target.value : value)),
                  )
                }
                placeholder={`Option ${index + 1}`}
                maxLength={120}
              />
              {options.length > 2 ? (
                <button
                  type="button"
                  onClick={() =>
                    setOptions((prev) => prev.filter((_, i) => i !== index))
                  }
                  className="rounded-lg px-2 text-dim hover:text-danger"
                  aria-label="Remove option"
                >
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setOptions((prev) => [...prev, ""])}
            disabled={options.length >= 8}
            className="inline-flex items-center gap-1 text-[11px] text-sky disabled:opacity-40"
          >
            <Plus className="size-3" /> Add option
          </button>
          <Button size="sm" onClick={() => void create()} loading={busy}>
            Create poll
          </Button>
        </div>
      </Card>

      {loading && !data ? (
        <Skeleton className="h-40 w-full" />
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
                <p className="text-sm font-semibold text-ink">{poll.question}</p>
                <p className="mt-0.5 text-[10px] text-dim">
                  {poll.author_name} · {relativeTime(poll.created_at)} ·{" "}
                  {poll.total_votes} vote{poll.total_votes === 1 ? "" : "s"}
                  {poll.closed ? " · closed" : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {!poll.closed && poll.can_manage ? (
                  <Button size="sm" variant="ghost" onClick={() => void close(poll)}>
                    Close
                  </Button>
                ) : null}
                {poll.can_manage ? (
                  <button
                    type="button"
                    onClick={() => void remove(poll)}
                    className="rounded p-1 text-dim hover:text-danger"
                    aria-label="Delete poll"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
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
                      "relative w-full overflow-hidden rounded-lg border px-3 py-2 text-left text-xs transition",
                      selected
                        ? "border-lime/40 text-lime"
                        : "border-line text-muted hover:border-line/80 hover:text-ink",
                      poll.closed && "cursor-default",
                    )}
                  >
                    <span
                      className={cx(
                        "absolute inset-y-0 left-0",
                        selected ? "bg-lime/15" : "bg-elevated/80",
                      )}
                      style={{ width: `${share}%` }}
                    />
                    <span className="relative flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        {selected ? <Check className="size-3.5 shrink-0" /> : null}
                        <span className="truncate">{option.text}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px]">
                        {option.votes}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
        ))
      )}
    </div>
  );
}

export function SectionPosts({ kind }: { kind: "lost_found" | "study_group" }) {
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
        }
      : {
          title: "Study groups",
          subtitle: "Find a group for a subject, lab or exam",
          placeholder: "DBMS study group before ISA 2",
          body: "Subject, topic, meeting time and where you meet…",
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
    if (!window.confirm("Delete this post?")) return;
    try {
      await api.del(`/section/posts/${post.id}`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete", "error");
    }
  }

  const posts = data?.posts ?? [];
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <CardHeader
          title={copy.title}
          subtitle={copy.subtitle}
          icon={kind === "lost_found" ? <MapPinIcon /> : <Users className="size-4" />}
        />
        <div className="mt-3 space-y-2">
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={copy.placeholder}
            maxLength={160}
          />
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={copy.body}
            rows={2}
            maxLength={1200}
            className="w-full resize-none rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink placeholder:text-dim outline-none focus:border-lime/60"
          />
          <div className="flex gap-2">
            <Input
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              placeholder="Contact: room, WhatsApp, or leave blank"
              maxLength={200}
            />
            <Button size="sm" onClick={() => void create()} loading={busy} disabled={!title.trim()}>
              Post
            </Button>
          </div>
        </div>
      </Card>

      {loading && !data ? (
        <Skeleton className="h-28 w-full" />
      ) : posts.length === 0 ? (
        <Card>
          <EmptyState title={`No ${copy.title.toLowerCase()} posts`} body="Start the first one." />
        </Card>
      ) : (
        posts.map((post) => (
          <Card key={post.id} className={cx("p-4", post.status === "resolved" && "opacity-65")}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{post.title}</p>
                <p className="text-[10px] text-dim">
                  {post.author_name} · {relativeTime(post.created_at)}
                  {post.status === "resolved" ? " · resolved" : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {post.can_edit ? (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => void resolve(post)}>
                      {post.status === "open" ? "Resolve" : "Reopen"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => void remove(post)}
                      className="rounded p-1 text-dim hover:text-danger"
                      aria-label="Delete post"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </>
                ) : null}
              </div>
            </div>
            {post.body ? (
              <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted">
                {post.body}
              </p>
            ) : null}
            {post.contact ? (
              <p className="mt-2 text-[11px] text-sky">Contact: {post.contact}</p>
            ) : null}
          </Card>
        ))
      )}
    </div>
  );
}

function MapPinIcon() {
  return <CalendarClock className="size-4" />;
}

export function SectionDoubts() {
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
    if (!window.confirm("Delete this doubt?")) return;
    try {
      await api.del(`/section/doubts/${doubt.id}`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete", "error");
    }
  }

  const doubts = data?.doubts ?? [];
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <p className="text-sm font-semibold text-ink">Ask anonymously</p>
        <p className="mt-0.5 text-[11px] text-dim">
          Your name is hidden on anonymous doubts, but moderation still applies.
        </p>
        <div className="mt-3">
          <Composer
            placeholder="What is the difference between 3NF and BCNF?"
            value={body}
            onChange={setBody}
            onSubmit={() => void create()}
            busy={busy}
            action="Ask"
          />
          <label className="mt-2 inline-flex items-center gap-2 text-[11px] text-muted">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(event) => setAnonymous(event.target.checked)}
              className="accent-[var(--color-lime)]"
            />
            Post anonymously
          </label>
        </div>
      </Card>

      {loading && !data ? (
        <Skeleton className="h-40 w-full" />
      ) : doubts.length === 0 ? (
        <Card>
          <EmptyState title="No doubts yet" body="Ask the first question — anonymously if you prefer." />
        </Card>
      ) : (
        doubts.map((doubt) => (
          <Card key={doubt.id} className="p-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => void vote(doubt)}
                className={cx(
                  "flex w-11 shrink-0 flex-col items-center rounded-lg border px-1 py-1.5 text-[10px] transition",
                  doubt.upvoted
                    ? "border-lime/40 bg-lime/10 text-lime"
                    : "border-line text-dim hover:text-ink",
                )}
              >
                <ThumbsUp className="size-3.5" />
                {doubt.upvotes}
              </button>
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-wrap break-words text-sm text-ink">
                  {doubt.body}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-dim">
                  <span>{doubt.author_name}</span>
                  <span>·</span>
                  <span>{relativeTime(doubt.created_at)}</span>
                  {doubt.can_delete ? (
                    <button
                      type="button"
                      onClick={() => void removeDoubt(doubt)}
                      className="text-dim hover:text-danger"
                    >
                      Delete
                    </button>
                  ) : null}
                </p>

                {doubt.answers.length ? (
                  <div className="mt-3 space-y-2">
                    {doubt.answers.map((item) => (
                      <div
                        key={item.id}
                        className={cx(
                          "rounded-lg border px-3 py-2",
                          item.verified
                            ? "border-lime/30 bg-lime/[0.05]"
                            : "border-line/60 bg-elevated/30",
                        )}
                      >
                        <p className="whitespace-pre-wrap break-words text-xs text-muted">
                          {item.body}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-dim">
                          <span>{item.author_name}</span>
                          <span>·</span>
                          <span>{relativeTime(item.created_at)}</span>
                          {item.verified ? (
                            <Badge tone="lime">
                              <ShieldCheck className="size-3" /> verified
                            </Badge>
                          ) : null}
                          {item.can_verify ? (
                            <button
                              type="button"
                              onClick={() => void verify(item.id)}
                              className="text-lime hover:underline"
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
                  <div className="mt-3 space-y-2">
                    <Composer
                      placeholder="Write a helpful answer…"
                      value={answer}
                      onChange={setAnswer}
                      onSubmit={() => void sendAnswer(doubt)}
                      busy={busy}
                      action="Answer"
                    />
                    <label className="flex items-center gap-2 text-[10px] text-dim">
                      <input
                        type="checkbox"
                        checked={answerAnonymous}
                        onChange={(event) => setAnswerAnonymous(event.target.checked)}
                        className="accent-[var(--color-lime)]"
                      />
                      Answer anonymously
                    </label>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAnswerFor(doubt.id);
                      setAnswer("");
                    }}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] text-sky hover:underline"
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
    <Card>
      <CardHeader
        title="Shared decks"
        subtitle="Decks shared with your section or course — import a copy to study"
        icon={<Layers className="size-4" />}
      />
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
            <div key={deck.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 truncate text-sm text-ink">
                  {deck.title}
                  {deck.share_scope === "course" ? (
                    <Badge tone="sky">Course</Badge>
                  ) : null}
                </p>
                <p className="text-[11px] text-dim">
                  {deck.author_name} · {deck.card_count} cards
                  {deck.subject_title ? ` · ${deck.subject_title}` : ""}
                  {deck.is_mine ? " · yours" : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void copy(deck)}
                loading={busy === deck.id}
              >
                Import
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function ClassPulse() {
  const { data, loading } = useApi<SectionPulse>("/section/pulse", {
    pollMs: 120_000,
  });
  if (loading && !data) return <Skeleton className="h-40 w-full" />;
  if (!data) return null;
  return (
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-br from-sky/[0.12] via-transparent to-lime/[0.06] p-5">
        <p className="text-[10px] uppercase tracking-[0.18em] text-sky">
          Class pulse · this week
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-x-5 gap-y-1">
          <p className="font-mono text-3xl font-semibold text-ink">
            {data.active_discussions}
          </p>
          <p className="pb-1 text-xs text-muted">active discussions</p>
          <p className="pb-1 text-[11px] text-dim">
            {data.counts.polls} polls · {data.counts.doubts} doubts ·{" "}
            {data.counts.notices} notices
          </p>
        </div>
      </div>
      <div className="grid gap-4 p-4 lg:grid-cols-2">
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-dim">
            <CalendarClock className="size-3.5" /> Top deadlines
          </p>
          {data.deadlines.length ? (
            <div className="space-y-1.5">
              {data.deadlines.map((item) => (
                <div
                  key={`${item.title}-${item.due}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line/60 px-3 py-2 text-xs"
                >
                  <span className="min-w-0 truncate text-ink">
                    {item.title}
                    {item.count > 1 ? (
                      <span className="text-dim"> · {item.count} students</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-[10px] text-amber">
                    {shortDate(item.due)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-muted">No deadlines in the next 7 days.</p>
          )}
        </div>
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-dim">
            <Trophy className="size-3.5" /> Attendance leaders
          </p>
          {data.leaders.length ? (
            <div className="space-y-1.5">
              {data.leaders.map((leader) => (
                <div
                  key={leader.id}
                  className="flex items-center gap-2 rounded-lg border border-line/60 px-3 py-2 text-xs"
                >
                  <span className="w-4 text-center font-mono text-dim">
                    {leader.rank}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-ink">
                    {leader.name}
                  </span>
                  <span className="font-mono text-lime">{pct(leader.percentage)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-muted">Nobody is sharing attendance yet.</p>
          )}
          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-dim">
            <Megaphone className="size-3" /> {data.shared_decks} shared deck
            {data.shared_decks === 1 ? "" : "s"} this week
          </p>
        </div>
      </div>
    </Card>
  );
}
