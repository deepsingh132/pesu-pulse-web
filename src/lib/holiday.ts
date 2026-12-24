/**
 * Holiday decorations are enabled on the production app and staging preview
 * hosts. Set VITE_HOLIDAY_THEME=1 to preview locally (or 0 to force them off).
 */
export function holidayThemeEnabledFor(
  hostname: string,
  flag: string | undefined = undefined,
): boolean {
  if (flag === "0") return false;
  if (flag === "1") return true;
  return (
    hostname === "pesupulse.mandeep.app" ||
    hostname === "pesupulse.vercel.app" ||
    hostname === "pesu-pulse-eight.vercel.app" ||
    hostname === "pesu-pulse-staging.vercel.app" ||
    hostname === "pesupulse-staging.mandeep.app" ||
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
