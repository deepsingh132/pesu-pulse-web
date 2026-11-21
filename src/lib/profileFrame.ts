import { useEffect, useState } from "react";

export type ProfileFrameKey =
  | "none"
  | "bronze"
  | "blue"
  | "rose"
  | "flame"
  | "ice"
  | "gold"
  | "laurel"
  | "aurora"
  | "starlight";

export interface ProfileFrameMeta {
  key: ProfileFrameKey;
  label: string;
  description: string;
  unlock: string;
}

export const PROFILE_FRAMES: ProfileFrameMeta[] = [
  {
    key: "none",
    label: "No frame",
    description: "Just your profile photo.",
    unlock: "Always available",
  },
  {
    key: "bronze",
    label: "Bronze Wings",
    description: "Warm bronze feathers for your first steps.",
    unlock: "Earn your first review or imported-deck badge",
  },
  {
    key: "blue",
    label: "Sky Ring",
    description: "A bright ring for a seven-day streak.",
    unlock: "Earn the 7-day streak or ISA simulator badge",
  },
  {
    key: "rose",
    label: "Rose Heart",
    description: "A softer frame for a perfect week.",
    unlock: "Earn the Perfect Week or 100-reviews badge",
  },
  {
    key: "flame",
    label: "Ember",
    description: "A ring of fire for a thirty-day streak.",
    unlock: "Earn the 30-day streak badge",
  },
  {
    key: "ice",
    label: "Frost",
    description: "A crystal frame for a thousand reviews.",
    unlock: "Earn the 1,000-reviews badge",
  },
  {
    key: "gold",
    label: "Gilded Wings",
    description: "The highest winged frame for a hundred-day streak.",
    unlock: "Earn the 100-day streak badge",
  },
  {
    key: "laurel",
    label: "Laurel",
    description: "A green laurel for a well-rounded shelf.",
    unlock: "Earn any five badges",
  },
  {
    key: "aurora",
    label: "Aurora",
    description: "A shifting curtain of light from the weekly chest.",
    unlock: "Open four weekly chests",
  },
  {
    key: "starlight",
    label: "Starlight",
    description: "A calm ring of stars for steady weekly study.",
    unlock: "Open ten weekly chests",
  },
];

const STORAGE_KEY = "pulse:profile-frame";
const EVENT = "pulse:profile-frame";

function valid(value: string | null): value is ProfileFrameKey {
  return PROFILE_FRAMES.some((frame) => frame.key === value);
}

export function getProfileFrame(): ProfileFrameKey {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return valid(stored) ? stored : "none";
  } catch {
    return "none";
  }
}

export function setProfileFrame(value: ProfileFrameKey): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* storage unavailable in private modes */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useProfileFrame(): ProfileFrameKey {
  const [frame, setFrame] = useState<ProfileFrameKey>(() =>
    typeof window === "undefined" ? "none" : getProfileFrame(),
  );

  useEffect(() => {
    const update = () => setFrame(getProfileFrame());
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return frame;
}
