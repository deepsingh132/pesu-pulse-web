import {
  Info,
  Lock,
  Megaphone,
  MessageCircle,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Button, Card, EmptyState, ErrorState, Skeleton, cx } from "../components/ui";
import {
  ClassPulse,
  SectionDoubts,
  SectionPolls,
  SectionPosts,
  SectionSharedDecks,
} from "../components/section";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { initials, pct, relativeTime } from "../lib/format";
import type {
  SectionMember,
  SectionNotice,
  SectionPayload,
  SectionPulse,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const TABS = [
  ["pulse", "Pulse"],
  ["directory", "Directory"],
  ["polls", "Polls"],
  ["lost", "Lost & found"],
  ["groups", "Study groups"],
  ["doubts", "Doubts"],
  ["decks", "Decks"],
] as const;

type SectionTab = (typeof TABS)[number][0];

function Avatar({
  member,
}: {
  member: Pick<SectionMember, "photo" | "name" | "is_self">;
}) {
  const [broken, setBroken] = useState(false);
  if (member.photo && !broken) {
    return (
      <img
        src={member.photo}
        alt=""
        onError={() => setBroken(true)}
        className="size-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      className={cx(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
        member.is_self ? "bg-lime/15 text-lime" : "bg-sky/10 text-sky",
      )}
    >
      {initials(member.name)}
    </span>
  );
}

function SidebarHeader({
  icon,
  title,
  subtitle,
  tone,
  pill,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  tone: "lime" | "amber" | "sky";
  pill: string;
}) {
  const tones = {
    lime: "border-lime/20 bg-lime/10 text-lime",
    amber: "border-amber/20 bg-amber/10 text-amber",
    sky: "border-sky/20 bg-sky/10 text-sky",
  } as const;
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line/70 px-4 py-4">
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cx(
            "flex size-9 shrink-0 items-center justify-center rounded-[10px] border",
            tones[tone],
          )}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold leading-5 text-ink">{title}</h2>
          <p className="mt-0.5 text-[11px] leading-4 text-dim">{subtitle}</p>
        </div>
      </div>
      <span className="shrink-0 rounded-full border border-line bg-elevated px-2.5 py-1 text-[10px] font-medium leading-4 text-muted">
        {pill}
      </span>
    </div>
  );
}

function Leaderboard({ data }: { data: SectionPayload["leaderboard"] }) {
  return (
    <Card className="overflow-hidden">
      <SidebarHeader
        icon={<Trophy className="size-4" />}
        title="Attendance leaders"
        subtitle="Students who opted in to share"
        tone="amber"
        pill={`${data.sharing} sharing`}
      />
      {data.entries.length === 0 ? (
        <EmptyState
          title="Nobody is sharing yet"
          body="Turn on “Share my attendance percentage” in Settings to appear here."
        />
      ) : (
        <div className="divide-y divide-line/60">
          {data.entries.map((entry) => (
            <div
              key={entry.id}
              className={cx(
                "flex items-center gap-2.5 px-4 py-2.5",
                entry.is_self && "bg-lime/[0.05]",
              )}
            >
              <span className="w-3.5 shrink-0 text-center font-mono text-[10px] leading-4 text-dim">
                {entry.rank}
              </span>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky/10 text-[9px] font-semibold text-sky">
                {initials(entry.name)}
              </span>
              <p className="min-w-0 flex-1 truncate text-[12px] leading-4 text-ink">
                {entry.name}
                {entry.is_self ? (
                  <span className="ml-1.5 inline-flex rounded-full bg-lime/15 px-1.5 py-0.5 text-[8px] font-semibold uppercase leading-3 tracking-wider text-lime">
                    you
                  </span>
                ) : null}
              </p>
              <span className="shrink-0 font-mono text-[11px] font-semibold leading-4 text-lime">
                {pct(entry.percentage)}
              </span>
            </div>
          ))}
        </div>
      )}
      {data.entries.length > 0 && !data.you_share ? (
        <p className="border-t border-line/70 px-4 py-3 text-[10px] leading-4 text-dim">
          You are not in this list yet — enable “Share my attendance percentage”
          in Settings to join.
        </p>
      ) : null}
    </Card>
  );
}

const NOTICE_DOTS = ["#c9f56d", "#ff7d72", "#7cc7ff", "#f5c451"];

function Notices({ sectionShort }: { sectionShort: string }) {
  const toast = useToast();
  const { data, loading, refetch } = useApi<{ notices: SectionNotice[] }>(
    "/section/notices",
    { pollMs: 60_000 },
  );
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);

  async function post() {
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    try {
      await api.post("/section/notices", { body: text });
      setBody("");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not post", "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    try {
      await api.del(`/section/notices/${id}`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete", "error");
    }
  }

  const notices = data?.notices ?? [];
  const visibleOnMobile = showAll ? notices.length : Math.min(4, notices.length);

  return (
    <section
      id="notices"
      aria-labelledby="notices-heading"
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#3a2c20] bg-[#1c1712] shadow-[0_18px_40px_-28px_rgba(0,0,0,0.9)]"
    >
      <div className="px-3.5 py-4 sm:px-4">
        <div className="mb-3.5 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-[#5a4430] bg-[#3a2b1d] text-[#e9c98f] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
            >
              <Megaphone className="size-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="notices-heading"
                className="text-[14px] font-semibold leading-5 text-[#f6ecda]"
              >
                Section notices
              </h2>
              <p className="mt-0.5 text-[11px] leading-4 text-[#b9a98f]">
                Small announcements for {sectionShort} — visible only to your
                section
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-[#5a4430] bg-[#2a2118] px-3 py-1 text-[10px] font-semibold leading-4 text-[#e8d9bf]">
            {notices.length} pinned
          </span>
        </div>

        <form
          className="notice-paper mb-4 rounded-xl p-1.5 sm:mb-5"
          onSubmit={(event) => {
            event.preventDefault();
            void post();
          }}
        >
          <div className="flex items-center gap-1.5">
            <label htmlFor="notice-composer" className="sr-only">
              Pin a new notice
            </label>
            <textarea
              id="notice-composer"
              aria-describedby="notice-composer-hint"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Pin a notice — lab moved to A 506, quiz on Friday…"
              maxLength={1000}
              rows={1}
              className="min-h-10 min-w-0 flex-1 resize-none rounded-lg border border-[#d3c7b0] bg-[#fffdf8] px-3 py-2 text-[13px] leading-5 text-[#2f2a22] outline-none transition placeholder:text-[#958a77] focus:border-[#a89a7d]"
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void post();
                }
              }}
            />
            <Button
              type="submit"
              loading={busy}
              disabled={!body.trim()}
              className="min-h-0 h-10 shrink-0 rounded-lg px-3 text-[11px] font-semibold sm:px-4"
            >
              <Send className="size-3.5" />
              Pin notice
            </Button>
          </div>
          <p id="notice-composer-hint" className="sr-only">
            Enter pins it, Shift+Enter adds a line. You can remove your own
            notices; staff can remove any.
          </p>
        </form>

        {loading && !data ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="notice-paper h-28 rounded-xl p-4"
              >
                <div className="h-2.5 w-2/3 animate-pulse rounded bg-[#ddd0b8]" />
                <div className="mt-2 h-2.5 w-1/2 animate-pulse rounded bg-[#e5d9c3]" />
              </div>
            ))}
          </div>
        ) : notices.length === 0 ? (
          <div className="notice-paper mx-auto max-w-sm rounded-xl px-5 py-6 text-center">
            <p className="text-sm font-semibold text-[#2f2a22]">
              Nothing pinned yet
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6f6555]">
              Be the first to leave a note for your section.
            </p>
          </div>
        ) : (
          <>
            <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {notices.map((notice, index) => (
                <article
                  key={notice.id}
                  className={cx(
                    "notice-paper relative min-w-0 flex-col rounded-xl px-3.5 pb-3 pt-3.5",
                    index >= 4 && !showAll ? "hidden sm:flex" : "flex",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    {notice.is_official ? (
                      <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#2e5a1d] px-2 py-0.5 text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-[#e9f7d0]">
                        <span
                          aria-hidden
                          className="size-1.5 rounded-full bg-[#b7e36a]"
                        />
                        {notice.pinned ? "Official · pinned" : "Official"}
                      </span>
                    ) : (
                      <span className="inline-flex w-fit items-center gap-1.5 text-[9px] font-semibold uppercase leading-3 tracking-[0.12em] text-[#8c7d67]">
                        <span
                          aria-hidden
                          className="size-1.5 rounded-full"
                          style={{
                            backgroundColor:
                              NOTICE_DOTS[notice.id % NOTICE_DOTS.length],
                          }}
                        />
                        Note
                      </span>
                    )}
                    {notice.can_delete ? (
                      <button
                        type="button"
                        aria-label={`Delete notice by ${notice.author_name}`}
                        onClick={() => void remove(notice.id)}
                        className="-mr-1 -mt-1 shrink-0 rounded-lg p-1.5 text-[#9b8e7a] transition hover:bg-[#ecdcc2] hover:text-[#a12a22]"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-[1.45] text-[#2c251b]">
                    {notice.body}
                  </p>
                  <p className="mt-3 text-[10px] leading-4 text-[#7c7160]">
                    <span className="font-semibold text-[#5a5041]">
                      {notice.author_name}
                    </span>
                    {notice.is_mine ? " · you" : ""} ·{" "}
                    {relativeTime(notice.created_at)}
                  </p>
                </article>
              ))}
              <article className="hidden min-w-0 items-start gap-2.5 rounded-xl border border-[#3f3122] bg-[#231c15] p-3.5 sm:flex">
                <Info className="mt-0.5 size-3.5 shrink-0 text-[#b7a88e]" />
                <div>
                  <p className="text-[11px] font-semibold leading-4 text-[#f0e4d0]">
                    Board etiquette
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#b9a98f]">
                    Keep it short and useful for {sectionShort}. You can remove
                    your own notes; staff can remove any note.
                  </p>
                </div>
              </article>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2 text-[10px] leading-4 text-[#b9a98f] sm:hidden">
              <span>
                Showing {visibleOnMobile} of {notices.length} pinned
              </span>
              {notices.length > 4 ? (
                <button
                  type="button"
                  onClick={() => setShowAll((value) => !value)}
                  className="font-semibold text-lime"
                >
                  {showAll ? "Show fewer" : "View all notices →"}
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function ClassmatesPage() {
  const { data, loading, error, refetch } = useApi<SectionPayload>("/section", {
    pollMs: 60_000,
  });
  const embedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("embed");
  const section = data?.section;
  const members = data?.members ?? [];
  const [tab, setTab] = useState<SectionTab>("pulse");
  const activeTab = section ? tab : "directory";
  const { data: pulse, loading: pulseLoading } = useApi<SectionPulse>(
    section ? "/section/pulse" : null,
    { pollMs: 120_000 },
  );

  const sectionShort =
    section?.class_name?.trim() || section?.label?.trim() || "your section";
  const sectionChip = section?.label || section?.class_name || "Your section";

  function countFor(key: SectionTab): number | null {
    if (!pulse) return null;
    switch (key) {
      case "polls":
        return pulse.counts.polls;
      case "lost":
        return pulse.counts.lost_found;
      case "groups":
        return pulse.counts.study_groups;
      case "doubts":
        return pulse.counts.doubts;
      case "decks":
        return pulse.counts.shared_decks;
      default:
        return null;
    }
  }

  const subtitle = section
    ? `${sectionShort} · ${members.length} classmate${
        members.length === 1 ? "" : "s"
      }, notices, polls and shared study tools in one place.`
    : "Everyone from your division who uses PESU Pulse.";

  return (
    <div className="space-y-4">
      <header>
        <div className="flex items-start justify-between gap-3 sm:items-end">
          <div className="min-w-0">
            <h1 className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink sm:text-[30px] sm:leading-9 sm:tracking-[-0.02em]">
              Section
            </h1>
            <p className="mt-0.5 hidden max-w-2xl text-[13px] leading-5 text-muted sm:block">
              {subtitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {section ? (
              <span className="hidden h-6 items-center rounded-full border border-line bg-elevated px-3 text-[11px] font-semibold leading-4 text-muted sm:inline-flex">
                {sectionChip}
              </span>
            ) : null}
            <Link
              to={`/chat${embedded ? "?embed=1" : ""}`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-elevated px-3 text-[11px] font-medium leading-4 text-ink transition hover:border-lime/30 sm:h-8"
            >
              <MessageCircle className="size-3.5" />
              Open chat
            </Link>
          </div>
        </div>
        <p className="mt-0.5 text-[13px] leading-5 text-muted sm:hidden">
          {subtitle}
        </p>
      </header>

      {section ? (
        <div
          role="tablist"
          aria-label="Section areas"
          className="flex flex-wrap gap-2 md:gap-1 md:rounded-xl md:border md:border-line md:bg-surface md:p-1"
        >
          {TABS.map(([key, label]) => {
            const active = tab === key;
            const count = countFor(key);
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={cx(
                  "inline-flex h-9 min-w-0 grow basis-[calc(25%_-_6px)] items-center justify-center gap-0.5 rounded-[10px] border px-0.5 text-[11px] font-semibold leading-4 transition md:basis-0 md:gap-1.5 md:border-transparent md:bg-transparent md:px-2",
                  active
                    ? "border-lime/25 bg-lime/10 text-lime md:border-transparent md:bg-elevated md:text-ink md:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
                    : "border-line bg-surface text-muted hover:text-ink md:border-transparent",
                )}
              >
                <span className="truncate">{label}</span>
                {count != null && count > 0 ? (
                  <span
                    className={cx(
                      "shrink-0 text-[10px] font-medium leading-4 md:rounded-full md:px-1.5 md:py-0.5 md:text-[9px] md:leading-3",
                      active
                        ? "text-lime md:bg-lime/10"
                        : "text-muted md:bg-elevated",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {activeTab === "pulse" ? (
        <div className="space-y-4">
          <ClassPulse
            pulse={pulse}
            loading={pulseLoading}
            sectionShort={sectionShort}
          />
          {section ? <Notices sectionShort={sectionShort} /> : null}
          <p className="flex items-start gap-1.5 px-1 text-[10px] leading-4 text-dim">
            <Info className="mt-0.5 size-3 shrink-0" />
            <span>
              <span className="hidden sm:inline">
                Section content is visible only to students in your division.
                Attendance percentages stay private unless shared.
              </span>
              <span className="sm:hidden">
                Section content is visible only to {sectionShort}. Attendance
                stays private unless shared.
              </span>
            </span>
          </p>
        </div>
      ) : tab === "polls" ? (
        <SectionPolls sectionShort={sectionShort} />
      ) : tab === "lost" ? (
        <SectionPosts kind="lost_found" sectionShort={sectionShort} />
      ) : tab === "groups" ? (
        <SectionPosts kind="study_group" sectionShort={sectionShort} />
      ) : tab === "doubts" ? (
        <SectionDoubts sectionShort={sectionShort} />
      ) : tab === "decks" ? (
        <SectionSharedDecks />
      ) : null}

      {activeTab === "directory" ? (
        section ? (
          <div className="space-y-3">
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_336px] xl:items-start">
              <Card>
                <div className="flex items-start justify-between gap-3 border-b border-line/70 px-4 py-4 sm:px-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-lime/20 bg-lime/10 text-lime">
                      <Users className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-[14px] font-semibold leading-5 text-ink">
                        {section.label || "Your section"}
                      </h2>
                      <p className="mt-0.5 text-[11px] leading-4 text-dim">
                        <span className="sm:hidden">
                          {members.length}{" "}
                          {members.length === 1 ? "student" : "students"}
                          {data?.leaderboard
                            ? ` · ${data.leaderboard.sharing} sharing attendance`
                            : ""}
                        </span>
                        <span className="hidden sm:inline">
                          {members.length}{" "}
                          {members.length === 1 ? "student" : "students"} on
                          PESU Pulse
                          {data?.leaderboard
                            ? ` · ${data.leaderboard.sharing} sharing attendance`
                            : ""}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-line bg-elevated px-2.5 py-1 text-[10px] font-medium leading-4 text-muted">
                    {members.length}
                    <span className="hidden sm:inline"> students</span>
                  </span>
                </div>
                {loading && !data ? (
                  <div className="space-y-2 p-4">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : members.length === 0 ? (
                  <EmptyState
                    title="No classmates yet"
                    body={data?.reason ?? undefined}
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 sm:p-4">
                    {members.map((member) => (
                      <div
                        key={member.id}
                        className={cx(
                          "flex min-w-0 items-center gap-2.5 rounded-xl border p-2 sm:p-2.5",
                          member.is_self
                            ? "border-lime/30 bg-lime/[0.05]"
                            : "border-line bg-elevated/40",
                        )}
                      >
                        <Avatar member={member} />
                        <div className="min-w-0 flex-1">
                          <p className="flex min-w-0 items-center gap-1.5 text-[12px] font-medium leading-4 text-ink">
                            <Link
                              to={`/pulse/${member.id}`}
                              className="truncate hover:text-lime hover:underline"
                            >
                              {member.name}
                            </Link>
                            {member.is_self ? (
                              <span className="shrink-0 rounded-full bg-lime/15 px-1.5 py-0.5 text-[8px] font-semibold uppercase leading-3 tracking-wider text-lime">
                                you
                              </span>
                            ) : null}
                            {member.online ? (
                              <span
                                data-tooltip="Online"
                                className="size-1.5 shrink-0 rounded-full bg-lime"
                              >
                                <span className="sr-only">Online</span>
                              </span>
                            ) : null}
                            {member.is_admin ? (
                              <span className="shrink-0 rounded-full bg-elevated px-1.5 py-0.5 text-[8px] font-medium uppercase leading-3 tracking-wider text-dim">
                                admin
                              </span>
                            ) : null}
                          </p>
                          <p
                            className="mt-0.5 truncate text-[10px] leading-4 text-dim"
                            data-tooltip={
                              member.last_sync_at
                                ? `Synced ${relativeTime(member.last_sync_at)}`
                                : "Never synced"
                            } data-tooltip-variant="overflow"
                          >
                            {member.srn ?? "SRN hidden"}
                            <span className="sr-only">
                              {member.online
                                ? " · online"
                                : member.last_seen_at
                                  ? ` · last seen ${relativeTime(member.last_seen_at)}`
                                  : ""}
                              {member.last_sync_at
                                ? ` · synced ${relativeTime(member.last_sync_at)}`
                                : " · never synced"}
                            </span>
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                          {member.attendance ? (
                            <>
                              <p className="font-mono text-[12px] font-semibold leading-4 text-lime">
                                {pct(member.attendance.percentage)}
                              </p>
                              <p className="text-[10px] leading-3 text-dim">
                                {member.attendance.attended}/
                                {member.attendance.total}
                              </p>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] leading-3 text-dim">
                              <Lock className="size-3 shrink-0" />
                              <span className="max-w-[64px] text-right leading-[1.15]">
                                private attendance
                              </span>
                            </span>
                          )}
                          {!member.is_self ? (
                            member.can_message === false ? (
                              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] leading-3 text-danger">
                                <Lock className="size-3" />
                                {member.blocked_by_me
                                  ? "blocked"
                                  : "unavailable"}
                              </span>
                            ) : (
                              <Link
                                to={`/chat?dm=${member.id}${
                                  embedded ? "&embed=1" : ""
                                }`}
                                className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium leading-3 text-sky hover:underline"
                              >
                                <MessageCircle className="size-3" />
                                Message
                              </Link>
                            )
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <aside className="space-y-3">
                {data?.leaderboard ? <Leaderboard data={data.leaderboard} /> : null}
                <Card className="p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-sky/20 bg-sky/10 text-sky">
                      <ShieldCheck className="size-4" />
                    </span>
                    <h2 className="text-[14px] font-semibold leading-5 text-ink">
                      Private by default
                    </h2>
                  </div>
                  <p className="mt-3 text-[11px] leading-relaxed text-muted">
                    Attendance stays hidden until a student opts in. Photos
                    follow each student's Settings → Profile photo choice.
                  </p>
                  <Link
                    to="/settings#settings-privacy"
                    className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-sky hover:underline"
                  >
                    <Settings className="size-3.5" />
                    Manage sharing in Settings
                  </Link>
                </Card>
              </aside>
            </div>
            <p className="px-1 text-[10px] leading-4 text-dim">
              <span className="hidden sm:inline">
                Section directory only lists students in your division who have
                joined PESU Pulse.
              </span>
              <span className="sm:hidden">
                Section directory only lists students in {sectionShort} who have
                joined PESU Pulse.
              </span>
            </p>
          </div>
        ) : loading ? (
          <Skeleton className="h-40 w-full rounded-2xl" />
        ) : (
          <Card>
            {error ? (
              <ErrorState
                title="Could not load your section"
                body={error}
                onRetry={() => void refetch()}
              />
            ) : (
              <EmptyState
                title="Section not available"
                body={
                  data?.reason ??
                  "Link your PESU account, then sync once so your branch and division come through."
                }
              />
            )}
          </Card>
        )
      ) : null}
    </div>
  );
}
