export interface ReviewLaunchOptions {
  limit: number;
  hard: boolean;
  cardId: number | null;
}

/**
 * Parse study-nudge deep-link query parameters for the review page.
 * Unknown or invalid values fall back to the normal full review queue so a
 * malformed old notification can never break the screen.
 */
export function parseReviewLaunch(search: URLSearchParams): ReviewLaunchOptions {
  const rawLimit = Number(search.get("limit"));
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(50, Math.floor(rawLimit))
      : 50;
  const hardValue = (search.get("hard") || "").toLowerCase();
  const hard = hardValue === "1" || hardValue === "true";
  const rawCard = Number(search.get("card_id"));
  const cardId =
    Number.isInteger(rawCard) && rawCard > 0 ? rawCard : null;
  return { limit, hard, cardId };
}
