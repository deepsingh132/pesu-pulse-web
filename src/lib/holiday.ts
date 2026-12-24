/**
 * Holiday decorations run on the staging web preview only until they are
 * explicitly approved for production. Set VITE_HOLIDAY_THEME=1 to preview
 * locally (or 0 to force them off on staging).
 */
export function holidayThemeEnabledFor(
  hostname: string,
  flag: string | undefined = undefined,
): boolean {
  if (flag === "0") return false;
  if (flag === "1") return true;
  return (
    hostname === "pesu-pulse-staging.vercel.app" ||
    hostname.startsWith("pesu-pulse-staging-")
  );
}

export function holidayThemeEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return holidayThemeEnabledFor(
    window.location.hostname,
    import.meta.env.VITE_HOLIDAY_THEME,
  );
}
