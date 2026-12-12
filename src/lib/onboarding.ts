import type { LucideIcon } from "lucide-react";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Compass,
  FileText,
  Gauge,
  Gift,
  GraduationCap,
  Highlighter,
  Inbox,
  Layers,
  ListChecks,
  Medal,
  MessageCircle,
  Search,
  Settings2,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";

import type { User } from "./types";

export interface OnboardingStep {
  key: string;
  chapter: string;
  title: string;
  body: string;
  tips: string[];
  route: string;
  icon: LucideIcon;
  /** Preferred selectors for the spotlight; the first visible match wins. */
  selectors?: string[];
  /** API paths whose responses are prefetched while the previous step is read. */
  prefetch?: string[];
  /** Skip the hole and use a deliberate centre-stage finish card. */
  centered?: boolean;
}

const PAGE_TARGETS = ["main header", "main h1", "main .panel"];

/**
 * The full platform tour. Steps deliberately visit the real pages instead of
 * describing everything in one modal, so the spotlight can land on the actual
 * interface the student will use.
 */
export function buildOnboardingSteps(user: User | null): OnboardingStep[] {
  const steps: OnboardingStep[] = [
    {
      key: "welcome",
      chapter: "Welcome",
      title: "Welcome to PESU Pulse",
      body: "This is a guided spotlight tour of the whole platform. We will visit the real pages, highlight what matters, and explain how each feature works. Nothing is changed while you look around.",
      tips: [
        "Use Next and Back, or the left and right arrow keys, to move through the tour.",
        "You can skip at any time and replay this exact tour later.",
        "On a phone the spotlight follows the page and the guide becomes a bottom sheet.",
      ],
      route: "/",
      icon: Sparkles,
      selectors: ["[data-tour='dashboard-header']", "main h1"],
    },
    {
      key: "pesu_link",
      chapter: "Get set up",
      title: "Demo data, ready to explore",
      body: "This standalone demo starts with a linked synthetic student profile, so attendance, timetable, results, exams and study data are already filled in. No real PESU account or credentials are used.",
      tips: [
        "Every name, mark, lecture and message is fictional sample data.",
        "The mock API runs in your browser and resets when you reload.",
        "Open Explore to jump to any feature with a guided tour.",
      ],
      route: "/",
      icon: Layers,
      selectors: [
        "[data-tour='dashboard-sync']",
        ...PAGE_TARGETS,
      ],
    },
    {
      key: "today",
      chapter: "Your day",
      title: "Today, in one brief",
      body: "Today is your starting point: next class, attendance risk, due assignments, notices, due flashcards and what changed since your last visit. The widgets below turn the same data into attendance, results, alerts and study cards.",
      tips: [
        "Refresh syncs the portal now instead of waiting for the background job.",
        "Use Edit layout to drag widgets into the order you actually check.",
        "Turn widgets on or off in Settings → Dashboard widgets.",
      ],
      route: "/",
      icon: Sun,
      selectors: ["[data-tour='today-brief']", ...PAGE_TARGETS],
    },
    {
      key: "navigation",
      chapter: "Your day",
      title: "Navigate and search from anywhere",
      body: "The sidebar on desktop and the bottom bar on mobile hold the main sections. The command palette can jump to any page, subject, deck, assignment, classmate or chat thread without hunting through menus.",
      tips: [
        "Press Ctrl/Cmd+K, or / outside a text field, to open search.",
        "Arrow keys move through results; Enter opens one.",
        "The notification bell is where unread updates collect.",
      ],
      route: "/",
      icon: Search,
      selectors: ["[data-tour='search']", "[data-tour='sidebar-nav']", "[data-tour='mobile-nav']", "nav"],
    },
    {
      key: "attendance",
      chapter: "Academics",
      title: "Attendance and the bunk budget",
      body: "Pulse mirrors subject attendance, compares it with your target, and calculates exactly how many classes you can miss. Open a subject to try the bunk simulator and see the projected percentage before you skip.",
      tips: [
        "Tap a subject row to open its simulator.",
        "The 1/2/3/5 presets quickly test common absences.",
        "Low-attendance warnings use the alert line in Settings.",
      ],
      route: "/attendance",
      icon: ListChecks,
      selectors: PAGE_TARGETS,
