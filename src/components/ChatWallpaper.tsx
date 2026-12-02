import { useId } from "react";

import { cx } from "./ui";
import type { ChatWallpaper as ChatWallpaperSettings } from "../lib/types";

export const DEFAULT_CHAT_WALLPAPER: ChatWallpaperSettings = {
  style: "theme",
  color: "#dfe8d1",
  color2: "#b7d39e",
  doodle: "class",
  doodle_color: "",
};

function DoodleArt({ kind }: { kind: ChatWallpaperSettings["doodle"] }) {
  if (kind === "none") return null;
  if (kind === "jago") {
    return (
      <g>
        <path d="M24 82c0-21 15-36 37-36s37 15 37 36v13c0 9-6 14-13 14h-8c-5 0-9-5-9-10v-8c0-5-4-9-9-9s-9 4-9 9v8c0 5-4 10-9 10h-8c-7 0-13-5-13-14z" />
        <circle cx="43" cy="75" r="2.2" fill="currentColor" stroke="none" />
        <path d="M82 109c13 0 17 9 17 20 0 9-5 15-13 15" />
        <path d="M128 126l26-26M134 132l7 7M145 121l7 7" />
        <path d="M137 58l4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1z" />
        <path d="M105 34c6-5 13-5 18-1-3 6-9 9-16 8" />
      </g>
    );
  }
  if (kind === "study") {
    return (
      <g>
        <path d="M20 38h24v26H20zM32 38v26M20 47h24M20 55h24" />
        <path d="M117 30l13 13-25 25-13-13zM96 58l-8 18 18-8" />
        <path d="M64 118h10l6 23H58zM72 118v-9h10v9M62 132h22" />
        <path d="M135 105c8-7 13-2 13 6 0 7-6 11-13 16-7-5-13-9-13-16 0-8 5-13 13-6z" />
        <path d="M28 112h34v8H28zM34 120v14M56 120v14" />
        <path d="M136 57h16v34h-16zM140 64h8M140 71h8M140 78h8M144 85h1" />
      </g>
    );
  }
  return (
    <g>
      <path d="M18 40h20v24H18zM28 40v24M18 48h20M18 56h20" />
      <path d="M118 28l14 14-26 26-14-14zM96 58l-8 18 18-8" />
      <circle cx="58" cy="96" r="2.5" fill="currentColor" stroke="none" />
      <ellipse cx="58" cy="96" rx="18" ry="7" />
      <ellipse cx="58" cy="96" rx="18" ry="7" transform="rotate(60 58 96)" />
      <ellipse cx="58" cy="96" rx="18" ry="7" transform="rotate(120 58 96)" />
      <path d="M112 116h28v17h-18l-7 7v-7h-3z" />
      <path d="M150 45l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" />
      <path d="M35 132l18-10 18 10-18 9zM53 141v8" />
    </g>
  );
}

export function ChatWallpaper({
  wallpaper,
  className,
}: {
  wallpaper: ChatWallpaperSettings;
  className?: string;
}) {
  const patternId = useId().replace(/:/g, "");
  const background =
    wallpaper.style === "solid"
      ? wallpaper.color
      : wallpaper.style === "gradient"
        ? `linear-gradient(135deg, ${wallpaper.color}, ${wallpaper.color2})`
        : "transparent";
  const doodleColor = wallpaper.doodle_color || "var(--color-ink)";
  const doodleOpacity = wallpaper.doodle_color ? 0.2 : 0.075;

  return (
    <div
      aria-hidden="true"
      className={cx(
        "pointer-events-none absolute inset-0 overflow-hidden",
        className,
      )}
      style={{ background }}
    >
      {wallpaper.doodle !== "none" ? (
        <svg
          className="absolute inset-0 h-full w-full"
          style={{ color: doodleColor, opacity: doodleOpacity }}
        >
          <defs>
            <pattern
              id={patternId}
              width="180"
              height="180"
              patternUnits="userSpaceOnUse"
            >
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <DoodleArt kind={wallpaper.doodle} />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        </svg>
      ) : null}
    </div>
  );
}
