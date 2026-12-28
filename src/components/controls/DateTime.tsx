import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";

import { cx } from "../ui";
import {
  formatDisplayDate,
  formatTime24,
  parseISODate,
  parseTime24,
  portalRoot,
  toISODate,
  useDismiss,
  useFloatingPosition,
} from "./shared";

export interface TimeValueChangeEvent {
  target: { value: string; name: string };
}

/* -------------------------------------------------------------------------- */
/*  Date field + calendar popover                                             */
/* -------------------------------------------------------------------------- */

export interface DateFieldProps {
  value?: string;
  onChange?: (event: TimeValueChangeEvent) => void;
  onValueChange?: (value: string) => void;
  label?: string;
  hideLabel?: boolean;
  ariaLabel?: string;
  id?: string;
  name?: string;
  dense?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  helper?: string;
  error?: string;
  placeholder?: string;
  min?: string;
  max?: string;
  className?: string;
  required?: boolean;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addDays(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

function sameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function calendarDays(viewMonth: Date): Date[] {
  const first = startOfMonth(viewMonth);
  const offset = (first.getDay() + 6) % 7; // Monday-first grid
  const daysInMonth = new Date(
    first.getFullYear(),
    first.getMonth() + 1,
    0,
  ).getDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  const gridStart = addDays(first, -offset);
  return Array.from({ length: cells }, (_, index) => addDays(gridStart, index));
}

function monthLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function longDateLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function DateField({
  value = "",
  onChange,
  onValueChange,
  label,
  hideLabel,
  ariaLabel,
  id,
  name = "",
  dense,
  disabled,
  invalid,
  helper,
  error,
  placeholder = "Pick a date",
  min,
  max,
  className,
  required,
}: DateFieldProps) {
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const panelTitleId = `${baseId}-panel-title`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focusedDayRef = useRef<HTMLButtonElement | null>(null);
  const shouldFocusDayRef = useRef(false);
  const [open, setOpen] = useState(false);

  const selected = useMemo(() => parseISODate(value), [value]);
  const today = useMemo(() => new Date(), []);
  const todayIso = toISODate(today);

  const [viewMonth, setViewMonth] = useState<Date>(() =>
    startOfMonth(selected ?? today),
  );
  const [focusedDate, setFocusedDate] = useState<Date>(() => {
    const base = selected ?? today;
    return new Date(base.getFullYear(), base.getMonth(), base.getDate());
  });

  const style = useFloatingPosition(open, triggerRef, panelRef, {
    width: 300,
    minWidth: 300,
    matchWidth: false,
    offset: 6,
  });

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  useDismiss(open, () => close(), panelRef, triggerRef);

  function openPicker() {
    if (disabled) return;
    const base = selected ?? today;
    const normalized = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    setViewMonth(startOfMonth(normalized));
    setFocusedDate(normalized);
    shouldFocusDayRef.current = true;
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    if (shouldFocusDayRef.current) {
      shouldFocusDayRef.current = false;
      focusedDayRef.current?.focus();
    }
  }, [open, focusedDate, viewMonth]);

  function isOutOfRange(date: Date): boolean {
    const iso = toISODate(date);
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  }

  function emit(next: string) {
    onChange?.({ target: { value: next, name } });
    onValueChange?.(next);
  }

  function selectDate(date: Date) {
    if (isOutOfRange(date)) return;
    emit(toISODate(date));
    close(true);
  }

  function clearValue() {
    emit("");
    close(true);
  }

  function selectToday() {
    if (isOutOfRange(today)) return;
    selectDate(today);
  }

  function stepMonth(delta: number) {
    const target = new Date(
      viewMonth.getFullYear(),
      viewMonth.getMonth() + delta,
      1,
    );
    setViewMonth(target);
    const day = Math.min(
      focusedDate.getDate(),
      new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate(),
    );
    setFocusedDate(new Date(target.getFullYear(), target.getMonth(), day));
  }

  function moveFocus(date: Date) {
    shouldFocusDayRef.current = true;
    setFocusedDate(date);
    if (
      date.getMonth() !== viewMonth.getMonth() ||
      date.getFullYear() !== viewMonth.getFullYear()
    ) {
      setViewMonth(startOfMonth(date));
    }
  }

  function handleGridKeys(event: KeyboardEvent<HTMLDivElement>) {
    const key = event.key;
    if (key === "ArrowLeft") {
      event.preventDefault();
      moveFocus(addDays(focusedDate, -1));
    } else if (key === "ArrowRight") {
      event.preventDefault();
      moveFocus(addDays(focusedDate, 1));
    } else if (key === "ArrowUp") {
      event.preventDefault();
      moveFocus(addDays(focusedDate, -7));
    } else if (key === "ArrowDown") {
      event.preventDefault();
      moveFocus(addDays(focusedDate, 7));
    } else if (key === "PageUp") {
      event.preventDefault();
      const next = new Date(
        focusedDate.getFullYear(),
        focusedDate.getMonth() - (event.shiftKey ? 12 : 1),
        1,
      );
      const day = Math.min(
        focusedDate.getDate(),
        new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate(),
      );
      moveFocus(new Date(next.getFullYear(), next.getMonth(), day));
    } else if (key === "PageDown") {
      event.preventDefault();
      const next = new Date(
        focusedDate.getFullYear(),
        focusedDate.getMonth() + (event.shiftKey ? 12 : 1),
        1,
      );
      const day = Math.min(
        focusedDate.getDate(),
        new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate(),
      );
      moveFocus(new Date(next.getFullYear(), next.getMonth(), day));
    } else if (key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  const days = calendarDays(viewMonth);
  const isInvalid = Boolean(invalid || error);

  return (
    <div className={cx("ctl-field", className)}>
      {label && !hideLabel ? (
        <span id={labelId} className="ctl-field__label">
          {label}
        </span>
      ) : null}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel ?? (label && !hideLabel ? undefined : placeholder)}
        aria-labelledby={!ariaLabel && label && !hideLabel ? labelId : undefined}
        aria-invalid={isInvalid || undefined}
        aria-required={required || undefined}
        disabled={disabled}
        data-open={open ? "true" : undefined}
        data-dense={dense ? "true" : undefined}
        data-invalid={isInvalid ? "true" : undefined}
        className="ctl-trigger ctl-date__trigger"
        onClick={() => (open ? close() : openPicker())}
      >
        <CalendarDays
          className="ctl-trigger__icon"
          aria-hidden="true"
          strokeWidth={1.8}
        />
        <span
          className={cx(
            "ctl-trigger__value",
            !selected && "ctl-trigger__value--placeholder",
          )}
        >
          {selected ? formatDisplayDate(selected) : placeholder}
        </span>
        {isInvalid ? (
          <AlertTriangle
            className="ctl-trigger__alert"
            aria-hidden="true"
            strokeWidth={1.9}
          />
        ) : (
          <ChevronDown
            className="ctl-trigger__chevron"
            aria-hidden="true"
            strokeWidth={1.8}
          />
        )}
      </button>
      {error ? (
        <p className="ctl-field__error" role="alert">
          {error}
        </p>
      ) : helper ? (
        <p className="ctl-field__hint">{helper}</p>
      ) : null}

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              className="ctl-popover ctl-date-popover"
              style={style}
              role="dialog"
              aria-labelledby={panelTitleId}
            >
              <div className="ctl-cal__head">
                <p id={panelTitleId} className="ctl-cal__month" aria-live="polite">
                  {monthLabel(viewMonth)}
                </p>
                <div className="ctl-cal__nav">
                  <button
                    type="button"
                    className="ctl-cal__navbtn"
                    aria-label="Previous month"
                    onClick={() => stepMonth(-1)}
                  >
                    <ChevronLeft className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="ctl-cal__navbtn"
                    aria-label="Next month"
                    onClick={() => stepMonth(1)}
                  >
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="ctl-cal__weekdays" aria-hidden="true">
                {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
                  <span key={`${day}-${index}`}>{day}</span>
                ))}
              </div>
              <div
                className="ctl-cal__grid"
                role="grid"
                aria-label={monthLabel(viewMonth)}
                onKeyDown={handleGridKeys}
              >
                {days.map((day) => {
                  const iso = toISODate(day);
                  const outside = day.getMonth() !== viewMonth.getMonth();
                  const daySelected = iso === value;
                  const isToday = iso === todayIso;
                  const isFocused = sameDay(day, focusedDate);
                  const dayDisabled = isOutOfRange(day);
                  return (
                    <button
                      key={iso}
                      type="button"
                      role="gridcell"
                      aria-label={longDateLabel(day)}
                      aria-selected={daySelected}
                      disabled={dayDisabled}
                      tabIndex={isFocused ? 0 : -1}
                      data-selected={daySelected ? "true" : undefined}
                      data-outside={outside ? "true" : undefined}
                      data-today={isToday ? "true" : undefined}
                      className="ctl-cal__day"
                      onClick={() => selectDate(day)}
                      ref={(element) => {
                        if (isFocused) focusedDayRef.current = element;
                      }}
                    >
                      <span className="ctl-cal__daynum">{day.getDate()}</span>
                    </button>
                  );
                })}
              </div>
              <div className="ctl-cal__foot">
                <button
                  type="button"
                  className="ctl-cal__link"
                  onClick={clearValue}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="ctl-cal__link"
                  onClick={selectToday}
                  disabled={isOutOfRange(today)}
                >
                  Today
                </button>
              </div>
            </div>,
            portalRoot(triggerRef.current),
          )
        : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Time field + scroll-column popover                                        */
/* -------------------------------------------------------------------------- */

export interface TimeFieldProps {
  value?: string;
  onChange?: (event: TimeValueChangeEvent) => void;
  onValueChange?: (value: string) => void;
  label?: string;
  hideLabel?: boolean;
  ariaLabel?: string;
  id?: string;
  name?: string;
  dense?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  helper?: string;
  error?: string;
  suffix?: string;
  minuteStep?: number;
  placeholder?: string;
  className?: string;
}

export function TimeField({
  value = "",
  onChange,
  onValueChange,
  label,
  hideLabel,
  ariaLabel,
  id,
  name = "",
  dense,
  disabled,
  invalid,
  helper,
  error,
  suffix,
  minuteStep = 15,
  placeholder = "Select time",
  className,
}: TimeFieldProps) {
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const panelTitleId = `${baseId}-panel-title`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minuteListRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const parsed = parseTime24(value);
  const [draft, setDraft] = useState<{ hours: number; minutes: number }>(() =>
    parsed ?? { hours: 8, minutes: 0 },
  );

  const minuteOptions = useMemo(() => {
    const step = Math.max(1, Math.round(minuteStep));
    const set = new Set<number>();
    for (let minute = 0; minute < 60; minute += step) set.add(minute);
    if (parsed) set.add(parsed.minutes);
    if (open) set.add(draft.minutes);
    return [...set].sort((a, b) => a - b);
  }, [minuteStep, parsed, open, draft.minutes]);

  const style = useFloatingPosition(open, triggerRef, panelRef, {
    width: 290,
    minWidth: 290,
    matchWidth: false,
    offset: 6,
  });

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  useDismiss(open, () => close(), panelRef, triggerRef);

  function openPicker() {
    if (disabled) return;
    const now = new Date();
    setDraft(
      parsed ?? { hours: now.getHours(), minutes: now.getMinutes() },
    );
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const hourSelected =
      hourListRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
    if (hourListRef.current && hourSelected) {
      hourListRef.current.scrollTop = Math.max(
        0,
        hourSelected.offsetTop -
          hourListRef.current.clientHeight / 2 +
          hourSelected.offsetHeight / 2,
      );
    }
    const minuteSelected =
      minuteListRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
    if (minuteListRef.current && minuteSelected) {
      minuteListRef.current.scrollTop = Math.max(
        0,
        minuteSelected.offsetTop -
          minuteListRef.current.clientHeight / 2 +
          minuteSelected.offsetHeight / 2,
      );
    }
  }, [open]);

  function emit(next: string) {
    onChange?.({ target: { value: next, name } });
    onValueChange?.(next);
  }

  function commit() {
    emit(formatTime24(draft.hours, draft.minutes));
    close(true);
  }

  function pickNow() {
    const now = new Date();
    setDraft({ hours: now.getHours(), minutes: now.getMinutes() });
  }

  const isInvalid = Boolean(invalid || error);
  const display = parsed ? formatTime24(parsed.hours, parsed.minutes) : "";

  return (
    <div className={cx("ctl-field", className)}>
      {label && !hideLabel ? (
        <span id={labelId} className="ctl-field__label">
          {label}
        </span>
      ) : null}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel ?? (label && !hideLabel ? undefined : placeholder)}
        aria-labelledby={!ariaLabel && label && !hideLabel ? labelId : undefined}
        aria-invalid={isInvalid || undefined}
        disabled={disabled}
        data-open={open ? "true" : undefined}
        data-dense={dense ? "true" : undefined}
        data-invalid={isInvalid ? "true" : undefined}
        className="ctl-trigger ctl-time__trigger"
        onClick={() => (open ? close() : openPicker())}
      >
        <Clock
          className="ctl-trigger__icon"
          aria-hidden="true"
          strokeWidth={1.8}
        />
        <span
          className={cx(
            "ctl-trigger__value",
            !display && "ctl-trigger__value--placeholder",
          )}
        >
          {display || placeholder}
        </span>
        {display && suffix ? (
          <span className="ctl-trigger__suffix">· {suffix}</span>
        ) : null}
        <ChevronDown
          className="ctl-trigger__chevron"
          aria-hidden="true"
          strokeWidth={1.8}
        />
      </button>
      {error ? (
        <p className="ctl-field__error" role="alert">
          {error}
        </p>
      ) : helper ? (
        <p className="ctl-field__hint">{helper}</p>
      ) : null}

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              className="ctl-popover ctl-time-popover"
              style={style}
              role="dialog"
              aria-labelledby={panelTitleId}
            >
              <div className="ctl-time__head">
                <span className="ctl-time__big">
                  {formatTime24(draft.hours, draft.minutes)}
                </span>
                <span id={panelTitleId} className="ctl-time__caption">
                  {suffix ? `${suffix} · ` : ""}24-hour
                </span>
              </div>
              <div className="ctl-time__cols">
                <div className="ctl-time__col">
                  <p className="ctl-time__col-label">HOUR</p>
                  <div
                    ref={hourListRef}
                    className="ctl-time__list"
                    role="listbox"
                    aria-label="Hour"
                  >
                    {Array.from({ length: 24 }, (_, hour) => (
                      <button
                        key={hour}
                        type="button"
                        role="option"
                        aria-selected={draft.hours === hour}
                        data-selected={draft.hours === hour ? "true" : undefined}
                        className="ctl-time__opt"
                        onClick={() =>
                          setDraft((current) => ({ ...current, hours: hour }))
                        }
                      >
                        {String(hour).padStart(2, "0")}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ctl-time__col">
                  <p className="ctl-time__col-label">MIN</p>
                  <div
                    ref={minuteListRef}
                    className="ctl-time__list"
                    role="listbox"
                    aria-label="Minute"
                  >
                    {minuteOptions.map((minute) => (
                      <button
                        key={minute}
                        type="button"
                        role="option"
                        aria-selected={draft.minutes === minute}
                        data-selected={
                          draft.minutes === minute ? "true" : undefined
                        }
                        className="ctl-time__opt ctl-time__opt--minute"
                        onClick={() =>
                          setDraft((current) => ({ ...current, minutes: minute }))
                        }
                      >
                        {String(minute).padStart(2, "0")}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="ctl-time__foot">
                <button type="button" className="ctl-cal__link" onClick={pickNow}>
                  Now
                </button>
                <button
                  type="button"
                  className="ctl-btn ctl-btn--primary ctl-time__done"
                  onClick={commit}
                >
                  Done
                </button>
              </div>
            </div>,
            portalRoot(triggerRef.current),
          )
        : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Quiet hours — paired time fields                                          */
/* -------------------------------------------------------------------------- */

export interface QuietHoursFieldProps {
  start: string;
  end: string;
  onStartChange: (event: TimeValueChangeEvent) => void;
  onEndChange: (event: TimeValueChangeEvent) => void;
  label?: string;
  startLabel?: string;
  endLabel?: string;
  helper?: string;
  hint?: string;
  error?: string;
  dense?: boolean;
  disabled?: boolean;
  className?: string;
}

export function QuietHoursField({
  start,
  end,
  onStartChange,
  onEndChange,
  label = "QUIET HOURS",
  startLabel = "Quiet from",
  endLabel = "Quiet until",
  helper = "Push notifications stay quiet overnight. Crosses midnight.",
  hint,
  error,
  dense,
  disabled,
  className,
}: QuietHoursFieldProps) {
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const autoError =
    start && end && start === end
      ? "Quiet hours can't start and end at the same time."
      : undefined;
  const message = error ?? autoError;
  return (
    <div className={cx("ctl-field ctl-quiet", className)} role="group" aria-labelledby={labelId}>
      <span id={labelId} className="ctl-field__label">
        {label}
      </span>
      <div className="ctl-quiet__row">
        <TimeField
          value={start}
          onChange={onStartChange}
          ariaLabel={startLabel}
          hideLabel
          dense={dense}
          disabled={disabled}
          className="ctl-quiet__field"
        />
        <span className="ctl-quiet__to" aria-hidden="true">
          to
        </span>
        <TimeField
          value={end}
          onChange={onEndChange}
          ariaLabel={endLabel}
          hideLabel
          dense={dense}
          disabled={disabled}
          invalid={Boolean(message)}
          className="ctl-quiet__field"
        />
      </div>
      {message ? (
        <p className="ctl-field__error" role="alert">
          {message}
        </p>
      ) : helper ? (
        <p className="ctl-field__hint">{helper}</p>
      ) : null}
      {hint ? <p className="ctl-quiet__note">{hint}</p> : null}
    </div>
  );
}
