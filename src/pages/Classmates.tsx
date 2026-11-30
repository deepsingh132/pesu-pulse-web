import { GraduationCap, Lock, Megaphone, MessageCircle, Send, Trash2, Trophy, Users } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
} from "../components/ui";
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
import type { SectionMember, SectionNotice, SectionPayload } from "../lib/types";
import { useApi } from "../lib/useApi";

function Avatar({ member }: { member: Pick<SectionMember, "photo" | "name"> }) {
  const [broken, setBroken] = useState(false);
  if (member.photo && !broken) {
    return (
      <img
        src={member.photo}
        alt=""
        onError={() => setBroken(true)}
        className="size-10 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-semibold text-ink">
      {initials(member.name)}
    </span>
  );
}

const MEDAL = ["text-lime", "text-ink", "text-amber"];

function Leaderboard({ data }: { data: SectionPayload["leaderboard"] }) {
  return (
    <Card>
      <CardHeader
        title="Section leaderboard"
        subtitle="Ranked by overall attendance, among classmates who chose to share it"
        icon={<Trophy className="size-4" />}
        action={
          <Badge tone="muted">
            {data.sharing} sharing
          </Badge>
        }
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
              className={`flex items-center gap-3 px-5 py-2.5 ${
                entry.is_self ? "bg-lime/[0.04]" : ""
              }`}
            >
              <span
                className={`w-6 shrink-0 text-center font-mono text-sm font-semibold ${
                  MEDAL[entry.rank - 1] ?? "text-dim"
                }`}
              >
                {entry.rank}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">
                  {entry.name}
                  {entry.is_self ? (
                    <span className="ml-1.5 rounded bg-lime/15 px-1 py-0.5 text-[9px] uppercase tracking-wider text-lime">
                      you
                    </span>
                  ) : null}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-line/70">
                    <div
                      className="h-full rounded-full bg-lime/70"
                      style={{ width: `${Math.min(100, entry.percentage)}%` }}
                    />
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-muted">
                    {entry.attended}/{entry.total}
                  </span>
                </div>
              </div>
              <span className="w-14 shrink-0 text-right font-mono text-sm font-semibold text-lime">
                {pct(entry.percentage)}
              </span>
            </div>
          ))}
        </div>
      )}
      {data.entries.length > 0 && !data.you_share ? (
        <p className="border-t border-line/70 px-5 py-3 text-[11px] text-dim">
          You are not in this list yet — enable “Share my attendance percentage” in
          Settings to join.
        </p>
      ) : null}
    </Card>
  );
}

const NOTICE_TILTS = [-1.1, 0.8, -0.5, 1.2, -0.9, 0.5];
const NOTICE_PINS = ["#c9f56d", "#ff7d72", "#7cc7ff", "#f5c451"];

function Notices() {
  const toast = useToast();
  const { data, loading, refetch } = useApi<{ notices: SectionNotice[] }>(
    "/section/notices",
    { pollMs: 60_000 },
  );
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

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

  return (
    <section
      id="notices"
      aria-labelledby="notices-heading"
      className="scroll-mt-24 overflow-hidden rounded-3xl border border-[#4b3726] bg-[#241a12] shadow-[0_18px_40px_-28px_rgba(0,0,0,0.9)]"
    >
      <div className="cork-board px-4 py-5 sm:px-6 sm:py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#6b5138] bg-[#3b2b1d] text-[#e8d9bf] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            >
              <Megaphone className="size-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="notices-heading"
                className="text-[15px] font-semibold leading-tight text-[#f6ecda]"
              >
                Section notices
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#cfbda1]">
                Small announcements for your division — visible only to your section
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[#6b5138] bg-[#3b2b1d]/90 px-3 py-1 text-[11px] font-semibold text-[#f0e3cd]">
            {notices.length} pinned
          </span>
        </div>

        <form
          className="notice-paper mb-6 rounded-xl p-3.5 sm:p-4"
          style={{ "--tilt": "-0.35deg" } as CSSProperties}
          onSubmit={(event) => {
            event.preventDefault();
            void post();
          }}
        >
          <label
            htmlFor="notice-composer"
            className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7c7160]"
          >
            Pin a new notice
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
            <textarea
              id="notice-composer"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Lab moved to A 506, quiz on Friday…"
              maxLength={1000}
              rows={2}
              className="min-h-11 w-full resize-y rounded-lg border border-[#d3c7b0] bg-[#fffdf8] px-3 py-2 text-sm leading-relaxed text-[#2f2a22] outline-none transition placeholder:text-[#8c8270] focus:border-[#a89a7d]"
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void post();
                }
              }}
            />
            <Button
              type="submit"
              onClick={() => void post()}
              loading={busy}
              disabled={!body.trim()}
              className="shrink-0"
            >
              <Send className="size-3.5" />
              Pin notice
            </Button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-[#7c7160]">
            Enter pins it, Shift+Enter adds a line. In this demo you can remove
            your own notices.
          </p>
        </form>

        {loading && !data ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="notice-paper h-28 rounded-xl p-4"
                style={{ "--tilt": `${NOTICE_TILTS[index]}deg` } as CSSProperties}
              >
                <div className="h-2.5 w-2/3 animate-pulse rounded bg-[#ddd0b8]" />
                <div className="mt-2 h-2.5 w-1/2 animate-pulse rounded bg-[#e5d9c3]" />
              </div>
            ))}
          </div>
        ) : notices.length === 0 ? (
          <div
            className="notice-paper mx-auto max-w-sm rounded-xl px-5 py-6 text-center"
            style={{ "--tilt": "0.6deg" } as CSSProperties}
          >
            <p className="text-sm font-semibold text-[#2f2a22]">
              Nothing pinned yet
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6f6555]">
              Be the first to leave a note for your section.
            </p>
          </div>
        ) : (
          <div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
            {notices.map((notice) => {
              const tilt = NOTICE_TILTS[notice.id % NOTICE_TILTS.length];
              const taped = notice.id % 3 === 2;
              const pin = NOTICE_PINS[notice.id % NOTICE_PINS.length];
              return (
                <article
                  key={notice.id}
                  className="notice-paper relative flex min-w-0 flex-col rounded-xl px-4 pb-3 pt-5"
                  style={
                    {
                      "--tilt": `${tilt}deg`,
                      "--pin": pin,
                    } as CSSProperties
                  }
                >
                  {taped ? (
                    <span aria-hidden className="notice-tape" />
                  ) : (
                    <span aria-hidden className="notice-pin" />
                  )}
                  {notice.is_official ? (
                    <span className="mb-2 inline-flex w-fit items-center rounded-full bg-[#2f5d1f] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#f6ecda]">
                      {notice.pinned ? "Official · pinned" : "Official"}
                    </span>
                  ) : null}
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#2f2a22]">
                    {notice.body}
                  </p>
                  <div className="mt-3 flex items-end justify-between gap-2 border-t border-[#e2d6bf] pt-2">
                    <p className="min-w-0 text-[10px] leading-snug text-[#6f6555]">
                      <span className="font-semibold text-[#4a4337]">
                        {notice.author_name}
                      </span>
                      {notice.is_mine ? " · you" : ""}
                      <span className="block">{relativeTime(notice.created_at)}</span>
                    </p>
                    {notice.can_delete ? (
                      <button
                        type="button"
                        aria-label={`Delete notice by ${notice.author_name}`}
                        onClick={() => void remove(notice.id)}
                        className="shrink-0 rounded-lg p-1.5 text-[#8c8270] transition hover:bg-[#ecdcc2] hover:text-[#a12a22]"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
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
  const [tab, setTab] = useState<
    "pulse" | "directory" | "polls" | "lost" | "groups" | "doubts" | "decks"
  >("pulse");
  const activeTab = section ? tab : "directory";

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Section</h1>
          <p className="mt-1 text-sm text-muted">
            Everyone from your division who uses PESU Pulse.
          </p>
        </div>
        <Link to={`/chat${embedded ? "?embed=1" : ""}`}>
          <Button variant="secondary" size="sm">
            <MessageCircle className="size-3.5" />
            Open chat
          </Button>
        </Link>
      </header>

      {section ? (
      <div
        role="tablist"
        aria-label="Section areas"
        className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1"
      >
        {(
          [
            ["pulse", "Pulse"],
            ["directory", "Directory"],
            ["polls", "Polls"],
            ["lost", "Lost & found"],
            ["groups", "Study groups"],
            ["doubts", "Doubts"],
            ["decks", "Decks"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`min-h-10 shrink-0 rounded-lg px-3 text-[11px] font-medium transition ${
              tab === key
                ? "bg-elevated text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]"
                : "text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      ) : null}

      {activeTab === "pulse" ? (
        <div className="space-y-4">
          <ClassPulse />
          {section ? <Notices /> : null}
        </div>
      ) : tab === "polls" ? (
        <SectionPolls />
      ) : tab === "lost" ? (
        <SectionPosts kind="lost_found" />
      ) : tab === "groups" ? (
        <SectionPosts kind="study_group" />
      ) : tab === "doubts" ? (
        <SectionDoubts />
      ) : tab === "decks" ? (
        <SectionSharedDecks />
      ) : null}

      {activeTab === "directory" ? (
        <>
      {section ? (
        <Card>
          <CardHeader
            title={section.label || "Your section"}
            subtitle={`${section.class_name ?? "Current semester"} · ${members.length} ${
              members.length === 1 ? "student" : "students"
            } on PESU Pulse`}
            icon={<Users className="size-4" />}
            action={<Badge tone="lime">{section.section ?? "—"}</Badge>}
          />
          {loading && !data ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : members.length === 0 ? (
            <EmptyState title="No classmates yet" body={data?.reason ?? undefined} />
          ) : (
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {members.map((member) => (
                <div
                  key={member.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 ${
                    member.is_self
                      ? "border-lime/30 bg-lime/[0.035]"
                      : "border-line bg-elevated/40"
                  }`}
                >
                  <Avatar member={member} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium text-ink">
                      <Link
                        to={`/pulse/${member.id}`}
                        className="truncate hover:text-lime hover:underline"
                      >
                        {member.name}
                      </Link>
                      {member.is_self ? (
                        <span className="rounded bg-lime/15 px-1 py-0.5 text-[9px] uppercase tracking-wider text-lime">
                          you
                        </span>
                      ) : null}
                    </p>
                    <p className="truncate text-[11px] text-dim">
                      {member.srn ?? "SRN hidden"}
                      {member.online
                        ? " · online"
                        : member.last_seen_at
                          ? ` · last seen ${relativeTime(member.last_seen_at)}`
                          : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {member.attendance ? (
                      <>
                        <p className="font-mono text-sm font-semibold text-lime">
                          {pct(member.attendance.percentage)}
                        </p>
                        <p className="text-[10px] text-dim">
                          {member.attendance.attended}/{member.attendance.total}
                        </p>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] text-dim">
                        <Lock className="size-3" />
                        private
                      </span>
                    )}
                    <p className="mt-0.5 text-[9px] text-dim">
                      {member.last_sync_at
                        ? relativeTime(member.last_sync_at)
                        : "never synced"}
                    </p>
                    {!member.is_self ? (
                      member.can_message === false ? (
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-danger">
                          <Lock className="size-3" />
                          {member.blocked_by_me ? "blocked" : "unavailable"}
                        </span>
                      ) : (
                        <Link
                          to={`/chat?dm=${member.id}${embedded ? "&embed=1" : ""}`}
                          className="mt-1 inline-flex items-center gap-1 text-[10px] text-sky hover:underline"
                        >
                          <MessageCircle className="size-3" />
                          message
                        </Link>
                      )
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : loading ? (
        <Skeleton className="h-40 w-full" />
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
      )}

      {data?.leaderboard ? <Leaderboard data={data.leaderboard} /> : null}

      {section ? <Notices /> : null}

      <Card>
        <CardHeader
          title="How this works"
          subtitle="Section data comes from your own PESU profile. The portal does not expose a class roster, so this list is built from PESU Pulse accounts in your division."
          icon={<GraduationCap className="size-4" />}
        />
        <ul className="space-y-2 px-5 py-4 text-xs leading-relaxed text-muted">
          <li>· Name and SRN are visible to your section, as they would be in class.</li>
          <li>· Photos follow each student's Profile photo setting in Settings.</li>
          <li>· Attendance percentages stay private until that student opts in (Settings → Section directory).</li>
          <li>· Anyone can hide themselves from the directory at any time.</li>
        </ul>
      </Card>
        </>
      ) : null}
    </div>
  );
}
