export function googleCalendarUrl({
  title,
  start,
  end,
  details = "",
  location = "",
}: {
  title: string;
  start: string;
  end?: string | null;
  details?: string;
  location?: string;
}): string {
  const startDate = new Date(start);
  const endDate = end ? new Date(end) : new Date(startDate.getTime() + 30 * 60_000);
  const stamp = (date: Date) =>
    date
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${stamp(startDate)}/${stamp(endDate)}`,
    details,
    location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const ICS_EXPORT_HREF = "/api/calendar/export.ics";
