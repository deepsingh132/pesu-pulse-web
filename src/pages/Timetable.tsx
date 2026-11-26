import { CalendarDays, Clock, MapPin } from "lucide-react";

import { Badge, Card, CardHeader, EmptyState, Skeleton, cx } from "../components/ui";
import { DAY_NAMES } from "../lib/format";
import type { TimetableDay } from "../lib/types";
import { useApi } from "../lib/useApi";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function TimetablePage() {
  const { data, loading } = useApi<{ days: TimetableDay[] }>("/timetable");
  const today = new Date().getDay();

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  const days = data?.days ?? [];
  const total = days.reduce((sum, day) => sum + day.classes.length, 0);
  const todayDay = days.find((day) => day.day === today);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Timetable</h1>
        <p className="mt-1 text-sm text-muted">
          Your weekly schedule. {total} classes per week across {days.filter((d) => d.classes.length).length} days.
        </p>
      </header>

      <Card>
        <CardHeader
          title="Today"
          subtitle={today === 0 ? "Sunday — no classes" : DAY_NAMES[today]}
          icon={<CalendarDays className="size-4" />}
          action={
            <Badge tone="muted">
              {todayDay?.classes.length ?? 0} classes
            </Badge>
          }
        />
        {today === 0 || !todayDay?.classes.length ? (
          <EmptyState title="Nothing scheduled today" body="Enjoy the break." />
        ) : (
          <div className="divide-y divide-line/60">
            {todayDay.classes.map((entry) => (
              <div
                key={`${entry.subject_code}-${entry.start_time}`}
                className="flex items-center gap-3 px-5 py-3"
              >
                <span className="w-11 shrink-0 font-mono text-xs text-muted">
                  {entry.start_time}
                </span>
                <span className="h-8 w-0.5 shrink-0 rounded-full bg-lime/60" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{entry.subject_name}</p>
                  <p className="text-[11px] text-dim">
                    {entry.subject_code} · {entry.room || "Room TBA"}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-dim">
                  {entry.start_time}–{entry.end_time}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

