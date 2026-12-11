import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Compass,
  ExternalLink,
  FileText,
  GraduationCap,
  Inbox,
  Sparkles,
  Layers,
  Loader2,
  Megaphone,
  MessageCircle,
  Search,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../context/Auth";
import { usePlatformTour } from "../context/PlatformTour";
import { api, ApiError } from "../lib/api";
import type { SearchGroup, SearchItem, SearchPayload } from "../lib/types";
import { Button, Modal, cx } from "./ui";

const ACTIONS: SearchItem[] = [
  { title: "Today", subtitle: "Your daily brief", href: "/", kind: "action" },
  {
    title: "Attendance",
    subtitle: "Subjects and bunk budgets",
    href: "/attendance",
    kind: "action",
  },
  {
    title: "Timetable",
    subtitle: "This week's classes",
    href: "/timetable",
    kind: "action",
  },
  {
    title: "Results",
    subtitle: "ISA, ESA and semester grades",
    href: "/results",
    kind: "action",
  },
  {
    title: "Exam mode",
    subtitle: "Countdown, seating, hall ticket and study plan",
    href: "/exam",
    kind: "action",
  },
  {
    title: "Section",
    subtitle: "Classmates, leaderboard and notices",
    href: "/section",
    kind: "action",
  },
  {
    title: "E-Clubs",
    subtitle: "Topic-led student communities",
    href: "/clubs",
    kind: "action",
  },
  {
    title: "Chat",
    subtitle: "Section room and direct messages",
    href: "/chat",
    kind: "action",
  },
  {
    title: "Study",
    subtitle: "Flashcard decks and reviews",
    href: "/study",
    kind: "action",
  },
  {
    title: "Create an Anki deck with AI",
    subtitle: "SYLLABUS.md-aware prompt for ChatGPT/Claude, then import the CSV",
    href: "/study/anki-prompt",
    kind: "study",
  },
  {
    title: "Study Buddy",
    subtitle: "ISA-style 40-mark mock test",
    href: "/study-buddy",
    kind: "study",
  },
  {
    title: "Achievements",
    subtitle: "Badges, titles and daily or weekly challenges",
    href: "/achievements",
    kind: "study",
  },
  {
    title: "Rewards",
    subtitle: "Weekly chest, freeze tokens, frames, accents and Jago cosmetics",
    href: "/rewards",
    kind: "study",
  },
  {
    title: "Pulse Duel",
    subtitle: "Invite one classmate to a 10-question flashcard duel",
    href: "/duels",
    kind: "study",
  },
  {
    title: "Leaderboards",
    subtitle: "Opt-in section, course and global study rankings",
    href: "/leaderboards",
    kind: "study",
  },
  {
    title: "Shared inbox",
    subtitle: "Links and PDFs sent from your share sheet",
    href: "/share",
    kind: "inbox",
  },
  {
    title: "Explore with Jago",
    subtitle: "Feature tours and shortcuts",
    href: "/explore",
    kind: "explore",
  },
  {
    title: "Replay platform tour",
    subtitle: "Spotlight walkthrough of every feature",
    href: "#platform-tour",
    kind: "explore",
  },
  {
    title: "Assignments",
    subtitle: "Deadlines and submission status",
    href: "/assignments",
    kind: "action",
  },
  {
    title: "Course materials",
    subtitle: "Slides, notes, QB, Q&A and MCQs",
    href: "/materials",
    kind: "action",
  },
  {
    title: "Settings",
    subtitle: "Targets, notifications and privacy",
    href: "/settings",
    kind: "action",
  },
  {
    title: "Open PESU Academy portal",
    subtitle: "Submit, register, pay or download from the official portal",
    href: "https://www.pesuacademy.com/Academy/s/studentProfilePESU",
    kind: "external",
    external: true,
  },
];

const ICONS: Record<string, typeof Compass> = {
  subject: BookOpen,
  assignment: ClipboardList,
  deck: Layers,
  card: Layers,
  material: FileText,
  classmate: Users,
  notice: Megaphone,
  chat: MessageCircle,
  club: Compass,
  action: ArrowRight,
  study: GraduationCap,
  ai: Sparkles,
  inbox: Inbox,
  explore: Compass,
  external: ExternalLink,
};

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { start: startPlatformTour } = usePlatformTour();
  const platform = user?.platform_features ?? {};
  const gamificationOn = user?.gamification_enabled ?? true;
  const actions = useMemo(
    () =>
      ACTIONS.filter((item) => {
        if (item.href === "/achievements") {
          return gamificationOn && (platform.achievements ?? true);
        }
        if (item.href === "/rewards") {
          return gamificationOn && (platform.rewards ?? false);
        }
        if (item.href === "/leaderboards") {
          return gamificationOn && (platform.leaderboards ?? false);
        }
        if (item.href === "/duels") {
          return gamificationOn && (platform.duels ?? true);
        }
        return true;
      }),
    [gamificationOn, platform.achievements, platform.duels, platform.leaderboards, platform.rewards],
  );
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(0);
  const requestId = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setGroups([]);
    setActive(0);
    // <dialog>.showModal() focuses the first focusable element (the close
    // button). Move focus to the search field after the dialog has opened so a
    // Ctrl/Cmd+K followed immediately by typing always lands here.
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const id = ++requestId.current;
    const term = query.trim();
    if (!term) {
      setGroups([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    // A short debounce keeps a fast typist from issuing one request per
    // keystroke. The request id above still discards out-of-order responses.
    const timer = window.setTimeout(async () => {
      try {
        const payload = await api.get<SearchPayload>(
          `/search?q=${encodeURIComponent(term)}&limit=6`,
        );
        if (id === requestId.current) {
          setGroups(payload.groups);
          setActive(0);
        }
      } catch (err) {
        if (id === requestId.current) {
          setGroups([]);
          setError(
            err instanceof ApiError ? err.message : "Search is unavailable.",
          );
        }
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, open, attempt]);

  const displayed = useMemo<SearchGroup[]>(() => {
    if (query.trim()) return groups;
    return [{ key: "actions", label: "Go to", items: actions }];
  }, [actions, groups, query]);

  const flat = useMemo(
    () => displayed.flatMap((group) => group.items),
    [displayed],
  );

  useEffect(() => {
    if (active > flat.length - 1) setActive(0);
  }, [active, flat.length]);

  function activate(item: SearchItem) {
    onClose();
    if (item.href === "#platform-tour") {
      startPlatformTour();
      return;
    }
    if (item.external) {
      window.open(item.href, "_blank", "noreferrer");
    } else {
      navigate(item.href);
    }
  }

  let cursor = -1;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Search PESU Pulse"
      subtitle="Subjects, assignments, cards, classmates, notices and chat"
      wide
    >
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-3.5 size-4 text-dim"
        />
        <input
          ref={inputRef}
          autoFocus
          role="combobox"
          aria-label="Search PESU Pulse"
          aria-autocomplete="list"
          aria-expanded={flat.length > 0}
          aria-controls="pulse-search-results"
          aria-activedescendant={
            flat[active] ? `pulse-search-option-${active}` : undefined
          }
          aria-describedby="pulse-search-help"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => Math.min(index + 1, Math.max(0, flat.length - 1)));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(0, index - 1));
            } else if (event.key === "Enter") {
              event.preventDefault();
              const item = flat[active];
              if (item) activate(item);
            }
          }}
          placeholder="Type to search, or pick a page…"
          className="w-full rounded-xl border border-line bg-elevated py-3 pl-10 pr-16 text-sm text-ink outline-none placeholder:text-dim focus:border-lime/50"
        />
        <kbd className="pointer-events-none absolute right-3 top-3 rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] text-dim">
          esc
        </kbd>
      </div>
      <p id="pulse-search-help" className="sr-only">
        Use the up and down arrows to choose a result, then Enter to open it.
        Escape closes search.
      </p>
      <p aria-live="polite" role="status" className="sr-only">
        {loading
          ? "Searching"
          : query.trim()
            ? `${flat.length} result${flat.length === 1 ? "" : "s"}`
            : `${flat.length} pages and actions`}
      </p>

      <div
        id="pulse-search-results"
        role="listbox"
        aria-label="Search results"
        className="mt-3 max-h-[24rem] overflow-y-auto overscroll-contain"
      >
        {loading ? (
          <div className="flex items-center gap-2 px-2 py-6 text-xs text-dim">
            <Loader2 className="size-3.5 animate-spin" />
            Searching…
          </div>
        ) : error ? (
          <div role="alert" className="px-2 py-6 text-center">
            <p className="text-sm text-danger">{error}</p>
            <p className="mt-1 text-xs text-muted">
              Check your connection, then retry.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Retry search
            </Button>
          </div>
        ) : flat.length === 0 ? (
          <p className="px-2 py-8 text-center text-sm text-muted">
            No matches for “{query.trim()}”.
          </p>
        ) : (
          displayed.map((group) => (
            <section
              key={group.key}
              role="group"
              aria-label={group.label}
              className="mb-2"
            >
              <p
                aria-hidden="true"
                className="px-2 pb-1 text-[10px] uppercase tracking-[0.14em] text-dim"
              >
                {group.label}
              </p>
              <div role="presentation" className="space-y-0.5">
                {group.items.map((item) => {
                  cursor += 1;
                  const index = cursor;
                  const Icon = ICONS[item.kind] ?? Compass;
                  return (
                    <button
                      key={`${group.key}-${item.href}-${item.title}`}
                      id={`pulse-search-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={index === active}
                      tabIndex={-1}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => activate(item)}
                      className={cx(
                        "flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition",
                        index === active
                          ? "bg-elevated text-ink ring-1 ring-lime/40"
                          : "text-muted hover:bg-elevated/60",
                      )}
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-muted">
                        <Icon aria-hidden="true" className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">
                          {item.title}
                        </span>
                        {item.subtitle ? (
                          <span className="mt-0.5 block truncate text-[11px] text-dim">
                            {item.subtitle}
                          </span>
                        ) : null}
                      </span>
                      {index === active ? (
                        <span
                          aria-hidden="true"
                          className="rounded border border-line px-1.5 py-0.5 text-[10px] text-dim"
                        >
                          ↵
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-line/60 pt-2 text-[10px] text-dim">
        <span>↑↓ navigate</span>
        <span>↵ open</span>
        <span>esc close</span>
        <span className="ml-auto">⌘K or Ctrl+K</span>
      </div>
    </Modal>
  );
}
