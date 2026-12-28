import { CalendarDays, Clock, MapPin } from "lucide-react";
import { useState } from "react";

import { Skeleton, cx } from "../components/ui";
import { DAY_NAMES } from "../lib/format";
import type { TimetableDay } from "../lib/types";
import { useApi } from "../lib/useApi";

const DAY_CODES: Record<number, string> = {
  1: "MON",
  2: "TUE",
  3: "WED",
  4: "THU",
  5: "FRI",
  6: "SAT",
};

const TIMETABLE_DAYS = [1, 2, 3, 4, 5, 6] as const;

type TimetableClass = TimetableDay["classes"][number];

function classCountLabel(count: number): string {
  return `${count} class${count === 1 ? "" : "es"}`;
}

function roomsLabel(classes: TimetableClass[]): string {
  return Array.from(
    new Set(
      classes
        .map((entry) => entry.room.trim())
        .filter((room) => room.length > 0),
    ),
  ).join(" · ");
}

function timeRange(classes: TimetableClass[]): string | null {
  const starts = classes
    .map((entry) => entry.start_time)
    .filter(Boolean)
    .sort();
  const ends = classes
    .map((entry) => entry.end_time)
    .filter(Boolean)
    .sort();
  if (!starts.length || !ends.length) return null;
  return `${starts[0]} – ${ends[ends.length - 1]}`;
}

function classMeta(entry: TimetableClass): string {
  return `${entry.subject_code} · ${entry.room || "TBA"}`;
}

function FreeDayStrip({
  className = "",
  desktop = false,
}: {
  className?: string;
  desktop?: boolean;
}) {
  return (
    <div
      className={cx(
        "flex h-10 w-full items-center justify-between gap-3 whitespace-nowrap rounded-[10px] border border-line bg-surface px-3 xl:rounded-[14px] xl:px-4",
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-2">
        <span
          className={cx(
            "font-semibold uppercase leading-3 tracking-[0.08em] text-dim",
            desktop ? "text-[10px]" : "text-xs",
          )}
        >
          SAT
        </span>
        <span className="text-xs font-medium leading-4 text-muted">
          Free day
        </span>
      </div>
      <span
        className={cx(
          "shrink-0 font-normal leading-4 text-dim",
          desktop ? "text-[11px]" : "text-xs",
        )}
      >
        No classes scheduled
      </span>
    </div>
  );
}

export function TimetablePage() {
  const { data, loading } = useApi<{ days: TimetableDay[] }>("/timetable");
  const today = new Date().getDay();
  const [selectedDay, setSelectedDay] = useState<number>(() =>
    today >= 1 && today <= 6 ? today : 1,
  );

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-3.5 xl:gap-4">
        <div className="space-y-2">
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <div className="grid grid-cols-6 gap-[5px] xl:hidden">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-14" />
          ))}
        </div>
        <Skeleton className="h-[380px] w-full xl:hidden" />
        <Skeleton className="hidden h-14 w-full xl:block" />
        <div className="hidden grid-cols-5 gap-[14px] xl:grid">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-[522px]" />
          ))}
        </div>
      </div>
    );
  }

  const days = data?.days ?? [];
  const dayMap = new Map(days.map((day) => [day.day, day]));
  const dayEntries: TimetableDay[] = TIMETABLE_DAYS.map(
    (day) => dayMap.get(day) ?? { day, classes: [] },
  );
  const total = dayEntries.reduce((sum, day) => sum + day.classes.length, 0);
  const activeDays = dayEntries.filter((day) => day.classes.length > 0).length;
  const totalLabel = classCountLabel(total);
  const daysLabel = `${activeDays} day${activeDays === 1 ? "" : "s"}`;

  const todayDay = today >= 1 && today <= 6 ? dayMap.get(today) : undefined;
  const todayClasses = todayDay?.classes ?? [];
  const todayCount = todayClasses.length;
  const todayRange = timeRange(todayClasses);
  const todayRooms = roomsLabel(todayClasses);
  const todayName = DAY_NAMES[today] ?? "";

  const weekdayDays = dayEntries.filter((day) => day.day <= 5);
  const saturday = dayEntries[5];
  const saturdayHasClasses = saturday.classes.length > 0;
  const desktopDays = saturdayHasClasses
    ? [...weekdayDays, saturday]
    : weekdayDays;

  const selectedDayData =
    dayEntries.find((day) => day.day === selectedDay) ?? dayEntries[0];
  const selectedIsToday = selectedDayData.day === today;
  const selectedName = DAY_NAMES[selectedDayData.day] ?? "Day";
  const selectedClasses = selectedDayData.classes;
  const selectedRooms = roomsLabel(selectedClasses);
  const selectedRange = timeRange(selectedClasses);
  const showSaturdayStrip = !saturdayHasClasses;

  return (
    <div className="flex flex-col gap-3.5 xl:gap-4">
      <header>
        <h1 className="text-[30px] font-semibold leading-9 tracking-[-0.02em] text-ink">
          Timetable
        </h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          <span className="xl:hidden">
            {totalLabel} per week across {daysLabel}.
          </span>
          <span className="hidden xl:inline">
            Your weekly schedule · {totalLabel} across {daysLabel}.
          </span>
        </p>
      </header>

      {/* Compact agenda */}
      <div className="flex flex-col gap-3.5 xl:hidden">
        <div
          className="grid grid-cols-6 gap-[5px]"
          role="group"
          aria-label="Select a day"
        >
          {dayEntries.map((day) => {
            const isSelected = day.day === selectedDay;
            const count = day.classes.length;
            const isFree = count === 0;
            return (
              <button
                key={day.day}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedDay(day.day)}
                className={cx(
                  "flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[10px] border px-1 transition",
                  isSelected
                    ? "border-lime/[0.24] bg-lime/[0.08] text-success"
                    : "border-line bg-surface text-ink hover:bg-elevated/50",
                )}
              >
                <span
                  className={cx(
                    "text-xs font-semibold uppercase leading-3 tracking-[0.08em]",
                    isSelected ? "text-success" : "text-muted",
                  )}
                >
                  {DAY_CODES[day.day]}
                </span>
                {isFree ? (
                  <span className="text-xs font-normal leading-[14px] text-dim">
                    Free
                  </span>
                ) : (
                  <span
                    className={cx(
                      "text-xs font-semibold leading-4 sm:text-[12px]",
                      isSelected ? "text-success" : "text-ink",
                    )}
                  >
                    {count}
                    <span className="sr-only">
                      {" "}
                      class{count === 1 ? "" : "es"}
                    </span>
                  </span>
                )}
                {day.day === today ? (
                  <span className="sr-only"> (today)</span>
                ) : null}
              </button>
            );
          })}
        </div>

        <section
          aria-labelledby="selected-day-heading"
          className="flex flex-col gap-2.5"
        >
          <p className="sr-only" aria-live="polite">
            Showing {selectedIsToday ? `today, ${selectedName}` : selectedName}:{" "}
            {selectedClasses.length === 0
              ? "no classes scheduled."
              : `${classCountLabel(selectedClasses.length)} scheduled${
                  selectedRooms ? ` in ${selectedRooms}` : ""
                }${selectedRange ? `, ${selectedRange}` : ""}.`}{" "}
            Use the day buttons above to preview another day.
          </p>
          <div className="flex min-h-6 items-center justify-between gap-3">
            <h2
              id="selected-day-heading"
              className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink"
            >
              {selectedIsToday ? `Today · ${selectedName}` : selectedName}
            </h2>
            {selectedRooms ? (
              <div
                className="flex min-w-0 shrink-0 items-center gap-1 text-dim"
                data-tooltip={selectedRooms} data-tooltip-variant="overflow"
              >
                <MapPin
                  className="size-[11px] shrink-0"
                  aria-hidden="true"
                />
                <span className="max-w-[170px] truncate text-xs font-normal leading-4">
                  {selectedRooms}
                </span>
              </div>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
            {selectedClasses.length === 0 ? (
              <p className="px-3 py-5 text-center text-xs leading-4 text-dim">
                No classes scheduled
              </p>
            ) : (
              <ul className="flex flex-col">
                {selectedClasses.map((entry, index) => (
                  <li key={`${entry.subject_code}-${entry.start_time}-${index}`}>
                    {index > 0 ? (
                      <div
                        className="h-px w-full bg-line"
                        aria-hidden="true"
                      />
                    ) : null}
                    <div className="flex min-h-[66px] items-center gap-2.5 px-3 py-3">
                      <div className="flex w-11 shrink-0 flex-col">
                        <p className="text-xs font-semibold leading-4 text-ink">
                          {entry.start_time}
                        </p>
                        <p className="text-xs font-normal leading-[14px] text-dim">
                          {entry.end_time}
                        </p>
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <p className="text-[13px] font-semibold leading-5 text-ink">
                          {entry.subject_name}
                        </p>
                        <p
                          className="truncate text-xs font-normal leading-[14px] text-dim"
                          data-tooltip={classMeta(entry)} data-tooltip-variant="overflow"
                        >
                          {classMeta(entry)}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {showSaturdayStrip && selectedDay !== 6 ? (
          <FreeDayStrip />
        ) : null}

        <div className="flex items-start gap-1.5">
          <Clock
            className="mt-0.5 size-3 shrink-0 text-dim"
            aria-hidden="true"
          />
          <p className="text-xs font-normal leading-4 text-dim sm:leading-[14px]">
            Timings are as published by PESU Academy. Rooms can change — check
            the portal before a lab.
          </p>
        </div>
      </div>

      {/* Desktop week board */}
      <div className="hidden flex-col gap-4 xl:flex">
        <div className="flex h-14 w-full items-center justify-between gap-4 rounded-[14px] border border-lime/[0.24] bg-lime/[0.08] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-[30px] shrink-0 items-center justify-center rounded-lg border border-lime/[0.24] bg-surface text-success">
              <CalendarDays className="size-3.5" aria-hidden="true" />
            </span>
            <p className="shrink-0 text-[13px] font-semibold leading-5 text-ink">
              Today · {todayName}
            </p>
            {todayCount > 0 ? (
              <>
                <span
                  aria-hidden="true"
                  className="size-[3px] shrink-0 rounded-full bg-dim"
                />
                <p className="min-w-0 truncate text-xs font-medium leading-4 text-muted">
                  {classCountLabel(todayCount)}
                  {todayRange ? ` · ${todayRange}` : ""}
                </p>
              </>
            ) : (
              <p className="min-w-0 truncate text-xs font-medium leading-4 text-muted">
                No classes scheduled
              </p>
            )}
          </div>
          {todayRooms ? (
            <div
              className="flex min-w-0 shrink-0 items-center gap-[5px] text-muted"
              data-tooltip={todayRooms} data-tooltip-variant="overflow"
            >
              <MapPin className="size-3 shrink-0" aria-hidden="true" />
              <span className="max-w-[220px] truncate text-xs font-medium leading-4">
                {todayRooms}
              </span>
            </div>
          ) : null}
        </div>

        <div
          className={cx(
            "grid items-stretch gap-[14px]",
            desktopDays.length === 6 ? "grid-cols-6" : "grid-cols-5",
          )}
        >
          {desktopDays.map((day) => {
            const isToday = day.day === today;
            const count = day.classes.length;
            return (
              <section
                key={day.day}
                aria-label={`${DAY_NAMES[day.day]} timetable`}
                className={cx(
                  "flex min-w-0 flex-col overflow-hidden rounded-[14px] border bg-surface",
                  isToday
                    ? "border-lime/[0.28]"
                    : "border-line",
                )}
              >
                <div className="flex items-center justify-between gap-2 px-3.5 pb-2.5 pt-3">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={cx(
                        "text-xs font-semibold uppercase leading-3 tracking-[0.08em] sm:text-[10px]",
                        isToday ? "text-success" : "text-muted",
                      )}
                    >
                      {DAY_CODES[day.day]}
                    </span>
                    {isToday ? (
                      <span className="inline-flex items-center rounded-full bg-lime/[0.12] px-1.5 py-0.5 text-xs font-semibold leading-4 text-success sm:text-[11px]">
                        Today
                      </span>
                    ) : null}
                  </div>
                  <p className="shrink-0 text-xs font-normal leading-4 text-dim sm:text-[11px]">
                    {classCountLabel(count)}
                  </p>
                </div>
                <div className="h-px w-full bg-line" aria-hidden="true" />
                {count === 0 ? (
                  <p className="px-3.5 py-3 text-xs leading-4 text-dim">
                    Free day
                  </p>
                ) : (
                  <ul className="flex flex-col">
                    {day.classes.map((entry, index) => (
                      <li
                        key={`${entry.subject_code}-${entry.start_time}-${index}`}
                      >
                        {index > 0 ? (
                          <div
                            className="h-px w-full bg-line"
                            aria-hidden="true"
                          />
                        ) : null}
                        <div className="flex w-full flex-col gap-0.5 px-3.5 py-2.5">
                          <p className="text-xs font-normal leading-[14px] text-muted sm:text-[10px]">
                            {entry.start_time}
                            {entry.end_time
                              ? ` – ${entry.end_time}`
                              : ""}
                          </p>
                          <p className="break-words text-xs font-semibold leading-4 text-ink">
                            {entry.subject_name}
                          </p>
                          <div className="flex min-w-0 items-center gap-[3px]">
                            <MapPin
                              className="size-[10px] shrink-0 text-dim"
                              aria-hidden="true"
                            />
                            <p
                              className="min-w-0 truncate text-xs font-normal leading-[14px] text-dim sm:text-[10px]"
                              data-tooltip={classMeta(entry)} data-tooltip-variant="overflow"
                            >
                              {classMeta(entry)}
                            </p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>

        {showSaturdayStrip ? <FreeDayStrip desktop /> : null}

        <div className="flex w-full items-center gap-1.5 text-xs font-normal leading-[14px] text-dim sm:text-[10px]">
          <Clock className="size-3 shrink-0" aria-hidden="true" />
          <span>
            Timings are as published by PESU Academy. Rooms can change — check
            the portal before a lab.
          </span>
        </div>
      </div>
    </div>
  );
}
