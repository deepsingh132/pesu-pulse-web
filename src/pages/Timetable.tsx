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

      <div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {days.map((day, index) => {
            const isToday = day.day === today;
            return (
              <div
                key={day.day}
                className={cx(
                  "rounded-2xl border p-3",
                  isToday
                    ? "border-lime/30 bg-lime/[0.035]"
                    : "border-line bg-surface",
                )}
              >
                <div className="mb-3 flex items-center justify-between">
                  <span
                    className={cx(
                      "text-[11px] font-semibold uppercase tracking-wider",
                      isToday ? "text-lime" : "text-muted",
                    )}
                  >
                    {DAY_LABELS[index]}
                  </span>
                  {isToday ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-lime live-dot"
                      />
                      <span className="sr-only">Today</span>
                    </>
                  ) : null}
                </div>
                <div className="space-y-2">
                  {day.classes.map((entry) => (
                    <div
                      key={`${entry.subject_code}-${entry.start_time}`}
                      className="rounded-xl border border-line/70 bg-elevated/50 p-2.5"
                    >
                      <p className="font-mono text-[10px] text-dim">
                        {entry.start_time}–{entry.end_time}
                      </p>
                      <p className="mt-1 text-xs font-medium leading-snug text-ink">
                        {entry.subject_name}
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-[10px] text-dim">
                        <MapPin className="size-2.5" />
                        {entry.room || "TBA"}
                      </p>
                    </div>
                  ))}
                  {!day.classes.length ? (
                    <p className="rounded-lg border border-dashed border-line/70 px-2 py-4 text-center text-[10px] text-dim">
                      Free
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-dim">
        <Clock className="size-3" /> Timings are as published by PESU Academy. Rooms
        can change — check the portal before a lab.
      </p>
    </div>
  );
}
