import { useId } from "react";

import type { AchievementBadge } from "../lib/types";

type Tier = AchievementBadge["tier"];

const METAL: Record<Tier, { light: string; mid: string; dark: string }> = {
  common: { light: "#ffd9a3", mid: "#c47a33", dark: "#5b3215" },
  uncommon: { light: "#f2fbff", mid: "#9bb9cf", dark: "#38536a" },
  rare: { light: "#fff1b8", mid: "#d9a521", dark: "#6b4600" },
  epic: { light: "#fff8d6", mid: "#f4c542", dark: "#7a4700" },
};

const GEM: Record<string, { light: string; mid: string; dark: string }> = {
  first_review: { light: "#e7fffb", mid: "#4fd1c5", dark: "#0f766e" },
  streak_7: { light: "#e0f3ff", mid: "#38bdf8", dark: "#075985" },
  streak_30: { light: "#fff6cc", mid: "#f59e0b", dark: "#9a3412" },
  streak_100: { light: "#f7e8ff", mid: "#a855f7", dark: "#581c87" },
  reviews_100: { light: "#e7fff0", mid: "#22c55e", dark: "#166534" },
  reviews_1000: { light: "#ffe8f7", mid: "#ec4899", dark: "#831843" },
  first_imported_deck: { light: "#e8fff7", mid: "#34d399", dark: "#065f46" },
  first_media_deck: { light: "#ffe9f4", mid: "#f472b6", dark: "#9d174d" },
  isa_simulator: { light: "#ffe9e5", mid: "#ef4444", dark: "#7f1d1d" },
  perfect_week: { light: "#fff8d5", mid: "#fbbf24", dark: "#92400e" },
  comeback: { light: "#ffe8ee", mid: "#fb7185", dark: "#881337" },
};

function Glyph({ badgeKey }: { badgeKey: string }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (badgeKey) {
    case "first_review":
      return <path d="M-14 0 L-4 11 L15 -12" {...common} strokeWidth={5} />;
    case "streak_7":
    case "streak_30":
    case "streak_100":
      return (
        <g>
          <path
            d="M0 -18 C9 -8 15 0 15 9 A15 15 0 1 1 -15 9 C-15 0 -9 -8 0 -18Z"
            fill="currentColor"
            opacity={0.95}
          />
          <path
            d="M0 -4 C5 2 8 6 8 11 A8 8 0 1 1 -8 11 C-8 6 -5 2 0 -4Z"
            fill="#fff"
            opacity={0.6}
          />
        </g>
      );
    case "reviews_100":
      return (
        <g>
          <rect
            x={-15}
            y={-13}
            width={21}
            height={28}
            rx={3}
            transform="rotate(-9)"
            {...common}
          />
          <rect x={-4} y={-11} width={21} height={28} rx={3} {...common} />
          <path d="M-1 -2 L8 3 L-1 8" {...common} strokeWidth={3} />
        </g>
      );
    case "reviews_1000":
      return (
        <g>
          <rect
            x={-16}
            y={-13}
            width={19}
            height={25}
            rx={3}
            transform="rotate(-13)"
            {...common}
          />
          <rect
            x={-10}
            y={-15}
            width={19}
            height={25}
            rx={3}
            transform="rotate(-2)"
            {...common}
          />
          <rect x={-3} y={-12} width={20} height={27} rx={3} {...common} />
          <path d="M7 -12 L7 -22 L14 -17 L21 -22 L21 -12" fill="currentColor" />
        </g>
      );
    case "first_imported_deck":
      return (
        <g>
          <path
            d="M-17 -14 L0 -7 L17 -14 L17 13 L0 6 L-17 13 Z"
            {...common}
          />
          <path d="M0 -7 L0 6" {...common} strokeWidth={2.5} />
          <path d="M-10 -8 L-5 -6" {...common} strokeWidth={2.5} />
        </g>
      );
    case "first_media_deck":
      return (
        <g>
          <rect x={-16} y={-13} width={32} height={27} rx={4} {...common} />
          <circle cx={-7} cy={-4} r={3} fill="currentColor" />
          <path d="M-14 10 L-3 0 L5 8 L10 3 L16 10" {...common} strokeWidth={3} />
          <path d="M8 2 L18 8 L8 14 Z" fill="currentColor" opacity={0.9} />
        </g>
      );
    case "isa_simulator":
      return (
        <g>
          <rect x={-14} y={-16} width={28} height={32} rx={4} {...common} />
          <path
            d="M-7 -8 L7 -8 M-7 -1 L4 -1 M-7 6 L0 6"
            {...common}
            strokeWidth={2.5}
          />
          <path d="M2 8 L7 13 L16 3" {...common} strokeWidth={3.5} />
        </g>
      );
    case "perfect_week":
      return (
