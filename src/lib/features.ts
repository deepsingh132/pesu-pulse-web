import type { LucideIcon } from "lucide-react";
import {
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  CloudOff,
  FileText,
  Gauge,
  GraduationCap,
  Highlighter,
  Inbox,
  Layers,
  MessageCircle,
  Search,
  ShieldCheck,
  Sun,
  Target,
  Users,
} from "lucide-react";

export type FeatureCategory = "Start here" | "Study" | "Attendance" | "Section" | "Privacy & data";

export interface FeatureTour {
  key: string;
  title: string;
  short: string;
  body: string;
  tips: string[];
  href: string;
  category: FeatureCategory;
  icon: LucideIcon;
  mascot: string;
  cta: string;
}

export const FEATURES: FeatureTour[] = [
  {
    key: "today_brief",
    title: "Your day in one screen",
    short: "Next class, attendance safety, deadlines and changes — all on Today.",
    body: "Today is the fastest way to start the day. It puts your next class, attendance risk, due assignments, notices and due flashcards in one chronological brief.",
    tips: [
      "Open Pulse before the portal in the morning.",
      "Check the “Since your last visit” feed for what changed.",
      "Use the quick actions to jump straight into a class or deck.",
    ],
    href: "/",
    category: "Start here",
    icon: Sun,
    mascot: "Start with the brief, then dive into the details. Small habits beat last-minute panic.",
    cta: "Show me Today",
  },
  {
    key: "attendance_what_if",
    title: "Test a bunk before you take it",
    short: "The attendance simulator shows exactly what one more missed class costs.",
    body: "Open a subject on Attendance and move the “If I bunk” slider. Pulse shows the exact percentage and whether you stay above your target. The overall card works across the whole semester.",
    tips: [
      "Tap a subject row to open its simulator.",
      "Use the 1/2/3/5 presets for quick checks.",
      "Change your target in Settings if your department uses a different cutoff.",
    ],
    href: "/attendance",
    category: "Attendance",
    icon: Target,
    mascot: "A five-second check now is better than a nasty surprise before the ISA.",
    cta: "Open attendance",
  },
  {
    key: "pdf_search",
    title: "Search inside your PDFs",
    short: "Find a phrase inside notes and slides, not just in file names.",
    body: "Pulse extracts and OCRs the text from your course PDFs, so you can search inside them. Results show the file, page and a snippet; tap one to jump to the page.",
    tips: [
      "Use the Materials search box.",
      "The command palette also has an “Inside course PDFs” group.",
      "Scanned slides are OCR'd automatically.",
    ],
    href: "/materials",
    category: "Study",
    icon: Search,
    mascot: "No more opening ten PDFs to find one definition.",
    cta: "Search materials",
  },
  {
    key: "pdf_annotations",
    title: "Mark up your PDFs and revise from them",
    short: "Area highlights, notes and freehand drawings, saved per page.",
    body: "Open any course PDF and use the annotate bar. Drag a highlight over a passage, tap the page to pin a note, draw freehand, or erase marks with three brush sizes. Everything stays private and appears in Study for revision.",
    tips: [
      "Pick a colour, then choose Highlight, Note or Draw.",
      "Use Erase with S, M or L to rub out any highlight, note or stroke.",
      "Open the annotations list to jump between marked pages.",
      "Review or delete everything from Study → PDF annotations.",
    ],
    href: "/materials",
    category: "Study",
    icon: Highlighter,
    mascot: "A page you marked is a page you already started revising.",
    cta: "Open materials",
  },
  {
    key: "esa_papers",
    title: "Practise with real ESA papers",
    short: "Previous end-semester papers by semester, subject and year.",
    body: "Open Study → ESA Paper Vault to browse past papers from the student-run PES-ESA archive. Filter by semester, subject, year or search a course code. Papers open on the original PES-ESA site, so the PDFs are not re-hosted here.",
    tips: [
      "Start with the most recent paper for your subject.",
      "Use the year chips to find older patterns.",
      "Credit and the original archive are linked on the page.",
    ],
    href: "/study/esa-papers",
    category: "Study",
    icon: FileText,
    mascot: "One past paper is worth a hundred vague promises to revise.",
    cta: "Browse papers",
  },
  {
    key: "bulk_index",
    title: "Index every PDF while you study",
    short: "Index one unit, a subject, or the whole semester in the background.",
    body: "Use “Index unit” on a unit, “Index PDFs” on a subject, or “Index all PDFs” at the top of Materials. The demo keeps the UI responsive while mock indexing runs; search fills in as files finish.",
    tips: [
      "Index only the unit you are revising right now.",
      "Already-indexed files are skipped.",
      "Progress is shown live and survives page reloads.",
      "Start it before a study session and come back later.",
    ],
    href: "/materials",
