import type { HomeDiscoverySuggestion } from "./types";

export type HomeDiscoveryFeatureKey =
  | "study_buddy"
  | "pulse_duel"
  | "ai_tutor"
  | "syllabus"
  | "material_downloads"
  | "placement_tales"
  | "esa_papers";

const CARD_KEYS: Record<HomeDiscoveryFeatureKey, true> = {
  study_buddy: true,
  pulse_duel: true,
  ai_tutor: true,
  syllabus: true,
  material_downloads: true,
  placement_tales: true,
  esa_papers: true,
};

const FEATURE_ROUTES: ReadonlyArray<readonly [RegExp, HomeDiscoveryFeatureKey]> = [
  [/^\/study-buddy(?:\/|$)/, "study_buddy"],
  [/^\/duels(?:\/|$)/, "pulse_duel"],
  [/^\/ai-tutor(?:\/|$)/, "ai_tutor"],
  [/^\/exam(?:\/|$)/, "syllabus"],
  [/^\/materials(?:\/|$)/, "material_downloads"],
  [/^\/placements(?:\/|$)/, "placement_tales"],
  [/^\/study\/esa-papers(?:\/|$)/, "esa_papers"],
];

const reported = new Set<string>();

function localDay(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function featureKeyForPath(
  pathname: string,
): HomeDiscoveryFeatureKey | null {
  for (const [pattern, key] of FEATURE_ROUTES) {
    if (pattern.test(pathname)) return key;
  }
  return null;
}

/** Report each feature route at most once per local day per browser session. */
export function takeFeatureUsageReport(
  userId: number,
  featureKey: HomeDiscoveryFeatureKey,
  now = new Date(),
): boolean {
  const key = `${userId}:${featureKey}:${localDay(now)}`;
  if (reported.has(key)) return false;
  reported.add(key);
  return true;
}

export function discoveryCardKey(
  card: HomeDiscoverySuggestion | null | undefined,
): HomeDiscoveryFeatureKey | null {
  if (!card) return null;
  return Object.prototype.hasOwnProperty.call(CARD_KEYS, card.feature_key)
    ? (card.feature_key as HomeDiscoveryFeatureKey)
    : null;
}
