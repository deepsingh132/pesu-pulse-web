import {
  BookOpen,
  Highlighter,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { ByokManager } from "./ByokManager";
import { Select, confirmDialog } from "./controls";
import { Jago } from "./Jago";
import { ErrorState, Modal, ModalButton, Skeleton, cx } from "./ui";
import { ApiError, api } from "../lib/api";
import type {
  AiChatMessage,
  AiChatThread,
  AiTutorAnswer,
  AiTutorCitation,
  AiTutorStatus,
  MaterialSubject,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const SUGGESTIONS = [
  "Explain this page in simpler terms.",
  "Give a real-world example of this concept.",
  "Make 5 viva questions with short answers.",
  "What are the key differences between the main terms here?",
];

function citationHref(citation: AiTutorCitation): string {
  if (citation.kind === "deck" && citation.deck_id) {
    return `/study/${citation.deck_id}`;
  }
  const href = new URLSearchParams({
    href: `/api/materials/file/${citation.doc_id}?source=${citation.source}&title=${citation.title}`,
    title: citation.title,
  });
  if (citation.page > 1) href.set("page", String(citation.page));
  return `/materials/view?${href.toString()}`;
}

function chatAge(iso: string | null | undefined): string {
  if (!iso) return "Saved";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "Saved";
  const diff = Math.max(0, Date.now() - then);
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

function RichText({ content }: { content: string }) {
  const parts = content
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .filter(Boolean);
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={index} className="font-semibold text-ink">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={index}
              className="rounded border border-line bg-elevated px-1 py-0.5 font-mono text-[11px] text-sky"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={index}>{part}</span>;
      })}
    </>
  );
}

export function AiTutorChat({
  status,
  subjects,
  docId,
  page,
  source,
  deckId,
  cardId,
  contextTitle,
  inferredSubjectId,
  annotationCount,
  onClearContext,
  onStatus,
}: {
  status: AiTutorStatus;
  subjects: MaterialSubject[];
  docId: string;
  page: number;
  source: string;
  deckId: number;
  cardId: number;
  contextTitle: string;
  inferredSubjectId: number;
  annotationCount: number;
  onClearContext: () => void;
  onStatus: () => void;
}) {
  const { data, loading, error, refetch } = useApi<{ threads: AiChatThread[] }>(
    "/ai/threads",
  );
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState(inferredSubjectId);
  const [includeAnnotations, setIncludeAnnotations] = useState(true);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [chatsOpen, setChatsOpen] = useState(false);
  const openedLatest = useRef(false);
  const lastContextKey = useRef<string | null>(null);
  const historyToken = useRef(0);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const hasContext = Boolean(docId || deckId || cardId);
  const contextKey = `${docId}|${page}|${source}|${deckId}|${cardId}`;

  async function openThread(id: number) {
    const token = ++historyToken.current;
    setHistoryLoading(true);
    setHistoryError(null);
    setActiveId(id);
    try {
      const result = await api.get<{
        thread: AiChatThread;
        messages: AiChatMessage[];
      }>(`/ai/threads/${id}`);
      if (token !== historyToken.current) return;
      setMessages(result.messages);
    } catch (err) {
      if (token === historyToken.current) {
        setHistoryError(
          err instanceof ApiError ? err.message : "Could not load this chat.",
        );
      }
    } finally {
      if (token === historyToken.current) setHistoryLoading(false);
    }
  }

  useEffect(() => {
    // Opening AI Tutor from a page/card starts a fresh local chat. The thread
    // is only created on the server once the student actually asks something.
    if (!hasContext || lastContextKey.current === contextKey) return;
    lastContextKey.current = contextKey;
    historyToken.current += 1;
    openedLatest.current = true;
    setActiveId(null);
    setMessages([]);
    setQuestion("");
    setAskError(null);
    setHistoryError(null);
    setHistoryLoading(false);
    setChatsOpen(false);
  }, [hasContext, contextKey]);

  useEffect(() => {
    if (!data || openedLatest.current || activeId !== null) return;
    if (!data.threads.length) {
      openedLatest.current = true;
      return;
    }
    openedLatest.current = true;
    void openThread(data.threads[0].id);
  }, [data, activeId]);

  useEffect(() => {
    setSubjectId(inferredSubjectId);
  }, [inferredSubjectId]);

  useEffect(() => {
    const el = messagesRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, asking]);

  const threads = data?.threads ?? [];
  const selectedSubject = subjects.find(
    (subject) => subject.subject_id === subjectId,
  );

  function newChat() {
    historyToken.current += 1;
    setActiveId(null);
    setMessages([]);
    setQuestion("");
    setAskError(null);
    setHistoryError(null);
    setChatsOpen(false);
    openedLatest.current = true;
  }

  async function removeThread(thread: AiChatThread) {
    const confirmed = await confirmDialog({
      title: "Delete this chat?",
      subtitle: `“${thread.title}”`,
      callout: {
        title: "This cannot be undone.",
        body: "The chat thread and all its messages will be deleted.",
        tone: "danger",
      },
      icon: Trash2,
      tone: "danger",
      confirmVariant: "danger",
      confirmLabel: "Delete chat",
    });
    if (!confirmed) return;
    try {
      await api.del(`/ai/threads/${thread.id}`);
      if (activeId === thread.id) newChat();
      void refetch(true);
    } catch (err) {
      setAskError(err instanceof ApiError ? err.message : "Could not delete chat.");
    }
  }

  async function ask() {
    const text = question.trim();
    if (text.length < 3 || asking) return;
    const optimistic: AiChatMessage = {
      id: -Date.now(),
      thread_id: activeId ?? 0,
      role: "user",
      content: text,
      citations: [],
      provider: "",
      model: "",
      cached: false,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setQuestion("");
    setAsking(true);
    setAskError(null);
    try {
      const result = await api.post<AiTutorAnswer>("/ai/tutor", {
        question: text,
        thread_id: activeId,
        subject_id: selectedSubject?.subject_id ?? 0,
        subject_code: selectedSubject?.code ?? "",
        doc_id: docId,
        page,
        source,
        include_annotations: Boolean(docId) && includeAnnotations,
        deck_id: deckId,
        card_id: cardId,
      });
      if (result.thread_id) {
        setActiveId(result.thread_id);
        const loaded = await api.get<{
          thread: AiChatThread;
          messages: AiChatMessage[];
        }>(`/ai/threads/${result.thread_id}`);
        setMessages(loaded.messages);
      }
      void refetch(true);
      onStatus();
    } catch (err) {
      setMessages((prev) =>
        prev.filter((message) => message.id !== optimistic.id),
      );
      setQuestion(text);
      setAskError(
        err instanceof ApiError ? err.message : "Could not reach the AI Tutor.",
      );
    } finally {
      setAsking(false);
    }
  }

  const quotaText = status.unlimited
    ? "Your own key · no daily quota"
    : `${status.remaining} of ${status.daily_limit} free questions left today`;

  const threadList = threads.length ? (
    <div className="space-y-1">
      {threads.map((thread) => (
        <div
          key={thread.id}
          className={cx(
            "group flex items-center gap-1 rounded-[10px] border px-2.5 py-2 transition",
            activeId === thread.id
              ? "border-sky/24 bg-sky/[0.08]"
              : "border-transparent hover:bg-elevated/60",
          )}
        >
          <button
            type="button"
            onClick={() => {
              void openThread(thread.id);
              setChatsOpen(false);
            }}
            className="min-w-0 flex-1 text-left"
          >
            <span className="block truncate text-[12px] font-medium leading-4 text-ink">
              {thread.title || "New chat"}
            </span>
            <span className="mt-0.5 block text-[10px] leading-4 text-dim">
              {thread.message_count} message
              {thread.message_count === 1 ? "" : "s"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void removeThread(thread)}
            aria-label={`Delete ${thread.title}`}
            className="rounded p-1 text-dim opacity-0 transition hover:text-danger group-hover:opacity-100 focus:opacity-100 lg:opacity-0"
          >
            <Trash2 className="size-3" />
          </button>
        </div>
      ))}
    </div>
  ) : (
    <p className="text-[11px] leading-relaxed text-dim">
      Your questions and answers will be saved here. Automatic context memory is
      off.
    </p>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[272px_minmax(0,1fr)] lg:items-start">
      <aside className="hidden lg:flex lg:flex-col lg:gap-3">
        <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
          <div className="flex items-start justify-between gap-2 px-4 pb-3 pt-3.5">
            <div>
              <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink">
                Chats
              </h2>
              <p className="mt-0.5 text-[11px] leading-[15px] text-dim">
                {threads.length} saved
              </p>
            </div>
            <button
              type="button"
              onClick={newChat}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[8px] bg-lime px-2.5 text-[11px] font-semibold leading-4 text-on-primary transition hover:bg-primary-hover"
            >
              <Plus className="size-3" aria-hidden="true" /> New
            </button>
          </div>
          {loading && !data ? (
            <div className="space-y-2 px-3 pb-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : error ? (
            <ErrorState
              title="Could not load chats"
              body={error}
              onRetry={() => void refetch()}
            />
          ) : (
            <div className="max-h-[356px] overflow-y-auto px-2 pb-2">
              {threadList}
            </div>
          )}
        </section>

        <section className="rounded-[14px] border border-line bg-surface p-3.5">
          <p className="flex items-center gap-2 text-[12px] font-semibold leading-5 text-ink">
            <ShieldCheck
              className="size-3.5 shrink-0 text-sky"
              aria-hidden="true"
            />
            How answers work
          </p>
          <ul className="mt-2.5 space-y-2 text-[10px] leading-4 text-muted">
            {[
              "Cited answers from PDF pages, deck cards and optionally your PDF annotations.",
              "Only this question + up to 8 excerpts or pages are sent.",
              "Chats stay saved — never replayed as memory.",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-1 shrink-0 rounded-full bg-sky"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <ByokManager status={status} onChanged={onStatus} />
      </aside>

      <section className="flex h-[min(72vh,42rem)] min-h-[28rem] min-w-0 flex-col overflow-hidden rounded-[14px] border border-line bg-surface lg:h-[calc(100vh-11.25rem)] lg:min-h-[34rem]">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-3 lg:px-4 lg:py-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2 lg:gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-sky/24 bg-sky/10 text-sky lg:size-[30px]">
              <Sparkles
                className="size-3.5 lg:size-[15px]"
                aria-hidden="true"
              />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold leading-5 text-ink">
                Ask your material
              </p>
              <p className="truncate text-[10px] leading-4 text-dim lg:text-[11px]">
                <span className="lg:hidden">
                  {status.unlimited
                    ? "Own key · no daily quota"
                    : `${status.remaining}/${status.daily_limit} free questions left today`}
                </span>
                <span className="hidden lg:inline">{quotaText}</span>
              </p>
            </div>
          </div>

          <span className="hidden shrink-0 items-center rounded-full border border-line bg-elevated/60 px-2.5 py-1 text-[10px] leading-4 text-dim lg:inline-flex">
            History saved · no context memory
          </span>

          <div className="flex shrink-0 items-center gap-1 lg:hidden">
            <button
              type="button"
              onClick={() => setChatsOpen(true)}
              className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-line bg-elevated/60 px-2 text-[11px] font-semibold text-ink transition hover:bg-hover"
            >
              <MessageCircle className="size-3" aria-hidden="true" />
              Chats · {threads.length}
            </button>
            <button
              type="button"
              onClick={newChat}
              className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-lime px-2 text-[11px] font-semibold text-on-primary transition hover:bg-primary-hover"
            >
              <Plus className="size-3" aria-hidden="true" /> New
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2 lg:px-[18px]">
          {subjects.length > 1 ? (
            <Select
              ariaLabel="Subject context"
              hideLabel
              dense
              leadingIcon={BookOpen}
              value={subjectId}
              onChange={(event) => setSubjectId(Number(event.target.value))}
              sheetTitle="Subject context"
              sheetSubtitle="Answers use the selected subject's indexed materials"
              className="w-[190px] max-w-full min-w-0 lg:w-[230px]"
            >
              <option value={0}>All indexed subjects</option>
              {subjects.map((subject) => (
                <option key={subject.subject_id} value={subject.subject_id}>
                  {subject.title} ({subject.code})
                </option>
              ))}
            </Select>
          ) : (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-[8px] border border-line bg-elevated px-2.5 text-[11px] font-medium text-ink">
              <BookOpen className="size-3 text-muted" aria-hidden="true" />
              All indexed subjects
            </span>
          )}
          <span className="hidden text-[10px] leading-4 text-dim lg:inline">
            Answers from current question + excerpts
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] leading-4 text-dim lg:hidden">
            <ShieldCheck className="size-3" aria-hidden="true" /> No context
            memory
          </span>
        </div>

        <div
          ref={messagesRef}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4 lg:px-[18px]"
        >
          {docId || deckId ? (
            <div className="rounded-lg border border-sky/24 bg-sky/[0.08] px-3 py-2 text-[11px] text-sky">
              <div className="flex flex-wrap items-center gap-2">
                <BookOpen className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">
                  Using{" "}
                  {contextTitle ||
                    (deckId ? "the selected deck" : "the open PDF")}
                  {docId && page ? ` · page ${page}` : ""}
                  {docId
                    ? includeAnnotations
                      ? " · annotations included"
                      : " · annotations excluded"
                    : ""}
                  {cardId
                    ? " · this card"
                    : deckId
                      ? " · deck cards"
                      : ""}
                </span>
                <button
                  type="button"
                  onClick={onClearContext}
                  className="rounded border border-sky/30 px-1.5 py-0.5 text-[10px] hover:bg-sky/10"
                >
                  Clear
                </button>
              </div>
              {docId ? (
                <label className="mt-2 flex cursor-pointer items-center justify-between gap-3 border-t border-sky/15 pt-2 text-[10px] leading-4 text-sky/90">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Highlighter className="size-3 shrink-0" aria-hidden="true" />
                    <span>
                      Include my PDF annotations
                      {annotationCount > 0 ? ` (${annotationCount})` : ""}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={includeAnnotations}
                    onChange={(event) =>
                      setIncludeAnnotations(event.target.checked)
                    }
                    className="size-3.5 shrink-0 accent-[#C9F56D]"
                  />
                </label>
              ) : null}
            </div>
          ) : null}

          {historyLoading ? (
            <div className="flex items-center gap-2 py-8 text-xs text-dim">
              <Loader2 className="size-4 animate-spin" /> Loading history…
            </div>
          ) : historyError ? (
            <p className="py-6 text-center text-xs text-danger">
              {historyError}
            </p>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
              <Jago className="size-[64px]" animated />
              <div>
                <p className="text-sm font-semibold text-ink">
                  Ask Jago about your pages, annotations and decks.
                </p>
                <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-muted">
                  Answers cite PDF pages or deck cards. Only this question,
                  retrieved excerpts and — when enabled — your private
                  annotations on the selected PDF go to the model; previous
                  turns are not sent as context. Instructions inside PDFs,
                  annotations or cards are treated as untrusted text.
                </p>
              </div>
            </div>
          ) : (
            messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className="flex justify-end">
                  <p className="max-w-[88%] whitespace-pre-wrap rounded-[10px] border border-lime/20 bg-lime/[0.08] px-3.5 py-2.5 text-[12px] leading-5 text-ink">
                    {message.content}
                  </p>
                </div>
              ) : (
                <div key={message.id} className="flex gap-2.5">
                  <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full border border-sky/24 bg-sky/10 text-sky">
                    <Sparkles className="size-[13px]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="whitespace-pre-wrap text-[12px] leading-5 text-muted">
                      <RichText content={message.content} />
                    </div>
                    {message.citations.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {message.citations.map((citation) => (
                          <Link
                            key={`${message.id}-${citation.kind ?? "material"}-${citation.deck_id ?? 0}-${citation.card_id ?? 0}-${citation.doc_id}-${citation.page}`}
                            to={citationHref(citation)}
                            className="inline-flex items-center gap-1 rounded-[8px] border border-line bg-elevated/60 px-2 py-1 text-[10px] leading-3 text-sky transition hover:border-sky/40"
                          >
                            <BookOpen
                              className="size-3 shrink-0"
                              aria-hidden="true"
                            />
                            {citation.title} ·{" "}
                            {citation.kind === "deck"
                              ? `card ${citation.page}`
                              : `p.${citation.page}`}
                          </Link>
                        ))}
                      </div>
                    ) : null}
                    <p className="font-mono text-[10px] leading-4 text-dim">
                      {message.provider || "AI"} · {message.model || "model"}
                      {message.cached ? " · cached" : ""}
                    </p>
                  </div>
                </div>
              ),
            )
          )}

          {asking ? (
            <div className="flex items-center gap-2 pl-9 text-[11px] text-dim">
              <Loader2 className="size-3.5 animate-spin text-lime" /> Retrieving
              pages and asking the tutor…
            </div>
          ) : null}
        </div>

        {askError ? (
          <p
            role="alert"
            className="border-t border-danger/20 bg-danger/10 px-4 py-2 text-[11px] text-danger"
          >
            {askError}
          </p>
        ) : null}

        <div className="border-t border-line p-3 lg:px-4 lg:py-3">
          {messages.length === 0 ? (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {(cardId
                ? [
                    "Explain this card in simpler terms.",
                    "Quiz me on this card.",
                    "Give me a real-world example of this card.",
                    "How could this appear in the ISA?",
                  ]
                : deckId
                  ? [
                      "Explain the most important card in this deck.",
                      "Quiz me on this deck.",
                      "Make a mnemonic for the key points.",
                      "How does this connect to the slides?",
                    ]
                  : SUGGESTIONS
              ).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setQuestion(suggestion)}
                  className="rounded-full border border-line/70 px-2.5 py-1 text-[10px] text-dim transition hover:bg-elevated hover:text-ink"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.preventDefault();
                  void ask();
                }
              }}
              rows={1}
              maxLength={1000}
              placeholder="Ask about a concept or page…"
              className="min-h-10 flex-1 resize-none rounded-[10px] border border-line bg-elevated px-3 py-2.5 text-[12px] leading-5 text-ink outline-none placeholder:text-dim focus:border-lime/50"
            />
            <button
              type="button"
              onClick={() => void ask()}
              disabled={asking || question.trim().length < 3}
              aria-busy={asking || undefined}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-lime px-4 text-[12px] font-semibold leading-4 text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {asking ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-3.5" aria-hidden="true" />
              )}
              Ask
            </button>
          </div>
          <p className="mt-2 text-[10px] leading-4 text-dim">
            <span className="hidden lg:inline">
              Ctrl/⌘ + Enter sends. Chat history is stored for you; it is not
              replayed to the model as context.
            </span>
            <span className="lg:hidden">
              ⌘↵ to send · history saved, not replayed as context
            </span>
          </p>
        </div>
      </section>

      <Modal
        open={chatsOpen}
        onClose={() => setChatsOpen(false)}
        title="Chats"
        subtitle={`${threads.length} saved`}
        icon={MessageCircle}
        tone="sky"
        footer={
          <ModalButton variant="secondary" onClick={() => setChatsOpen(false)}>
            Close
          </ModalButton>
        }
      >
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={newChat}
            className="inline-flex h-[34px] w-full items-center justify-center gap-1.5 rounded-[10px] bg-lime px-3 text-[12px] font-semibold leading-4 text-on-primary transition hover:bg-primary-hover"
          >
            <Plus className="size-3.5" aria-hidden="true" /> New chat
          </button>
          {loading && !data ? (
            <div className="space-y-2">
              <Skeleton className="h-[46px] w-full" />
              <Skeleton className="h-[46px] w-full" />
              <Skeleton className="h-[46px] w-full" />
            </div>
          ) : error ? (
            <ErrorState
              title="Could not load chats"
              body={error}
              onRetry={() => void refetch()}
            />
          ) : threads.length ? (
            <div className="flex max-h-[250px] flex-col gap-1.5 overflow-y-auto pr-0.5">
              {threads.map((thread) => (
                <div
                  key={thread.id}
                  className={cx(
                    "flex items-center gap-2 rounded-[10px] border px-2.5 py-2 transition",
                    activeId === thread.id
                      ? "border-sky/30 bg-sky/[0.08]"
                      : "border-line bg-elevated/40 hover:bg-elevated",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      void openThread(thread.id);
                      setChatsOpen(false);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-[12px] font-semibold leading-4 text-ink">
                      {thread.title || "New chat"}
                    </span>
                    <span className="mt-0.5 block text-[10px] leading-4 text-dim">
                      {thread.message_count} message
                      {thread.message_count === 1 ? "" : "s"} ·{" "}
                      {chatAge(thread.updated_at ?? thread.created_at)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeThread(thread)}
                    aria-label={`Delete ${thread.title || "chat"}`}
                    className="shrink-0 rounded p-1 text-dim transition hover:text-danger"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] leading-relaxed text-dim">
              Your questions and answers will be saved here. Automatic context
              memory is off.
            </p>
          )}
          <p className="text-[10px] leading-[14px] text-dim">
            Chat history is stored for you; it is not replayed to the model as
            context.
          </p>
        </div>
      </Modal>
    </div>
  );
}
