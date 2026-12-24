import type { LucideIcon } from "lucide-react";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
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
  KeyRound,
  Layers,
  ListChecks,
  Medal,
  MessageCircle,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";

import { isStaff } from "./permissions";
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
      title: "Connect PESU Academy",
      body: "Linking validates your PESU login once, keeps the session fresh, and lets Pulse sync attendance, timetable, results, assignments, materials and notices. Your first sync runs immediately; later syncs continue in the background.",
      tips: [
        "Your PESU password is encrypted at rest and sent only to pesuacademy.com.",
        "Use Re-link from Settings if the portal session expires.",
        "Unlinking clears cached portal data but keeps your Pulse account and notes.",
      ],
      route: "/",
      icon: KeyRound,
      selectors: [
        "[data-tour='dashboard-link']",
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
    },
    {
      key: "timetable",
      chapter: "Academics",
      title: "Timetable and calendar export",
      body: "Timetable shows the week the portal publishes, including rooms and class times. Export the schedule, assignments and exam dates as an ICS file for Google Calendar, Apple Calendar or any other calendar app.",
      tips: [
        "Re-export after the portal changes a room or exam date.",
        "Calendar alerts work alongside Pulse's own reminders.",
        "Class reminders can be switched on in Settings → Notifications.",
      ],
      route: "/timetable",
      icon: CalendarDays,
      selectors: PAGE_TARGETS,
    },
    {
      key: "results",
      chapter: "Academics",
      title: "Results and the grade planner",
      body: "Results collects published ISA marks, ESA grades and semester results. The planner lets you simulate ESA scores and shows the grade and SGPA those marks would produce, so you can work backwards from a target grade.",
      tips: [
        "Pick a target grade to see the ESA marks you still need.",
        "The planner uses published marks, never predictions of a paper.",
        "Attendance, marks and grades stay private to your account.",
      ],
      route: "/results",
      icon: GraduationCap,
      selectors: PAGE_TARGETS,
    },
    {
      key: "exam",
      chapter: "Academics",
      title: "Exam mode",
      body: "Exam mode brings the next exam into focus: countdown, block and terminal from seating info, hall ticket, previous papers, a private syllabus checklist and the cards due before the exam.",
      tips: [
        "Check the countdown, block, terminal and timing before you leave.",
        "Tick syllabus topics as you revise them.",
        "Use the card shortcut to start a focused review session.",
      ],
      route: "/exam",
      icon: ClipboardCheck,
      selectors: PAGE_TARGETS,
    },
    {
      key: "assignments",
      chapter: "Academics",
      title: "Assignments and deadlines",
      body: "Assignments shows what the portal has published, its due date and whether it has been submitted. Deadlines are also folded into Today and can drive reminders so nothing appears only on the last day.",
      tips: [
        "Pulse refreshes assignment data automatically in the background.",
        "Open the linked materials while the brief is fresh.",
        "Turn on assignment notifications in Settings if you want a nudge.",
      ],
      route: "/assignments",
      icon: ClipboardList,
      selectors: PAGE_TARGETS,
    },
    {
      key: "notifications",
      chapter: "Academics",
      title: "Notification centre",
      body: "Every alert lives here: attendance changes, results, seating, materials, classes, chat and updates. Unread counts appear on the nav, and the same events can reach you through Web Push or email when enabled.",
      tips: [
        "Use quiet hours and the daily cap to protect study time.",
        "Exam-week mode keeps only the highest-value alerts.",
        "Test notifications from Settings before relying on them.",
      ],
      route: "/notifications",
      icon: Bell,
      selectors: PAGE_TARGETS,
    },
    {
      key: "materials",
      chapter: "Academics",
      title: "Course materials and PDF search",
      body: "Materials lists slides, notes, question banks, Q&A and MCQ sets from the portal. Download a unit, subject or ISA bundle, search inside indexed PDFs, or queue OCR so scanned slides become searchable.",
      tips: [
        "Use Index PDFs to make a subject searchable in the background.",
        "Search returns the file, page and a snippet; tap to jump there.",
        "Download the subject/ISA bundle when an AI tool needs the source files.",
      ],
      route: "/materials",
      icon: Layers,
      selectors: PAGE_TARGETS,
    },
    {
      key: "annotations",
      chapter: "Study",
      title: "PDF annotations that stay with the page",
      body: "In the PDF reader you can drag area highlights, pin notes, draw freehand and erase with three brush sizes. Marks are private, stored by page coordinates, and listed in Study → PDF annotations for revision.",
      tips: [
        "Use colours for different kinds of revision.",
        "The annotations list jumps straight back to the cited page.",
        "Erase works on highlights, notes and freehand strokes.",
      ],
      route: "/study/annotations",
      icon: Highlighter,
      selectors: PAGE_TARGETS,
    },
    {
      key: "esa_papers",
      chapter: "Study",
      title: "ESA Paper Vault",
      body: "Browse previous end-semester papers by semester, subject and year. The vault points to the original student-run PES-ESA archive instead of re-hosting copyrighted papers.",
      tips: [
        "Start with the most recent paper, then work backwards.",
        "Filter by subject code when the semester list is long.",
        "Use the archive credit link to explore more papers.",
      ],
      route: "/study/esa-papers",
      icon: FileText,
      selectors: PAGE_TARGETS,
    },
    {
      key: "placement_tales",
      chapter: "Study",
      title: "Placement Tales",
      body: "Read interview experiences from PESU seniors — roles, rounds, pay and tips — filtered by company, verdict, branch, batch and placement type. Stories are mirrored from the public PESU Placement Tales archive and open fully inside Pulse, with a link to vote on the original.",
      tips: [
        "Check company patterns before an interview.",
        "Read rejected experiences too — they show where rounds went wrong.",
        "Use the original story link to vote it helpful.",
      ],
      route: "/placements",
      icon: Briefcase,
      selectors: PAGE_TARGETS,
    },
    {
      key: "shared_inbox",
      chapter: "Study",
      title: "Shared inbox from your phone",
      body: "Use Android's share sheet or your browser share menu to send a PDF or link into Pulse. Items land in a private inbox, and shared PDFs can be indexed for search and AI Tutor.",
      tips: [
        "Works from WhatsApp, Drive, Files and most document readers.",
        "Files are visible only to your account.",
        "Delete items you no longer need from the inbox.",
      ],
      route: "/share",
      icon: Inbox,
      selectors: PAGE_TARGETS,
    },
    {
      key: "flashcards",
      chapter: "Study",
      title: "Flashcards and spaced review",
      body: "Import Anki .apkg files or CSV/TSV decks from AnkiDroid, ChatGPT or another tool. Pulse keeps tags, media and review history, then schedules cards with FSRS so you review exactly when it matters.",
      tips: [
        "Re-import the same deck to update text and tags without resetting reviews.",
        "Rate with Again, Hard, Good or Easy; learning cards come back later.",
        "Export any deck back to AnkiDroid as .apkg or CSV.",
      ],
      route: "/study",
      icon: BookOpen,
      selectors: PAGE_TARGETS,
    },
    {
      key: "ai_bundle",
      chapter: "Study",
      title: "AI decks and mock ISA papers",
      body: "The AI prompt page builds a ready-to-paste prompt for ChatGPT, Claude or Gemini. It can produce one combined ZIP with cards.csv, media and isa_papers.json: a tagged Anki deck plus up to three complete mock ISA papers.",
      tips: [
        "Download the subject/ISA resource bundle first so the AI can read SYLLABUS.md.",
        "Correct answers stay source-grounded; distractors are deliberately plausible.",
        "Import the ZIP in Study; papers then appear in Study Buddy.",
      ],
      route: "/study/anki-prompt",
      icon: Sparkles,
      selectors: PAGE_TARGETS,
    },
    {
      key: "study_analytics",
      chapter: "Study",
      title: "Study analytics",
      body: "Study analytics shows your 14-day due forecast, review load, 30-day retention and leech cards. It answers whether you are studying enough, too late, or stuck on the same difficult cards.",
      tips: [
        "Check the forecast before a busy week.",
        "Low retention means slower, more frequent reviews.",
        "Rewrite or suspend leeches instead of repeating them forever.",
      ],
      route: "/study/analytics",
      icon: BarChart3,
      selectors: PAGE_TARGETS,
    },
    {
      key: "study_buddy",
      chapter: "Study",
      title: "Study Buddy ISA simulator",
      body: "Study Buddy builds the 40-mark ISA pattern: 16 one-mark MCQs, four two-mark MCQs and four four-mark long answers in 60 minutes. Use deck-generated papers, portal MCQs, or AI mock papers imported from isa_papers.json.",
      tips: [
        "Practice mode gives instant feedback; mock mode runs the real timer.",
        "Imported AI papers include explanations and model answers.",
        "Long answers are self-assessed against keywords and a model answer.",
      ],
      route: "/study-buddy",
      icon: GraduationCap,
      selectors: PAGE_TARGETS,
    },
    {
      key: "ai_tutor",
      chapter: "Study",
      title: "AI Tutor with citations",
      body: "AI Tutor is optional and off by default. When enabled, it retrieves the most relevant pages from your materials or a selected deck, sends only those excerpts to the configured AI provider, and answers with file/page or card citations.",
      tips: [
        "Enable it in Settings before opening the tutor.",
        "Open every citation; AI answers can still be wrong.",
        "Add your own Gemini, Groq or OpenRouter key to bypass the shared quota.",
      ],
      route: "/ai-tutor",
      icon: Sparkles,
      selectors: PAGE_TARGETS,
    },
    {
      key: "section",
      chapter: "Campus",
      title: "Your section hub",
      body: "The section page is more than a chat. It includes classmates, polls, lost and found, study groups, anonymous doubts with verified answers, shared decks and official notices.",
      tips: [
        "Directory sharing is opt-out; attendance sharing is opt-in.",
        "Official notices are pinned above regular section posts.",
        "Share only decks you wrote yourself.",
      ],
      route: "/section",
      icon: Users,
      selectors: PAGE_TARGETS,
    },
    {
      key: "clubs",
      chapter: "Campus",
      title: "E-Clubs",
      body: "E-Clubs are student-created communities for technology, cybersecurity, sports, music and anything else. Join one to see its members and its own chat room.",
      tips: [
        "Browse by topic to find your people.",
        "Create a club when your topic is missing.",
        "Club chat stays separate from your section room.",
      ],
      route: "/clubs",
      icon: Compass,
      selectors: PAGE_TARGETS,
    },
    {
      key: "chat",
      chapter: "Campus",
      title: "Chat and message controls",
      body: "Chat has the section room and direct messages. Direct requests need acceptance, and Settings controls whether anyone, your course or only your section can start a conversation.",
      tips: [
        "Block a conversation from the chat or the roster.",
        "Cross-section DMs need both students to opt in.",
        "Messages can be replied to, reported or removed by moderators.",
      ],
      route: "/chat",
      icon: MessageCircle,
      selectors: PAGE_TARGETS,
    },
    {
      key: "duels",
      chapter: "Campus",
      title: "Pulse Duel",
      body: "Pulse Duel has invite-only 1v1 and multi-versus flashcard matches plus Solo-dolo practice. Pick a playable deck; in multiplayer share the code or link, gather players and start when everyone is ready. Solo-dolo starts immediately and races the clock against your own best score and finish time. Rematches draw a fresh set from the deck.",
      tips: [
        "Pick Solo-dolo to practice alone against the timer and your personal best.",
        "Decks need at least 5 active cards and four different answers; the default match uses 10.",
        "Each multiplayer player gets two cooperative pauses; leaving for more than 30 seconds forfeits a live duel.",
      ],
      route: "/duels",
      icon: Swords,
      selectors: PAGE_TARGETS,
    },
    {
      key: "achievements",
      chapter: "Progress",
      title: "Streaks, XP, goals and achievements",
      body: "Studying keeps a streak and earns XP. Daily and weekly goals, levels, badges, challenge targets, streak repairs and freezes make the habit visible without touching your flashcard schedule.",
      tips: [
        "The streak calendar and goals appear on Today.",
        "Claim completed challenges before their grace period ends.",
        "The gamification switch pauses every phase without deleting progress.",
      ],
      route: "/achievements",
      icon: Trophy,
      selectors: PAGE_TARGETS,
    },
    {
      key: "rewards",
      chapter: "Progress",
      title: "Rewards and cosmetics",
      body: "Rewards turns study and duel activity into a weekly chest, freeze tokens, profile frames, theme accents, Jago outfits and titles. Cosmetics are private preferences or profile decoration; they never unlock academic data.",
      tips: [
        "Open the weekly chest after a qualifying week.",
        "Equip a frame, accent or title from Rewards.",
        "Pausing gamification hides cosmetics but keeps what you earned.",
      ],
      route: "/rewards",
      icon: Gift,
      selectors: PAGE_TARGETS,
    },
    {
      key: "leaderboards",
      chapter: "Progress",
      title: "Opt-in leaderboards",
      body: "Leaderboards rank study activity by section, course and global scope. They are strictly opt-in: you choose whether to appear and whether to show your display name or an anonymous alias.",
      tips: [
        "Attendance, marks, grades, SRN and email never appear in rankings.",
        "Staff accounts are excluded from the student rankings.",
        "Change visibility any time in Settings → Leaderboards.",
      ],
      route: "/leaderboards",
      icon: Medal,
      selectors: PAGE_TARGETS,
    },
    {
      key: "profile",
      chapter: "Campus",
      title: "Your Pulse profile",
      body: "Your Pulse profile shows the bio, badges, titles and study stats you choose to share. Visibility is controlled separately from chat and photo privacy, and academic data is never part of the public profile.",
      tips: [
        "Set who can see your profile in Settings.",
        "Hide badges or study stats independently.",
        "Your PESU photo follows the separate photo privacy setting.",
      ],
      route: user?.id ? `/pulse/${user.id}` : "/settings",
      icon: Award,
      selectors: PAGE_TARGETS,
    },
    {
      key: "invite",
      chapter: "Campus",
      title: "Invite classmates",
      body: "Invite a classmate with your personal QR code or link. New accounts still need admin approval, and pending students see a clear access screen until they are approved.",
      tips: [
        "Regenerate the QR to revoke the old invite.",
        "Share only with students who should join your section.",
        "Admins approve new accounts from the staff console.",
      ],
      route: "/invite",
      icon: UserPlus,
      selectors: PAGE_TARGETS,
    },
    {
      key: "explore",
      chapter: "Discover",
      title: "Explore with Jago",
      body: "Explore is the feature catalogue. Each card has a short tour and a 'Show me' button that opens the real page. Jago also surfaces contextual tips, one feature at a time, and remembers what you have already seen.",
      tips: [
        "Replay the full platform tour from the button here.",
        "Revisit any individual feature without waiting for a tip.",
        "Jago thoughts can be paused if you prefer a quieter app.",
      ],
      route: "/explore",
      icon: Compass,
      selectors: ["[data-tour='explore-tour']", ...PAGE_TARGETS],
    },
    {
      key: "privacy",
      chapter: "Discover",
      title: "Privacy, security and account controls",
      body: "Settings is the control room: attendance target and widgets, daily email briefs, push notifications, photo/profile/chat privacy, active sessions, password, MFA, PESU relinking and the gamification switch.",
      tips: [
        "Review active sessions and sign out devices you do not recognise.",
        "Enable MFA before sharing a device or joining staff.",
        "Unlinking PESU deletes cached portal data but keeps your Pulse account.",
      ],
      route: "/settings",
      icon: Settings2,
      selectors: ["[data-tour='settings-security']", ...PAGE_TARGETS],
    },
    {
      key: "device",
      chapter: "Discover",
      title: "Appearance, accessibility and data",
      body: "Make Pulse comfortable on your device: theme and accent colour, larger text, reduced motion, offline snapshots, low-data polling, installable PWA mode, and your own AI key for higher limits.",
      tips: [
        "Text size and reduced motion are device-level preferences.",
        "Low-data mode backs off polling and sends Save-Data.",
        "Install from your browser menu for an app-like experience.",
      ],
      route: "/settings",
      icon: Gauge,
      selectors: ["[data-tour='settings-device']", ...PAGE_TARGETS],
    },
  ];

  if (isStaff(user)) {
    const staffUnlocked = Boolean(user?.mfa_enabled && user?.mfa_recent);
    steps.push({
      key: "staff",
      chapter: "Staff",
      title: "Staff console and operations",
      body:
        "Your staff roles unlock the admin console and, where permitted, operations. Accounts are approved or suspended here; roles are assigned by Super Admins; notices, moderation, feature flags and catalog overrides are audited." +
        (staffUnlocked
          ? ""
          : " On this visit the console shows the MFA gate until you confirm an authenticator code; that gate is the spotlighted card."),
      tips: [
        "Staff access always requires MFA and sensitive actions require a recent step-up.",
        "Every mutation is written to the HMAC hash-chained audit log.",
        "Feature flags pause phases without deleting student progress.",
      ],
      route: "/admin",
      icon: ShieldCheck,
      selectors: PAGE_TARGETS,
    });
  }

  steps.push({
    key: "finish",
    chapter: "Welcome",
    title: "You're ready to explore",
    body: "That's the whole platform. Start with Today, link PESU Academy if you have not already, and build the study loop that fits your week.",
    tips: [
      "Finish to mark onboarding complete and return to the dashboard.",
      "Replay any time from Explore, Settings, or the command palette.",
      "Your tour progress is saved to your account and works across devices.",
    ],
    route: "/",
    icon: CheckCircle2,
    centered: true,
  });

  if (user) {
    const gamificationOn = user.gamification_enabled ?? true;
    const phaseOn = (key: string, fallback: boolean) =>
      gamificationOn && (user.platform_features?.[key] ?? fallback);
    const pausedNotes: Record<string, string> = {};
    if (!phaseOn("achievements", true)) {
      pausedNotes.achievements =
        "Achievements are currently paused on this deployment; your saved progress returns when staff re-enable the phase.";
    }
    if (!phaseOn("rewards", false)) {
      pausedNotes.rewards =
        "Rewards are currently paused on this deployment; this page shows the paused state and your saved items return when staff re-enable the phase.";
    }
    if (!phaseOn("leaderboards", false)) {
      pausedNotes.leaderboards =
        "Leaderboards are currently disabled on this deployment; this page explains the opt-in rankings until staff enable the phase.";
    }
    if (!phaseOn("duels", true)) {
      pausedNotes.duels =
        "Pulse Duel is currently paused on this deployment; this page shows the paused state until staff re-enable it.";
    }
    for (const step of steps) {
      const note = pausedNotes[step.key];
      if (note) step.body = `${step.body} ${note}`;
    }
  }

  const prefetchByKey: Record<string, string[]> = {
    welcome: [
      "/dashboard",
      "/today",
      "/assignments",
      "/flashcards/summary",
      "/gamification/progress",
    ],
    pesu_link: [
      "/dashboard",
      "/today",
      "/assignments",
      "/flashcards/summary",
      "/gamification/progress",
    ],
    today: [
      "/dashboard",
      "/today",
      "/assignments",
      "/flashcards/summary",
      "/gamification/progress",
    ],
    navigation: [
      "/dashboard",
      "/today",
      "/assignments",
      "/flashcards/summary",
      "/gamification/progress",
    ],
    attendance: ["/attendance"],
    timetable: ["/timetable"],
    results: ["/results"],
    exam: ["/dashboard", "/flashcards/summary"],
    assignments: ["/assignments"],
    notifications: ["/updates/center?limit=100", "/notifications/status"],
    materials: [
      "/materials",
      "/materials/bookmarks",
      "/materials/index-all/status",
      "/materials/index-subject/active",
      "/materials/index-unit/active",
    ],
    annotations: ["/materials/annotations/recent?limit=200"],
    esa_papers: [],
    placement_tales: [],
    shared_inbox: ["/share/items"],
    flashcards: [
      "/flashcards/decks",
      "/flashcards/summary",
      "/attendance",
      "/results",
      "/materials",
      "/materials/annotations/recent?limit=6",
    ],
    ai_bundle: [],
    study_analytics: ["/flashcards/analytics"],
    study_buddy: ["/study-buddy/overview"],
    ai_tutor: ["/ai/status", "/materials"],
    section: ["/section", "/section/notices"],
    clubs: ["/clubs"],
    chat: ["/chat/threads", "/chat/wallpaper"],
    duels: ["/duels", "/duels/decks", "/section"],
    achievements: ["/achievements"],
    rewards: ["/rewards"],
    leaderboards: ["/leaderboards?window=weekly"],
    profile: user?.id ? [`/profile/${user.id}`] : [],
    invite: ["/invites/me"],
    explore: [],
    privacy: ["/settings", "/ai/status"],
    device: ["/settings", "/ai/status"],
    staff: ["/admin/overview", "/admin/roles"],
    finish: [
      "/dashboard",
      "/today",
      "/assignments",
      "/flashcards/summary",
      "/gamification/progress",
    ],
  };

  return steps.map((step) => ({
    ...step,
    prefetch: prefetchByKey[step.key] ?? [],
  }));
}
