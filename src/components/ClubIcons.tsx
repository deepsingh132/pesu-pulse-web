import {
  Activity,
  Bell,
  Bot,
  Briefcase,
  BookOpen,
  Camera,
  Cloud,
  Code2,
  Coffee,
  Compass,
  Cpu,
  Film,
  FlaskConical,
  Flag,
  Gamepad2,
  Gift,
  Globe,
  GraduationCap,
  Handshake,
  Heart,
  Laptop,
  Leaf,
  Lightbulb,
  Medal,
  Megaphone,
  MessageCircle,
  Mic,
  Music,
  Newspaper,
  Palette,
  PenTool,
  Puzzle,
  Radio,
  Rocket,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Users,
  Wrench,
  Zap,
} from "lucide-react";
import { useMemo, useState, type ComponentType, type ReactNode } from "react";

export type ClubIconComponent = ComponentType<{ className?: string }>;

export interface ClubIconOption {
  key: string;
  label: string;
  category: "custom" | "lucide";
  keywords: string;
  icon: ClubIconComponent;
}

function SvgIcon({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function CustomPulseIcon({ className }: { className?: string }) {
  return (
    <SvgIcon className={className}>
      <path d="M3 12h4l2.2-5 3.4 10 2.2-5H21" />
    </SvgIcon>
  );
}

function CustomSparkIcon({ className }: { className?: string }) {
  return (
    <SvgIcon className={className}>
      <path d="M11 3l1.8 5.4L18 10l-5.2 1.6L11 17l-1.8-5.4L4 10l5.2-1.6L11 3Z" />
      <path d="M19 15l.7 2.1L22 18l-2.3.9L19 21l-.7-2.1L16 18l2.3-.9L19 15Z" />
    </SvgIcon>
  );
}

function CustomFeedbackIcon({ className }: { className?: string }) {
  return (
    <SvgIcon className={className}>
      <path d="M4 5h16v11H9l-5 4V5Z" />
      <path d="M8 9h8M8 12h5" />
    </SvgIcon>
  );
}

function CustomOrbitIcon({ className }: { className?: string }) {
  return (
    <SvgIcon className={className}>
      <circle cx="12" cy="12" r="3" />
      <ellipse cx="12" cy="12" rx="9" ry="4.5" transform="rotate(-25 12 12)" />
      <circle cx="19" cy="7" r="1" />
    </SvgIcon>
  );
}

function CustomCrestIcon({ className }: { className?: string }) {
  return (
    <SvgIcon className={className}>
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" />
      <path d="M9 12l2 2 4-5" />
    </SvgIcon>
  );
}

function CustomCodeIcon({ className }: { className?: string }) {
  return (
    <SvgIcon className={className}>
      <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />
    </SvgIcon>
  );
}

const CUSTOM_ICONS: ClubIconOption[] = [
  {
    key: "custom:pulse",
    label: "Pulse Wave",
    category: "custom",
    keywords: "heartbeat activity health attendance",
    icon: CustomPulseIcon,
  },
  {
    key: "custom:spark",
    label: "Idea Spark",
    category: "custom",
    keywords: "star magic idea creativity",
    icon: CustomSparkIcon,
  },
  {
    key: "custom:feedback",
    label: "Feedback Bubble",
    category: "custom",
    keywords: "chat bug review feedback message",
    icon: CustomFeedbackIcon,
  },
  {
    key: "custom:orbit",
    label: "Orbit",
    category: "custom",
    keywords: "space community tech circle",
    icon: CustomOrbitIcon,
  },
  {
    key: "custom:crest",
    label: "Crest",
    category: "custom",
    keywords: "shield club badge verify",
    icon: CustomCrestIcon,
  },
  {
    key: "custom:code",
    label: "Code Brackets",
    category: "custom",
    keywords: "dev programming technology computer",
    icon: CustomCodeIcon,
  },
];

const LUCIDE_ICONS: Array<[string, ClubIconComponent, string]> = [
  ["Code2", Code2, "programming developer technology"],
  ["ShieldCheck", ShieldCheck, "security privacy cyber safe"],
  ["Gamepad2", Gamepad2, "gaming games esports"],
  ["Music", Music, "songs band audio"],
  ["Palette", Palette, "design art drawing creative"],
  ["Briefcase", Briefcase, "career business work internship"],
  ["GraduationCap", GraduationCap, "academics study university"],
  ["Trophy", Trophy, "sports win competition"],
  ["Sparkles", Sparkles, "magic creative ideas"],
  ["Users", Users, "community group people"],
  ["MessageCircle", MessageCircle, "chat talk discussion"],
  ["BookOpen", BookOpen, "reading books literature study"],
  ["Compass", Compass, "explore discover travel"],
  ["Swords", Swords, "debate battle competition"],
  ["Gift", Gift, "rewards gifts fun"],
  ["Medal", Medal, "award achievement winner"],
  ["Activity", Activity, "pulse health fitness"],
  ["Bell", Bell, "notices announcements alerts"],
  ["Camera", Camera, "photography photos media"],
  ["Heart", Heart, "love charity community"],
  ["Rocket", Rocket, "startup launch space build"],
  ["Cpu", Cpu, "hardware ai chips robotics"],
  ["Globe", Globe, "international languages culture"],
  ["Wrench", Wrench, "build repair maker diy"],
  ["FlaskConical", FlaskConical, "science chemistry lab research"],
  ["Bot", Bot, "ai robotics automation"],
  ["Film", Film, "movies cinema video"],
  ["Mic", Mic, "podcast singing speaking music"],
  ["PenTool", PenTool, "writing design drawing"],
  ["Cloud", Cloud, "weather cloud computing"],
  ["Coffee", Coffee, "chill meetup hangout"],
  ["Laptop", Laptop, "coding computers technology"],
  ["Lightbulb", Lightbulb, "ideas innovation startups"],
  ["Puzzle", Puzzle, "puzzles games problem solving"],
  ["Star", Star, "favorites featured best"],
  ["Zap", Zap, "energy fast power"],
  ["Flag", Flag, "flags events team"],
  ["Handshake", Handshake, "partnership community help"],
  ["Leaf", Leaf, "environment nature green"],
  ["Megaphone", Megaphone, "announcements marketing events"],
  ["Newspaper", Newspaper, "news journalism writing"],
  ["Radio", Radio, "audio podcast music broadcast"],
  ["ScrollText", ScrollText, "history law writing stories"],
];

function humanizeIconName(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/(\D)(\d)/g, "$1 $2");
}

export const CLUB_ICONS: ClubIconOption[] = [
  ...CUSTOM_ICONS,
  ...LUCIDE_ICONS.map(([name, icon, keywords]) => ({
    key: `lucide:${name}`,
    label: humanizeIconName(name),
    category: "lucide" as const,
    keywords,
    icon,
  })),
];

const ICON_MAP = new Map<string, ClubIconComponent>(
  CLUB_ICONS.map((option) => [option.key, option.icon]),
);

export function getClubIcon(key: string | null | undefined): ClubIconComponent | null {
  if (!key) return null;
  return ICON_MAP.get(key) ?? null;
}

const PRIMARY_CLUB_ICON_KEYS = [
  "lucide:ShieldCheck",
  "lucide:Users",
  "lucide:Code2",
  "lucide:Palette",
  "lucide:Music",
  "lucide:Trophy",
] as const;

export function ClubIconPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [query, setQuery] = useState("");
  const primary = PRIMARY_CLUB_ICON_KEYS.map((key) =>
    CLUB_ICONS.find((option) => option.key === key),
  ).filter((option): option is ClubIconOption => Boolean(option));
  const selectedOutside = value && !PRIMARY_CLUB_ICON_KEYS.includes(
    value as (typeof PRIMARY_CLUB_ICON_KEYS)[number],
  )
    ? CLUB_ICONS.find((option) => option.key === value)
    : undefined;
  const visible = selectedOutside ? [...primary, selectedOutside] : primary;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return CLUB_ICONS;
    return CLUB_ICONS.filter((option) =>
      `${option.label} ${option.key} ${option.category} ${option.keywords}`
        .toLowerCase()
        .includes(needle),
    );
  }, [query]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {visible.map((option) => {
          const Icon = option.icon;
          const selected = value === option.key;
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => onChange(option.key)}
              aria-pressed={selected}
              aria-label={`${option.label} club icon`}
              data-tooltip={option.label}
              className={`flex size-[38px] items-center justify-center rounded-[8px] border transition ${
                selected
                  ? "border-lime/50 bg-lime/10 text-lime"
                  : "border-line bg-elevated text-muted hover:text-ink"
              }`}
            >
              <Icon className="size-4" />
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((current) => !current)}
          aria-expanded={moreOpen}
          className="flex h-[38px] items-center justify-center rounded-[8px] border border-line bg-elevated px-3 text-[10px] font-medium text-muted transition hover:text-ink"
        >
          {moreOpen ? "Fewer icons" : "More icons"}
        </button>
      </div>
      {moreOpen ? (
        <div className="space-y-2 rounded-[10px] border border-line bg-elevated/40 p-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-dim" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search icons…"
              aria-label="Search club icons"
              className="h-[34px] w-full rounded-[8px] border border-line bg-elevated pl-8 pr-3 text-[11px] text-ink outline-none placeholder:text-dim focus:border-lime/60"
            />
          </div>
          <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onChange("")}
              aria-pressed={value === ""}
              data-tooltip="Use the topic's default icon"
              className={`flex min-h-9 items-center gap-2 rounded-[8px] border px-2 py-1.5 text-left text-[10px] transition ${
                value === ""
                  ? "border-lime/50 bg-lime/10 text-lime"
                  : "border-line text-muted hover:bg-elevated hover:text-ink"
              }`}
            >
              <Sparkles className="size-3.5 shrink-0" />
              <span className="truncate">Topic default</span>
            </button>
            {filtered.map((option) => {
              const Icon = option.icon;
              const selected = value === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => onChange(option.key)}
                  aria-pressed={selected}
                  data-tooltip={option.label}
                  className={`flex min-h-9 items-center gap-2 rounded-[8px] border px-2 py-1.5 text-left text-[10px] transition ${
                    selected
                      ? "border-lime/50 bg-lime/10 text-lime"
                      : "border-line text-muted hover:bg-elevated hover:text-ink"
                  }`}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span className="truncate">{option.label}</span>
                </button>
              );
            })}
            {filtered.length === 0 ? (
              <p className="col-span-full py-3 text-center text-[10px] text-dim">
                No icons match “{query.trim()}”.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
