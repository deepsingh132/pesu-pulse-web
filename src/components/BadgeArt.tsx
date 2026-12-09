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
        <g>
          <path
            d="M-18 9 L-13 -11 L-4 -2 L0 -15 L4 -2 L13 -11 L18 9 Z"
            fill="currentColor"
          />
          <path d="M-18 12 L18 12" {...common} strokeWidth={4} />
          <circle cx={-13} cy={-14} r={2.2} fill="currentColor" />
          <circle cx={0} cy={-19} r={2.2} fill="currentColor" />
          <circle cx={13} cy={-14} r={2.2} fill="currentColor" />
        </g>
      );
    case "comeback":
      return (
        <g>
          <path d="M0 15 L0 -14" {...common} strokeWidth={5} />
          <path d="M-11 -2 L0 -14 L11 -2" {...common} strokeWidth={5} />
          <path d="M-16 12 L-8 8 M16 12 L8 8" {...common} strokeWidth={3} />
        </g>
      );
    default:
      return <circle cx={0} cy={0} r={13} {...common} />;
  }
}

function GlyphOverlay({
  badgeKey,
  x,
  y,
  scale,
}: {
  badgeKey: string;
  x: number;
  y: number;
  scale: number;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      color="#ffffff"
      style={{ filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.45))" }}
    >
      <Glyph badgeKey={badgeKey} />
    </g>
  );
}

function WingedShieldBadge({
  badgeKey,
  metal,
  gem,
  size,
  earned,
  className,
}: {
  badgeKey: string;
  metal: { light: string; mid: string; dark: string };
  gem: { light: string; mid: string; dark: string };
  size: number;
  earned: boolean;
  className: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      viewBox="0 0 626 329"
      width={size}
      height={(size * 329) / 626}
      aria-hidden="true"
      className={className}
      style={earned ? undefined : { filter: "grayscale(1)", opacity: 0.55 }}
    >
      <defs>
        <linearGradient id={`${uid}-gold`} x2="0.2" y2="1">
          <stop stopColor={metal.light} />
          <stop offset="0.3" stopColor={metal.mid} />
          <stop offset="0.7" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.dark} />
        </linearGradient>
        <linearGradient id={`${uid}-blue`} x2="0.8" y2="1">
          <stop stopColor={gem.dark} />
          <stop offset="0.45" stopColor={gem.mid} />
          <stop offset="1" stopColor={gem.dark} />
        </linearGradient>
        <linearGradient id={`${uid}-silver`} x2="0.5" y2="1">
          <stop stopColor="#fff" />
          <stop offset="0.5" stopColor={metal.light} />
          <stop offset="1" stopColor={metal.mid} />
        </linearGradient>
        <linearGradient id={`${uid}-gem`} x2="0.3" y2="1">
          <stop stopColor={gem.light} />
          <stop offset="0.4" stopColor={gem.mid} />
          <stop offset="1" stopColor={gem.dark} />
        </linearGradient>
        <radialGradient id={`${uid}-shine`}>
          <stop stopColor="white" />
          <stop offset="0.2" stopColor="#fff" />
          <stop offset="0.5" stopColor={gem.light} />
          <stop offset="1" stopColor={gem.mid} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g stroke="#a74a00" strokeWidth="3" strokeLinejoin="round">
        {/* wings */}
        <g fill={`url(#${uid}-gold)`}>
          <path d="M238 139 Q114 113 67 20 Q52 103 149 143Z" />
          <path d="M230 148 Q105 151 57 92 Q74 161 173 169Z" />
          <path d="M224 159 Q111 189 75 146 Q105 211 183 192Z" />
          <path d="M221 174 Q129 224 91 194 Q123 248 198 209Z" />
          <path d="M224 190 Q155 249 123 227 Q155 268 213 222Z" />
          <path d="M228 204 Q173 264 151 246 Q181 276 226 231Z" />
        </g>
        <g fill={`url(#${uid}-gold)`}>
          <path d="M388 139 Q512 113 559 20 Q574 103 477 143Z" />
          <path d="M396 148 Q521 151 569 92 Q552 161 453 169Z" />
          <path d="M402 159 Q515 189 551 146 Q521 211 443 192Z" />
          <path d="M405 174 Q497 224 535 194 Q503 248 428 209Z" />
          <path d="M402 190 Q471 249 503 227 Q471 268 413 222Z" />
          <path d="M398 204 Q453 264 475 246 Q445 276 400 231Z" />
        </g>
        {/* inner feathers */}
        <g fill={`url(#${uid}-silver)`} stroke="#53638e" strokeWidth="2">
          <path d="M242 120 Q177 93 148 76 Q177 123 231 151Z" />
          <path d="M235 137 Q178 123 157 109 Q177 149 231 166Z" />
          <path d="M228 157 Q180 153 169 141 Q181 180 227 182Z" />
          <path d="M226 176 Q183 183 180 171 Q190 205 228 198Z" />
          <path d="M384 120 Q449 93 478 76 Q449 123 395 151Z" />
          <path d="M391 137 Q448 123 469 109 Q449 149 395 166Z" />
          <path d="M398 157 Q446 153 457 141 Q445 180 399 182Z" />
          <path d="M400 176 Q443 183 446 171 Q436 205 398 198Z" />
        </g>
        {/* shield */}
