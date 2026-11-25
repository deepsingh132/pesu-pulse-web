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

