export const DISPLAY_NAME_MAX_LENGTH = 120;

/** Trim outer whitespace and collapse internal runs of whitespace. */
export function normalizeDisplayName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function validateDisplayName(value: string): string | null {
  const name = normalizeDisplayName(value);
  if (!name) return "Name is required.";
  if (name.length > DISPLAY_NAME_MAX_LENGTH) {
    return `Name must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}
