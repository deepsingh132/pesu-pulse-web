import { useEffect, useState } from "react";

import { cx } from "../ui";

const MONOGRAM_TONES = [
  "bg-lime/15 text-lime",
  "bg-sky/15 text-sky",
  "bg-amber/15 text-amber",
  "bg-danger/15 text-danger",
  "bg-lime/10 text-lime",
  "bg-sky/10 text-sky",
] as const;

function monogramFor(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s&+.'-]/gu, " ")
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
}

function toneFor(name: string): (typeof MONOGRAM_TONES)[number] {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  }
  return MONOGRAM_TONES[hash % MONOGRAM_TONES.length];
}

/**
 * Small company mark for Placement Tales surfaces. Uses the self-hosted logo
 * endpoint when available and falls back to a deterministic monogram chip if
 * the image is missing or fails to load.
 */
export function CompanyLogo({
  name,
  logoUrl,
  size = "sm",
  className,
}: {
  name: string;
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [logoUrl]);

  const dimensions =
    size === "lg"
      ? "size-10 rounded-lg text-[12px]"
      : size === "md"
        ? "size-9 rounded-lg text-[11px]"
        : "size-7 rounded-lg text-[10px]";

  if (logoUrl && !failed) {
    return (
      <span
        aria-hidden="true"
        className={cx(
          "inline-flex shrink-0 items-center justify-center overflow-hidden border border-line bg-white p-[3px]",
          dimensions,
          className,
        )}
      >
        <img
          src={logoUrl}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex shrink-0 items-center justify-center border border-line font-semibold uppercase leading-none tracking-tight",
        dimensions,
        toneFor(name),
        className,
      )}
    >
      {monogramFor(name)}
    </span>
  );
}
