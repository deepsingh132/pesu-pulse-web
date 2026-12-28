import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  BookOpen,
  CalendarDays,
  FileText,
  Gauge,
  GraduationCap,
  Link2,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { StoriesRail } from "../components/stories/StoriesRail";
import { ClassmateProof } from "../components/ClassmateProof";
import { LinkPesuForm } from "../components/LinkPesuForm";
import { NotificationSetup } from "../components/NotificationSetup";
import { SubjectDrawer } from "../components/subject";
import {
  HomeAttendanceCard,
  HomeDiscoveryCard,
  HomeExamsCard,
  HomeHero,
  HomeScheduleCard,
  HomeStudyCard,
} from "../components/home";
import {
  AttendanceTableCard,
  CalendarCard,
  EsaCard,
  GradesCard,
  IsaCard,
} from "../components/widgets";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
} from "../components/ui";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { isStale, longDate, pct, relativeTime } from "../lib/format";
import type {
  AssignmentItem,
  Dashboard,
  FlashcardSummary,
  GamificationProgress,
  HomeDiscoveryPayload,
  ResultsPayload,
  SectionPreview,
  Subject,
  SyncResult,
  TodayBrief,
} from "../lib/types";
import { useApi } from "../lib/useApi";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  const { user, refresh: refreshUser } = useAuth();
  const toast = useToast();
  const [selected, setSelected] = useState<Subject | null>(null);
  const [syncing, setSyncing] = useState(false);

  const { data, error, loading, refetch } = useApi<Dashboard>(
    "/dashboard",
    { pollMs: 60_000 },
  );
  const todayBrief = useApi<TodayBrief>("/today", { pollMs: 60_000 });
  const cardSummary = useApi<FlashcardSummary>("/flashcards/summary");
  const discovery = useApi<HomeDiscoveryPayload>("/discovery/home");
  const progress = useApi<GamificationProgress>("/gamification/progress", {
    pollMs: 60_000,
  });
  const assignmentFeed = useApi<{ assignments: AssignmentItem[] }>(
    data?.settings.features ? "/assignments" : null,
  );

  const showResults =
    Boolean(data?.settings.features.isa_marks) ||
    Boolean(data?.settings.features.esa_results) ||
    Boolean(data?.settings.features.semester_grades);
  const results = useApi<ResultsPayload>(showResults ? "/results" : null);

  async function syncNow() {
    setSyncing(true);
    try {
      const result = await api.post<SyncResult>("/pesu/sync");
      toast.push(
        `Synced ${result.subjects} subjects · ${result.lectures} lecture records`,
        "success",
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        toast.push(err.message, "info");
      } else {
        toast.push(err instanceof ApiError ? err.message : "Sync failed", "error");
      }
    } finally {
      setSyncing(false);
      await refetch(true);
      await refreshUser();
    }
  }

  if (loading && !data) return <DashboardSkeleton />;

  if (error && !data) {
    return (
      <Card className="p-6">
        <EmptyState
          title="Could not load your dashboard"
          body={error}
          action={<Button onClick={() => void refetch()}>Try again</Button>}
        />
      </Card>
    );
  }

  if (!data) return null;

  const name = (data.profile.name ?? user?.name ?? "there").split(" ")[0];
  const linked = data.link.linked;
  const features = data.settings.features;
  const brief = todayBrief.data;
  const hasSubjects = data.subjects.length > 0;
  const hasCalendar = data.calendar.length > 0;
  const hasExamSchedule = data.exams.length > 0;
  const hasIsa = (results.data?.isa?.length ?? 0) > 0;
  const hasEsa = (results.data?.esa?.length ?? 0) > 0;
  const hasGrades = (results.data?.grades?.length ?? 0) > 0;

  const assignmentsDue = brief
    ? brief.counts.assignments_today + brief.counts.assignments_overdue
    : (assignmentFeed.data?.assignments?.length ?? 0);
  const cardsDue = brief?.counts.flashcards_due ?? cardSummary.data?.due ?? 0;
  const unreadChat = brief?.counts.unread_chat ?? 0;
  const noticesToday = brief?.counts.notices_today ?? 0;
  const streak = progress.data?.streak.current ?? 0;
  const showStreak =
    import.meta.env.VITE_GAMIFICATION_STREAK !== "false" &&
    (progress.data?.enabled ?? (user?.gamification_enabled ?? true));

  const showOverview =
    Boolean(features?.attendance_overview) && data.overall.total > 0;
  const showBunk = Boolean(features?.bunk_calculator) && hasSubjects;
  const showSchedule = Boolean(features?.today_classes);
  const showSeating = Boolean(features?.seating);
  const risks = data.subjects.filter(
    (subject) => subject.percentage < subject.target_pct,
  );
  const showRiskStrip =
    Boolean(features?.low_attendance_banner) && risks.length > 0;

  const optionalWidgets: { key: string; node: React.ReactNode; full?: boolean }[] =
    [];
  if (features?.attendance_table && hasSubjects) {
    optionalWidgets.push({
      key: "table",
      full: true,
      node: (
        <AttendanceTableCard
          subjects={data.subjects}
          onSelect={setSelected}
        />
      ),
    });
  }
  if (showResults && features?.isa_marks && hasIsa) {
    optionalWidgets.push({
      key: "isa",
      node: <IsaCard isa={results.data?.isa ?? []} />,
    });
  }
  if (showResults && features?.esa_results && hasEsa) {
    optionalWidgets.push({
      key: "esa",
      node: <EsaCard results={results.data} />,
    });
  }
  if (showResults && features?.semester_grades && hasGrades) {
    optionalWidgets.push({
      key: "grades",
      node: <GradesCard results={results.data} />,
    });
  }
  if (features?.calendar && hasCalendar) {
    optionalWidgets.push({
      key: "calendar",
      full: true,
      node: <CalendarCard events={data.calendar} />,
    });
  }

  return (
    <div className="space-y-5">
      <header
        data-tour="dashboard-header"
        className="flex flex-wrap items-start justify-between gap-3"
      >
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink sm:text-[30px] sm:leading-9 sm:tracking-[-0.02em]">
            {greeting()}, {name}
          </h1>
          <p className="mt-0.5 text-[12px] leading-4 text-muted sm:text-[13px] sm:leading-5">
            {longDate(new Date().toISOString())}
            {data.profile.class_name ? ` · ${data.profile.class_name}` : ""}
            {data.profile.srn ? ` · ${data.profile.srn}` : ""}
          </p>
        </div>

        {linked ? (
          <div data-tour="dashboard-sync" className="flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-[10px] border border-line bg-surface px-2.5 py-1.5 text-[10px] leading-[14px] text-muted sm:flex">
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${
                  data.link.syncing
                    ? "bg-sky live-dot"
                    : isStale(data.link.last_sync_at, 30)
                      ? "bg-amber"
                      : "bg-lime live-dot"
                }`}
              />
              {data.link.syncing
                ? "Syncing…"
                : `Synced ${relativeTime(data.link.last_sync_at)}`}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void syncNow()}
              loading={syncing || data.link.syncing}
              className="min-h-9 px-2.5 text-[11px]"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        ) : null}
      </header>

      {!linked ? (
        <Onboarding
          onLinked={async () => {
            await refreshUser();
            await refetch(true);
          }}
        />
      ) : (
        <>
          {data.link.needs_relogin ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3">
              <div className="flex items-center gap-3">
                <ShieldCheck className="size-4 text-danger" aria-hidden="true" />
                <p className="text-xs text-danger">
                  PESU session expired and automatic re-login failed. Re-link to
                  keep syncing.
                </p>
              </div>
              <Link
                to="/settings"
                className="inline-flex items-center gap-1 text-xs font-semibold text-danger hover:text-ink"
              >
                Re-link <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          {!data.link.needs_relogin && data.link.last_sync_ok === false ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/30 bg-amber/10 px-4 py-3">
              <div className="flex items-center gap-3">
                <ShieldCheck className="size-4 text-amber" aria-hidden="true" />
                <p className="text-xs text-amber">
                  Last sync failed:{" "}
                  {data.link.last_sync_error ?? "unknown error"}
                </p>
              </div>
              <Link
                to="/settings"
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber hover:text-ink"
              >
                Check account <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          {showRiskStrip ? (
            <Link
              to="/attendance"
              className="flex items-center gap-2.5 rounded-[14px] border border-amber/30 bg-amber/10 px-3 py-2.5 transition hover:bg-amber/15 lg:hidden"
            >
              <AlertTriangle
                className="size-4 shrink-0 text-amber"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold leading-4 text-amber">
                  {risks.length} subject{risks.length === 1 ? "" : "s"} below
                  your {data.overall.target_pct}% target
                </span>
                <span className="block truncate text-[10px] leading-[14px] text-amber/85">
                  {risks[0].subject_name} · {pct(risks[0].percentage)}
                </span>
              </span>
              <ArrowRight
                className="size-3.5 shrink-0 text-amber"
                aria-hidden="true"
              />
            </Link>
          ) : null}

          <StoriesRail />

          <div data-tour="today-brief" className="space-y-4">
            {todayBrief.loading && !brief ? (
              <Skeleton className="h-[132px] w-full rounded-[14px]" />
            ) : (
              <HomeHero
                data={data}
                brief={brief}
                cardsDue={cardsDue}
                assignmentsDue={assignmentsDue}
                unreadChat={unreadChat}
                noticesToday={noticesToday}
              />
            )}
            <NotificationSetup />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {showSchedule ? (
              <div className="order-1 min-w-0 lg:col-span-2 lg:h-full">
                {todayBrief.loading && !brief ? (
                  <Skeleton className="h-[286px] w-full rounded-[14px] lg:h-full" />
                ) : (
                  <HomeScheduleCard data={data} brief={brief} />
                )}
              </div>
            ) : null}

            {(showOverview || showBunk) && (
              <div className="order-2 min-w-0 lg:order-3 lg:col-span-3">
                <HomeAttendanceCard
                  data={data}
                  onSelect={setSelected}
                  showOverview={showOverview}
                  showBunk={showBunk}
                  showBanner={Boolean(features?.low_attendance_banner)}
                />
              </div>
            )}

            <div className="order-3 flex min-w-0 flex-col gap-4 lg:order-2 lg:col-span-1">
              <HomeStudyCard
                brief={brief}
                summary={cardSummary.data}
                streak={streak}
                showStreak={showStreak}
              />
              {showSeating && hasExamSchedule ? (
                <HomeExamsCard exams={data.exams} />
              ) : null}
              <HomeDiscoveryCard card={discovery.data?.card} />
            </div>
          </div>

          {optionalWidgets.length ? (
            <section className="space-y-3 pt-1">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    More from your day
                  </h2>
                  <p className="text-[11px] text-dim">
                    Widgets you turned on in Settings.
                  </p>
                </div>
                <Link
                  to="/settings"
                  className="text-[11px] font-semibold text-lime hover:underline"
                >
                  Customise
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {optionalWidgets.map((widget) => (
                  <div
                    key={widget.key}
                    className={widget.full ? "min-w-0 lg:col-span-3" : "min-w-0"}
                  >
                    {widget.node}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <p className="flex items-center gap-1.5 text-[10px] leading-4 text-dim">
            <span className="size-1 rounded-full bg-dim" aria-hidden="true" />
            Your portal syncs every {data.settings.sync_interval_minutes}{" "}
            minutes. Emails go out daily at {data.settings.digest_time}.
          </p>
        </>
      )}

      <SubjectDrawer
        subject={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

const MISSING_FEATURES = [
  {
    icon: Gauge,
    title: "Live attendance & bunk budget",
    body: "Per-subject percentages, safe skips and recovery plans after every sync.",
    tone: "text-lime",
  },
  {
    icon: CalendarDays,
    title: "Timetable & class reminders",
    body: "Your weekly classes, rooms and a nudge before each lecture starts.",
    tone: "text-lime",
  },
  {
    icon: GraduationCap,
    title: "Exams, seating, results & planning",
    body: "Block, terminal, exam-day brief, ISA/ESA marks and SGPA targets.",
    tone: "text-amber",
  },
  {
    icon: FileText,
    title: "Materials & PDF search",
    body: "Slides, notes and question banks with in-PDF search and annotations.",
    tone: "text-sky",
  },
  {
    icon: BookOpen,
    title: "Flashcards, mocks & AI Tutor",
    body: "Spaced decks, ESA papers, Study Buddy mock ISAs and optional AI Tutor.",
    tone: "text-lime",
  },
  {
    icon: Users,
    title: "Section hub, clubs & chat",
    body: "Classmates, notices, polls, study groups, clubs, chat and Pulse Duels.",
    tone: "text-sky",
  },
] as const;

function Onboarding({ onLinked }: { onLinked: () => void }) {
  const preview = useApi<SectionPreview>("/section/preview");

  return (
    <div data-tour="dashboard-link" className="space-y-4">
      <ClassmateProof preview={preview.data} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <Card>
          <CardHeader
            title="Link your PESU Academy account"
            subtitle="One-time sign-in. We keep the session fresh for you."
            icon={<Link2 className="size-4" />}
            action={<Badge tone="lime">Step 1 of 1</Badge>}
          />
          <div className="p-5">
            <LinkPesuForm onLinked={onLinked} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="You're missing out until you link"
            subtitle="No sync, alerts or daily brief are running for your account yet."
            icon={<BellRing className="size-4" />}
          />
          <div className="p-5">
            <div className="rounded-xl border border-amber/25 bg-amber/[0.07] p-3.5">
              <p className="flex items-center gap-2 text-xs font-semibold text-ink">
                <BellRing className="size-4 shrink-0 text-amber" aria-hidden="true" />
                Instant alerts are off
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                No push when a lecture is marked absent, a new assignment appears,
                a deadline is 24h or 2h away, exam seating changes, results drop
                or class is about to start.
              </p>
            </div>

            <ul className="mt-4 space-y-3.5">
              {MISSING_FEATURES.map(({ icon: Icon, title, body, tone }) => (
                <li key={title} className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface ${tone}`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium leading-tight text-ink">
                      {title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                      {body}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="border-t border-line/70 px-5 py-4 text-[11px] leading-relaxed text-dim">
            <p className="flex items-start gap-2">
              <Mail className="mt-0.5 size-3.5 shrink-0 text-lime" aria-hidden="true" />
              <span>
                <span className="font-medium text-ink">Daily email brief:</span>{" "}
                attendance, classes, deadlines and exam pointers in one morning
                email.
              </span>
            </p>
            <p className="mt-2">
              Unofficial project. Credentials are encrypted at rest and sent only
              to pesuacademy.com.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
      </div>
      <Skeleton className="h-32 w-full rounded-[14px]" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-[14px] lg:col-span-2" />
        <div className="space-y-4">
          <Skeleton className="h-36 rounded-[14px]" />
          <Skeleton className="h-52 rounded-[14px]" />
        </div>
        <Skeleton className="h-64 rounded-[14px] lg:col-span-3" />
      </div>
      <div className="flex items-center justify-center gap-2 py-4 text-xs text-dim">
        <Loader2 className="size-3.5 animate-spin" /> Loading your attendance…
      </div>
    </div>
  );
}
