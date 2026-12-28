import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  Users,
} from "lucide-react";

/** Feature highlights shared by the desktop and mobile login layouts. */
export const LOGIN_FEATURES = [
  {
    icon: CalendarDays,
    short: "Today",
    title: "Today & attendance",
    body: "Next class, bunk maths and absence alerts.",
    tone: "text-lime",
  },
  {
    icon: GraduationCap,
    short: "Exams",
    title: "Exams & seating",
    body: "Countdown, block, terminal and last-hour pointers.",
    tone: "text-amber",
  },
  {
    icon: BookOpen,
    short: "Study",
    title: "Materials & study",
    body: "PDF search, flashcards, ESA papers and AI Tutor.",
    tone: "text-lime",
  },
  {
    icon: Users,
    short: "Class",
    title: "Class & community",
    body: "Section hub, chat, clubs and Pulse Duels.",
    tone: "text-sky",
  },
] as const;
