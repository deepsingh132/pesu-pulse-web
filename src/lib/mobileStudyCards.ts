/**
 * Mobile-only dashboard cards are a device preference, not an account setting.
 * Desktop and tablet keep their normal layout, so these start off on every new
 * phone and are only shown in "More from your day" when the student opts in.
 */

export interface MobileStudyCards {
  streak: boolean;
  progress: boolean;
}

const STORAGE_KEY = "pulse:mobile-study-cards";

const DEFAULT: MobileStudyCards = {
  streak: false,
  progress: false,
};

export function getMobileStudyCards(): MobileStudyCards {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw) as Partial<MobileStudyCards> | null;
    return {
      streak: parsed?.streak === true,
      progress: parsed?.progress === true,
    };
  } catch {
    return DEFAULT;
  }
}

export function setMobileStudyCards(value: MobileStudyCards): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* storage unavailable in private modes */
  }
}
