import {
  Accessibility,
  BellRing,
  Camera,
  Gamepad,
  Keyboard,
  LayoutGrid,
  Monitor,
  Moon,
  Sun,
  Palette,
  LogOut,
  Medal,
  Settings2,
  Target,
  Trophy,
  MessageCircle,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { InviteCard } from "../components/InviteCard";
import { ProgressPanel } from "../components/ProgressPanel";

import {
  enableChatNotifications,
  notificationState,
  type NotificationState,
} from "../lib/chatNotifications";
import { useInstallPrompt } from "../lib/useInstallPrompt";
import { useTheme } from "../lib/theme";
import { ACCENTS } from "../lib/accent";
import { clearOfflineData, useOffline } from "../lib/offline";
import { useLowData } from "../lib/lowData";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Skeleton,
  Toggle,
  cx,
} from "../components/ui";
import { useAuth } from "../context/Auth";
import { usePlatformTour } from "../context/PlatformTour";
import { useToast } from "../context/Toast";
import {
  getReduceMotion,
  getTextSize,
  setReduceMotion,
  setTextSize,
  type TextSize,
} from "../lib/a11y";
import { ApiError, api } from "../lib/api";
import type {
  FeatureKey,
  SettingsPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const FEATURES: {
  key: FeatureKey;
  label: string;
  description: string;
}[] = [
  {
    key: "attendance_overview",
    label: "Attendance overview",
    description: "Ring chart, overall percentage, trend and bunk count.",
  },
  {
    key: "bunk_calculator",
    label: "Bunk budget",
    description: "Per-subject list of how many classes you can skip.",
  },
  {
    key: "today_classes",
    label: "Today's classes",
    description: "Your timetable for the day with live present/absent status.",
  },
  {
    key: "attendance_table",
    label: "Subject breakdown table",
    description: "Raw counts, percentages, budgets and projections in a table.",
  },
  {
    key: "low_attendance_banner",
    label: "Low attendance banner",
    description: "Red warning at the top when a subject is below your alert line.",
  },
  {
    key: "isa_marks",
    label: "ISA marks",
    description: "Internal assessment marks per subject.",
  },
  {
    key: "esa_results",
    label: "ESA results",
    description: "Finalised end-semester grades.",
  },
  {
    key: "semester_grades",
    label: "Semester grades",
    description: "SGPA, CGPA and the grade card.",
  },
  {
    key: "seating",
    label: "Exam seating",
    description: "Room and time for upcoming assessments.",
  },
  {
    key: "calendar",
    label: "Academic calendar",
    description: "Holidays, exam windows and academic dates.",
  },
];

