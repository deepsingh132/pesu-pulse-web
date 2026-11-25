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

