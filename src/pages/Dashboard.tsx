import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  BookOpen,
  Check,
  ChevronDown,
  ClipboardList,
  GripVertical,
  LayoutGrid,
  Loader2,
  RefreshCw,
  RotateCcw,
  Settings2,
  Sparkles,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { NotificationSetup } from "../components/NotificationSetup";
import {
  DailyGoalCard,
  LevelCard,
  ProgressPanel,
  WeeklyGoalCard,
} from "../components/ProgressPanel";
import { StreakCard } from "../components/StreakCard";
import {
  AlertsCard,
  AttendanceTableCard,
  BunkCard,
  CalendarCard,
  EsaCard,
  GradesCard,
  IsaCard,
  LowAttendanceBanner,
  OverviewCard,
  SeatingCard,
  TodayCard,
} from "../components/widgets";
import { SubjectDrawer } from "../components/subject";
import { TodayPanel } from "../components/today";
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
  Toggle,
  cx,
} from "../components/ui";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { isStale, longDate, relativeTime } from "../lib/format";
import {
  getMobileStudyCards,
  setMobileStudyCards,
  type MobileStudyCards,
} from "../lib/mobileStudyCards";
import { useIsMobile } from "../lib/useIsMobile";
import type {
  AssignmentItem,
  Dashboard,
  FlashcardSummary,
  GamificationProgress,
  ResultsPayload,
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

type WidgetKey =
  | "overview"
  | "today"
  | "bunk"
  | "seating"
  | "table"
  | "isa"
  | "esa"
  | "grades"
  | "calendar"
  | "assignments"
  | "flashcards"
  | "alerts"
  | "level"
  | "daily_goal"
  | "weekly_goal";

const DEFAULT_WIDGET_ORDER: WidgetKey[] = [
  "overview",
  "today",
  "bunk",
  "seating",
  "table",
  "isa",
  "esa",
  "grades",
  "calendar",
  "assignments",
  "flashcards",
  "alerts",
  "level",
  "daily_goal",
  "weekly_goal",
];

function normalizeOrder(saved: string[] | undefined): WidgetKey[] {
  const seen = new Set<string>();
  const order: WidgetKey[] = [];
  for (const key of saved ?? []) {
    if (
      DEFAULT_WIDGET_ORDER.includes(key as WidgetKey) &&
      !seen.has(key)
    ) {
      seen.add(key);
      order.push(key as WidgetKey);
    }
  }
  for (const key of DEFAULT_WIDGET_ORDER) {
    if (!seen.has(key)) order.push(key);
  }
  return order;
}

function SortableWidget({
  id,
  editing,
  className,
  children,
}: {
  id: WidgetKey;
  editing: boolean;
  className?: string;
  children: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: !editing });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.82 : undefined,
      }}
      className={cx(
        "relative min-w-0 rounded-2xl",
        editing && "ring-1 ring-dashed ring-lime/25",
        isDragging && "z-20",
        className,
      )}
    >
      {children}
      {editing ? (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag widget"
          title="Drag to reorder"
          className="absolute right-2 top-2 z-30 flex size-7 cursor-grab touch-none items-center justify-center rounded-lg border border-lime/30 bg-surface/95 text-lime shadow-lg active:cursor-grabbing"
        >
          <GripVertical className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

export function DashboardPage() {
  const { user, refresh: refreshUser } = useAuth();
  const toast = useToast();
  const [selected, setSelected] = useState<Subject | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [editingLayout, setEditingLayout] = useState(false);
  const [layoutOrder, setLayoutOrder] = useState<WidgetKey[] | null>(null);
  const [mobileCards, setMobileCards] =
    useState<MobileStudyCards>(() => getMobileStudyCards());
  const [mobileCardsOpen, setMobileCardsOpen] = useState(false);
  const isMobile = useIsMobile();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 160, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const { data, error, loading, refetch, setData } = useApi<Dashboard>(
    "/dashboard",
    { pollMs: 60_000 },
  );

  const showResults =
    Boolean(data?.settings.features.isa_marks) ||
    Boolean(data?.settings.features.esa_results) ||
    Boolean(data?.settings.features.semester_grades);
  const results = useApi<ResultsPayload>(showResults ? "/results" : null);
  const assignmentFeed = useApi<{ assignments: AssignmentItem[] }>("/assignments");
  const cardSummary = useApi<FlashcardSummary>("/flashcards/summary");
  const todayBrief = useApi<TodayBrief>("/today", { pollMs: 60_000 });
  const progress = useApi<GamificationProgress>("/gamification/progress", {
    pollMs: 60_000,
  });

  async function syncNow() {
    setSyncing(true);
    try {
      const result = await api.post<SyncResult>("/pesu/sync");
      toast.push(
        `Synced ${result.subjects} subjects · ${result.lectures} lecture records`,
        "success",
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) toast.push(err.message, "info");
      else toast.push(err instanceof ApiError ? err.message : "Sync failed", "error");
    } finally {
      setSyncing(false);
      await refetch(true);
      await refreshUser();
    }
  }

  const name = (data?.profile.name ?? user?.name ?? "there").split(" ")[0];
  const features = data?.settings.features;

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

  const hasAttendance = data.overall.total > 0;
  const hasSubjects = data.subjects.length > 0;
  const hasSeating = data.exams.length > 0;
  const hasCalendar = data.calendar.length > 0;
  const hasIsa = (results.data?.isa?.length ?? 0) > 0;
  const hasEsa = (results.data?.esa?.length ?? 0) > 0;
  const hasGrades = (results.data?.grades?.length ?? 0) > 0;
  const hasAssignments = (assignmentFeed.data?.assignments?.length ?? 0) > 0;
  const hasDecks = (cardSummary.data?.decks ?? 0) > 0;
  const hasAlerts = (data.alerts?.length ?? 0) > 0;

  // The progress endpoint reads the live feature flag, while `user` is cached
  // from the last /auth/me call. Use the live value so pausing streak/XP
  // collapses the sidebar/widgets immediately instead of reserving an empty
  // 320px column. While the request is in flight, do not reserve the aside.
  const streakPhaseEnabled = progress.data
    ? Boolean(progress.data.enabled)
    : progress.error
      ? Boolean(user?.platform_features.streak_xp ?? true)
      : false;
  const showStreak =
    import.meta.env.VITE_GAMIFICATION_STREAK !== "false" &&
    (user?.gamification_enabled ?? true) &&
    streakPhaseEnabled;
  const showStreakAside = showStreak && !isMobile;
  const showProgressCards =
    showStreak && !isMobile && Boolean(progress.data?.enabled);
  const mobileCardCount =
    Number(mobileCards.streak) + Number(mobileCards.progress);
  const showOverview = Boolean(features?.attendance_overview) && hasAttendance;
  const showTodayCard =
    Boolean(features?.today_classes) &&
    !todayBrief.data &&
    !todayBrief.loading &&
    (data.today.is_holiday || data.today.classes.length > 0);
  const showBunk = Boolean(features?.bunk_calculator) && hasSubjects;
  const showTable = Boolean(features?.attendance_table) && hasSubjects;
  const showSeating = Boolean(features?.seating) && hasSeating;
  const showIsa = Boolean(features?.isa_marks) && hasIsa;
  const showEsa = Boolean(features?.esa_results) && hasEsa;
  const showGrades = Boolean(features?.semester_grades) && hasGrades;
  const showCalendar = Boolean(features?.calendar) && hasCalendar;
  const allFeaturesOff = !features || !Object.values(features).some(Boolean);
  const visibleWidgetCount = [
    showOverview,
    showTodayCard,
    showBunk,
    showTable,
    showSeating,
    showIsa,
    showEsa,
    showGrades,
    showCalendar,
    hasAssignments,
    hasDecks,
    hasAlerts,
  ].filter(Boolean).length;
  const showWidgetSection =
    isMobile || allFeaturesOff || visibleWidgetCount > 0 || showProgressCards;
  const visibleResultKeys = [
    showIsa ? "isa" : null,
    showEsa ? "esa" : null,
    showGrades ? "grades" : null,
  ].filter(Boolean) as string[];
  const resultSpan = (key: string) => {
    if (visibleResultKeys.length <= 1) return "lg:col-span-3";
    if (visibleResultKeys.length === 2)
      return visibleResultKeys.indexOf(key) === 0
        ? "lg:col-span-2"
        : "lg:col-span-1";
    return "lg:col-span-1";
  };

  const currentOrder = layoutOrder ?? normalizeOrder(data.settings.dashboard_order);

  async function saveLayout(next: WidgetKey[]) {
    setLayoutOrder(next);
    try {
      await api.patch("/settings", { dashboard_order: next });
      setData((previous) =>
        previous
          ? {
              ...previous,
              settings: { ...previous.settings, dashboard_order: next },
            }
          : previous,
      );
    } catch {
      toast.push("Could not save the widget layout", "error");
    }
  }

  function toggleMobileCard(key: keyof MobileStudyCards, value: boolean) {
    const next = { ...mobileCards, [key]: value };
    setMobileCards(next);
    setMobileStudyCards(next);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = currentOrder.indexOf(active.id as WidgetKey);
    const newIndex = currentOrder.indexOf(over.id as WidgetKey);
    if (oldIndex < 0 || newIndex < 0) return;
    void saveLayout(arrayMove(currentOrder, oldIndex, newIndex));
  }

  const widgetNodes: {
    key: WidgetKey;
    span: string;
    node: ReactNode;
  }[] = [];

  if (showOverview) {
    widgetNodes.push({
      key: "overview",
      span: showTodayCard ? "lg:col-span-2" : "lg:col-span-3",
      node: <OverviewCard data={data} wide={false} />,
    });
  }
  if (showTodayCard) {
    widgetNodes.push({
      key: "today",
      span: showOverview ? "" : "lg:col-span-3",
      node: <TodayCard today={data.today} exams={data.exams} />,
    });
  }
  if (showBunk) {
    widgetNodes.push({
      key: "bunk",
      span: showSeating ? "lg:col-span-2" : "lg:col-span-3",
      node: (
        <BunkCard
          subjects={data.subjects}
          onSelect={setSelected}
          wide={false}
        />
      ),
    });
  }
  if (showSeating) {
    widgetNodes.push({
      key: "seating",
      span: cx("self-start", !showBunk && "lg:col-span-3"),
      node: <SeatingCard exams={data.exams} />,
    });
  }
  if (showTable) {
    widgetNodes.push({
      key: "table",
      span: "lg:col-span-3",
      node: (
        <AttendanceTableCard
          subjects={data.subjects}
          onSelect={setSelected}
        />
      ),
    });
  }
  if (showIsa) {
    widgetNodes.push({
      key: "isa",
      span: resultSpan("isa"),
      node: <IsaCard isa={results.data?.isa ?? []} />,
    });
  }
  if (showEsa) {
    widgetNodes.push({
      key: "esa",
      span: resultSpan("esa"),
      node: <EsaCard results={results.data} />,
    });
  }
  if (showGrades) {
    widgetNodes.push({
      key: "grades",
      span: resultSpan("grades"),
      node: <GradesCard results={results.data} />,
    });
  }
  if (showCalendar) {
    widgetNodes.push({
      key: "calendar",
      span: "lg:col-span-3",
      node: <CalendarCard events={data.calendar} />,
    });
  }
  if (hasAssignments) {
    widgetNodes.push({
      key: "assignments",
      span: "",
      node: (
        <Card>
          <CardHeader
            title="Assignments"
            subtitle="From the portal, refreshed every 45 minutes"
            icon={<ClipboardList className="size-4" />}
            action={
              <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[11px]">
                <Link to="/materials" className="text-lime hover:underline">
                  Materials
                </Link>
                <Link to="/assignments" className="text-sky hover:underline">
                  View all
                </Link>
              </span>
            }
          />
          <div className="divide-y divide-line/60">
            {(assignmentFeed.data?.assignments ?? []).slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 px-5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">{item.title}</p>
                  <p className="text-[11px] text-dim">
                    {item.subject} · {item.type}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-muted">
                  {item.due
                    ? new Date(item.due).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })
                    : "—"}
                </span>
              </div>
            ))}
          </div>
        </Card>
      ),
    });
  }
  if (cardSummary.data && cardSummary.data.decks > 0) {
    widgetNodes.push({
      key: "flashcards",
      span: "",
      node: (
        <Card>
          <CardHeader
            title="Flashcards"
            subtitle="Private decks built from your course materials"
            icon={<BookOpen className="size-4" />}
            action={
              <Link to="/study" className="text-[11px] text-lime hover:underline">
                Open study
              </Link>
            }
          />
          <div className="flex flex-wrap items-center gap-4 px-5 py-4">
            <div>
              <p className="text-lg font-semibold leading-tight text-lime">
                {cardSummary.data.due}
              </p>
              <p className="text-[10px] text-dim">due now</p>
            </div>
            <div>
              <p className="text-lg font-semibold leading-tight text-amber">
                {cardSummary.data.drafts}
              </p>
              <p className="text-[10px] text-dim">drafts</p>
            </div>
            <div>
              <p className="text-lg font-semibold leading-tight text-muted">
                {cardSummary.data.decks}
              </p>
              <p className="text-[10px] text-dim">decks</p>
            </div>
            {cardSummary.data.due > 0 ? (
              <Link to="/study/review" className="ml-auto">
                <Button size="sm">Study due</Button>
              </Link>
            ) : (
              <Link to="/study" className="ml-auto">
                <Button size="sm" variant="secondary">
                  Review decks
                </Button>
              </Link>
            )}
          </div>
        </Card>
      ),
    });
  }
  if (hasAlerts) {
    widgetNodes.push({
      key: "alerts",
      span: "lg:col-span-3",
      node: <AlertsCard alerts={data.alerts} />,
    });
  }
  if (showProgressCards && progress.data) {
    widgetNodes.push({
      key: "level",
      span: "",
      node: <LevelCard data={progress.data} />,
    });
    widgetNodes.push({
      key: "daily_goal",
      span: "",
      node: <DailyGoalCard data={progress.data} />,
    });
    widgetNodes.push({
      key: "weekly_goal",
      span: "",
      node: <WeeklyGoalCard data={progress.data} />,
    });
  }

  const widgetMap = new Map(widgetNodes.map((widget) => [widget.key, widget]));
  const visibleKeys = currentOrder.filter((key) => widgetMap.has(key));

  function baseSpan(span: string): number {
    if (span.includes("lg:col-span-3")) return 3;
    if (span.includes("lg:col-span-2")) return 2;
    return 1;
  }

  function spanClass(span: number): string {
    if (span >= 3) return "lg:col-span-3";
    if (span === 2) return "lg:col-span-2";
    return "";
  }

  // Pack widgets into complete 3-column rows. If removing the phase-2 goal
  // cards leaves a trailing single-column card (or pair), expand the last
  // card in that row so no awkward empty columns are left behind.
  const widgetsWithSpans = (() => {
    type Item = {
      key: WidgetKey;
      widget: (typeof widgetNodes)[number];
      span: number;
      extra: string;
    };
    const laidOut: Item[] = [];
    let row: Item[] = [];
    let used = 0;
    const flush = () => {
      if (!row.length) return;
      if (used < 3) {
        row[row.length - 1].span += 3 - used;
      }
      laidOut.push(...row);
      row = [];
      used = 0;
    };
    for (const key of visibleKeys) {
      const widget = widgetMap.get(key);
      if (!widget) continue;
      const base = baseSpan(widget.span);
      const extra = widget.span.replace(/\blg:col-span-\d+\b/g, "").trim();
      if (base >= 3) {
        flush();
        row.push({ key, widget, span: 3, extra });
        used = 3;
        flush();
      } else {
        if (used + base > 3) flush();
        row.push({ key, widget, span: base, extra });
        used += base;
        if (used >= 3) flush();
      }
    }
    flush();
    return laidOut;
  })();

  return (
    <div className="space-y-5">
      <header
        data-tour="dashboard-header"
        className="flex flex-wrap items-end justify-between gap-4"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.18em] text-dim">
              {longDate(new Date().toISOString())}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
              {greeting()}, {name}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {data.profile.class_name ?? "PESU Academy"}
              {data.profile.srn ? ` · ${data.profile.srn}` : ""}
            </p>
          </div>
        </div>

        <div data-tour="dashboard-sync" className="flex items-center gap-2">
          <span className="hidden items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-[11px] text-muted sm:flex">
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
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </Button>
        </div>
      </header>

      <div
        className={`grid gap-5 ${
          showStreakAside ? "xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start" : ""
        }`}
      >
        <div className="order-2 min-w-0 space-y-5 xl:order-1">
          {features?.low_attendance_banner ? (
            <LowAttendanceBanner
              subjects={data.subjects}
              threshold={data.settings.alert_threshold}
            />
          ) : null}

          <div data-tour="today-brief" className="space-y-4">
            {todayBrief.loading && !todayBrief.data ? (
              <Skeleton className="h-72 w-full" />
            ) : null}
            {todayBrief.data ? (
              <TodayPanel
                brief={todayBrief.data}
                exams={data.exams}
                onRefresh={() => void todayBrief.refetch(true)}
              />
            ) : null}

            <NotificationSetup />
          </div>

          {showWidgetSection ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div>
                  <h2 className="text-sm font-semibold text-ink">More from your day</h2>
                  <p className="text-[11px] text-dim">
                    {editingLayout
                      ? "Drag a handle to move a widget. Changes save automatically."
                      : isMobile
                        ? showStreak
                          ? "Your daily widgets, plus optional study cards."
                          : "Your daily widgets."
                        : "Widgets you can turn on or off in Settings."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isMobile && showStreak ? (
                    <button
                      type="button"
                      aria-expanded={mobileCardsOpen}
                      aria-controls="mobile-study-cards"
                      onClick={() => setMobileCardsOpen((value) => !value)}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[10px] text-muted transition hover:text-ink"
                    >
                      <Sparkles className="size-3" />
                      Study cards
                      <span
                        className={
                          mobileCardCount > 0 ? "text-lime" : "text-dim"
                        }
                      >
                        {mobileCardCount > 0 ? `${mobileCardCount} on` : "Off"}
                      </span>
                      <ChevronDown
                        className={`size-3 transition ${
                          mobileCardsOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  ) : null}
                  {editingLayout ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void saveLayout([...DEFAULT_WIDGET_ORDER])}
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[10px] text-muted transition hover:text-ink"
                      >
                        <RotateCcw className="size-3" />
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingLayout(false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-lime/30 bg-lime/10 px-2 py-1 text-[10px] font-medium text-lime transition hover:bg-lime/20"
                      >
                        <Check className="size-3" />
                        Done
                      </button>
                    </>
                  ) : (
                    <>
                      {visibleKeys.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setEditingLayout(true)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[10px] text-muted transition hover:text-ink"
                        >
                          <LayoutGrid className="size-3" />
                          Edit layout
                        </button>
                      ) : null}
                      <Link
                        to="/settings"
                        className="text-[10px] text-lime hover:underline"
                      >
                        Customise
                      </Link>
                    </>
                  )}
                </div>
              </div>

              {isMobile && showStreak && mobileCardsOpen ? (
                <div
                  id="mobile-study-cards"
                  className="rounded-xl border border-line/70 bg-elevated/30 p-2"
                >
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
                    Optional study cards
                  </p>
                  <Toggle
                    checked={mobileCards.streak}
                    onChange={(value) => toggleMobileCard("streak", value)}
                    label="Study streak"
                    description="Calendar, current streak, repairs and the daily goal ring."
                  />
                  <Toggle
                    checked={mobileCards.progress}
                    onChange={(value) => toggleMobileCard("progress", value)}
                    label="Level and goals"
                    description="XP level, daily goal and weekly goal cards."
                  />
                  <p className="px-3 pt-1 text-[10px] leading-relaxed text-dim">
                    Saved on this device. Tablet and desktop keep their usual
                    layout.
                  </p>
                </div>
              ) : null}

              {isMobile &&
              showStreak &&
              (mobileCards.streak || mobileCards.progress) ? (
                <div className="space-y-4">
                  {mobileCards.streak ? <StreakCard /> : null}
                  {mobileCards.progress ? <ProgressPanel /> : null}
                </div>
              ) : null}

              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={visibleKeys}
                  strategy={rectSortingStrategy}
                >
                  <div className="grid grid-cols-1 gap-4 lg:grid-flow-dense lg:grid-cols-3">
                    {widgetsWithSpans.map(({ key, widget, span, extra }) => (
                      <SortableWidget
                        key={key}
                        id={key}
                        editing={editingLayout}
                        className={cx(extra, spanClass(span))}
                      >
                        {widget.node}
                      </SortableWidget>
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </>
          ) : null}

          {allFeaturesOff &&
          !(isMobile && showStreak && mobileCardCount > 0) &&
          !showProgressCards ? (
            <Card>
              <EmptyState
                icon={<Settings2 className="size-4" />}
                title="Every widget is switched off"
                body="Pick what you want to see on the dashboard from Settings."
                action={
                  <Link to="/settings">
                    <Button variant="secondary">Open settings</Button>
                  </Link>
                }
              />
            </Card>
          ) : null}

          <p className="flex items-center gap-1.5 text-[11px] text-dim">
            <span className="size-1 rounded-full bg-dim" />
            Your portal syncs every {data.settings.sync_interval_minutes} minutes.
            Emails go out daily at {data.settings.digest_time}.
          </p>
        </div>
        {showStreakAside ? (
          <aside className="order-1 xl:sticky xl:top-4 xl:order-2">
            <StreakCard />
          </aside>
        ) : null}
      </div>

      <SubjectDrawer
        subject={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 lg:col-span-2" />
        <Skeleton className="h-72" />
        <Skeleton className="h-64 lg:col-span-2" />
        <Skeleton className="h-64" />
      </div>
      <div className="flex items-center justify-center gap-2 py-4 text-xs text-dim">
        <Loader2 className="size-3.5 animate-spin" /> Loading your attendance…
      </div>
    </div>
  );
}
