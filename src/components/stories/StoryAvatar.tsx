import { useEffect, useState } from "react";

import { storyInitials } from "./helpers";

/**
 * Story author avatar. Uses the viewer-scoped `photo_url` supplied by the API
 * (which already obeys the author's profile photo privacy setting) and falls
 * back to initials when the photo is hidden by privacy or fails to load.
 */
export function StoryAvatar({
  name,
  photoUrl,
  className = "",
  fallbackClassName = "",
}: {
  name: string;
  photoUrl?: string | null;
  className?: string;
  fallbackClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = (photoUrl ?? "").trim();

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}
      >
        <img
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ${fallbackClassName}`}
    >
      {storyInitials(name)}
    </span>
  );
}
