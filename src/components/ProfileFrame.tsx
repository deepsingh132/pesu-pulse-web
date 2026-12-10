import { useId } from "react";

import type { ProfileFrameKey } from "../lib/profileFrame";

const COLORS: Record<
  Exclude<ProfileFrameKey, "none">,
  { light: string; mid: string; dark: string }
> = {
  bronze: { light: "#f6d3a4", mid: "#b87333", dark: "#573015" },
  blue: { light: "#e6f5ff", mid: "#7cc7ff", dark: "#1e4d70" },
  rose: { light: "#ffe5f2", mid: "#f472b6", dark: "#7d1f4c" },
  flame: { light: "#fff0b8", mid: "#f97316", dark: "#7c2d12" },
  ice: { light: "#e7f3ff", mid: "#60a5fa", dark: "#1e3a8a" },
  gold: { light: "#fff7d1", mid: "#f4c542", dark: "#7a4700" },
  laurel: { light: "#dcffe8", mid: "#22c55e", dark: "#14532d" },
  aurora: { light: "#d9fff2", mid: "#34d399", dark: "#064e3b" },
  starlight: { light: "#e0e7ff", mid: "#818cf8", dark: "#312e81" },
};

function Wing({
  uid,
  mirrored,
}: {
  uid: string;
  mirrored?: boolean;
}) {
  return (
    <g
      transform={mirrored ? "translate(160 0) scale(-1 1)" : undefined}
      fill={`url(#${uid}-metal)`}
      stroke={`url(#${uid}-edge)`}
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      <path d="M56 46 C42 20 20 8 2 14 C18 30 34 44 46 58 Z" />
      <path d="M54 60 C40 34 18 26 1 34 C17 48 32 60 44 72 Z" />
      <path d="M52 74 C38 52 18 46 1 54 C17 67 31 78 43 90 Z" />
      <path d="M50 88 C37 70 18 68 1 78 C16 90 30 100 42 111 Z" />
      <path d="M48 102 C36 90 18 94 4 106 C18 114 30 121 40 130 Z" />
      <path d="M45 116 C34 110 20 118 10 132 C23 128 34 130 41 134 Z" />
    </g>
  );
}

function RotatedPetals({
  count,
  fill,
  stroke,
  path,
}: {
  count: number;
  fill: string;
  stroke: string;
  path: string;
}) {
  return (
    <g fill={fill} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round">
      {Array.from({ length: count }).map((_, index) => (
        <path
          key={index}
          d={path}
          transform={`rotate(${(360 / count) * index} 80 80)`}
        />
      ))}
    </g>
  );
}

export function ProfileFrame({
  variant,
  className = "",
  glow = false,
}: {
  variant: ProfileFrameKey;
  className?: string;
  glow?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (variant === "none") return null;
  const colors = COLORS[variant];

  return (
    <svg
      viewBox="0 0 160 160"
      className={className}
      aria-hidden="true"
      style={{
        pointerEvents: "none",
        ...(glow
          ? {
              filter: `drop-shadow(0 0 10px ${colors.mid}) drop-shadow(0 0 24px ${colors.mid}55)`,
            }
          : {}),
      }}
    >
      <defs>
        <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors.dark} />
          <stop offset="0.3" stopColor={colors.mid} />
          <stop offset="0.56" stopColor={colors.light} />
          <stop offset="0.78" stopColor={colors.mid} />
          <stop offset="1" stopColor={colors.dark} />
        </linearGradient>
        <linearGradient id={`${uid}-edge`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors.dark} />
          <stop offset="1" stopColor={colors.mid} />
        </linearGradient>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0" stopColor={colors.mid} stopOpacity="0.32" />
          <stop offset="0.7" stopColor={colors.mid} stopOpacity="0.1" />
          <stop offset="1" stopColor={colors.mid} stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="80" cy="80" r="76" fill={`url(#${uid}-glow)`} />

      {(variant === "gold" ||
        variant === "bronze" ||
        variant === "blue" ||
        variant === "rose") && (
        <>
          <Wing uid={uid} />
          <Wing uid={uid} mirrored />
        </>
      )}

      {variant === "flame" && (
        <RotatedPetals
          count={12}
          fill={`url(#${uid}-metal)`}
          stroke={colors.dark}
          path="M80 8 C89 20 94 29 94 38 C94 47 88 54 80 54 C72 54 66 47 66 38 C66 29 71 20 80 8Z"
        />
      )}

      {variant === "ice" && (
        <RotatedPetals
          count={10}
          fill={`url(#${uid}-metal)`}
          stroke={colors.dark}
          path="M80 6 L88 25 L80 35 L72 25 Z"
        />
      )}

      {variant === "bronze" && (
        <g fill={`url(#${uid}-metal)`} stroke={colors.dark} strokeWidth="1.2">
          {Array.from({ length: 12 }).map((_, index) => (
            <rect
              key={index}
              x="75"
              y="8"
              width="10"
              height="18"
              rx="3"
              transform={`rotate(${index * 30} 80 80)`}
            />
          ))}
        </g>
      )}

      {variant === "laurel" && (
        <g fill={`url(#${uid}-metal)`} stroke={colors.dark} strokeWidth="1">
          {Array.from({ length: 16 }).map((_, index) => (
            <ellipse
              key={index}
              cx="80"
              cy="15"
              rx="5.5"
              ry="13"
              transform={`rotate(${index * 22.5} 80 80)`}
            />
          ))}
        </g>
      )}

      {variant === "aurora" && (
        <RotatedPetals
          count={10}
          fill={`url(#${uid}-metal)`}
          stroke={colors.dark}
          path="M80 6 C91 17 97 28 95 38 C93 48 85 54 80 54 C75 54 67 48 65 38 C63 28 69 17 80 6Z"
        />
      )}

      {variant === "starlight" && (
        <RotatedPetals
          count={8}
          fill={`url(#${uid}-metal)`}
          stroke={colors.dark}
          path="M80 4 L86 24 L106 18 L92 34 L108 44 L88 44 L84 64 L76 44 L56 44 L72 34 L58 18 L78 24 Z"
        />
      )}

      {/* Medal ring */}
      <circle
        cx="80"
        cy="80"
        r="52"
        fill="none"
        stroke={colors.dark}
        strokeWidth="10"
      />
      <circle
        cx="80"
        cy="80"
        r="52"
        fill="none"
        stroke={`url(#${uid}-metal)`}
        strokeWidth="7.5"
      />
      <circle
        cx="80"
        cy="80"
        r="57"
        fill="none"
        stroke={colors.light}
        strokeWidth="1.5"
        opacity="0.7"
      />
      <circle
        cx="80"
        cy="80"
        r="47"
        fill="none"
        stroke={colors.dark}
        strokeWidth="2"
        opacity="0.9"
      />
      <circle
        cx="80"
        cy="80"
        r="45.5"
        fill="none"
        stroke={colors.light}
        strokeWidth="1.2"
        opacity="0.45"
      />

      {/* Top crest */}
      <path
        d="M80 18 L91 31 L80 43 L69 31 Z"
        fill={`url(#${uid}-metal)`}
        stroke={colors.dark}
        strokeWidth="1.5"
      />
      <path d="M80 23 L85 31 L80 37 L75 31 Z" fill="#fff" opacity="0.5" />

      {/* Bottom crest */}
      <path
        d="M64 128 L80 151 L96 128 L80 137 Z"
        fill={`url(#${uid}-metal)`}
        stroke={colors.dark}
        strokeWidth="1.5"
      />

      {variant === "rose" && (
        <path
          d="M80 142 C74 135 62 127 62 118 C62 111 68 107 74 107 C77 107 80 109 80 109 C80 109 83 107 86 107 C92 107 98 111 98 118 C98 127 86 135 80 142Z"
          fill={colors.mid}
          stroke={colors.dark}
          strokeWidth="1.5"
        />
      )}

      {variant === "blue" && (
        <path
          d="M80 140 L88 147 L80 154 L72 147 Z"
          fill={`url(#${uid}-metal)`}
          stroke={colors.dark}
          strokeWidth="1.2"
        />
      )}
    </svg>
  );
}
