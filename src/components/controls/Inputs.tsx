import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { Check, Minus, Plus } from "lucide-react";

import { cx } from "../ui";

/* -------------------------------------------------------------------------- */
/*  Number stepper                                                            */
/* -------------------------------------------------------------------------- */

export interface NumberStepperProps {
  value: number | string;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  hideLabel?: boolean;
  ariaLabel?: string;
  suffix?: string;
  helper?: string;
  error?: string;
  disabled?: boolean;
  dense?: boolean;
  id?: string;
  className?: string;
}

export function NumberStepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  hideLabel,
  ariaLabel,
  suffix,
  helper,
  error,
  disabled,
  dense,
  id,
  className,
}: NumberStepperProps) {
  const baseId = useId();
  const inputId = id ?? `${baseId}-input`;
  const labelId = `${baseId}-label`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(() =>
    value === "" || value === undefined ? "" : String(value),
  );
  const numeric =
    typeof value === "number" ? value : Number.parseInt(String(value), 10);
  const hasNumeric = Number.isFinite(numeric);

  useEffect(() => {
    setDraft(value === "" || value === undefined ? "" : String(value));
  }, [value]);

  function clamp(next: number): number {
    let result = next;
    if (typeof min === "number") result = Math.max(min, result);
    if (typeof max === "number") result = Math.min(max, result);
    return result;
  }

  function nudge(direction: 1 | -1, multiplier = 1) {
    if (disabled) return;
    const base = hasNumeric ? numeric : min ?? 0;
    const next = clamp(base + direction * step * multiplier);
    setDraft(String(next));
    onChange(next);
  }
  const nudgeRef = useRef(nudge);
  nudgeRef.current = nudge;

  const repeat = useRef<{ delay: number | null; interval: number | null }>({
    delay: null,
    interval: null,
  });

  function stopRepeat() {
    if (repeat.current.delay !== null) {
      window.clearTimeout(repeat.current.delay);
      repeat.current.delay = null;
    }
    if (repeat.current.interval !== null) {
      window.clearInterval(repeat.current.interval);
      repeat.current.interval = null;
    }
  }

  useEffect(() => stopRepeat, []);

  function startRepeat(direction: 1 | -1) {
    if (disabled) return;
    stopRepeat();
    nudgeRef.current(direction);
    repeat.current.delay = window.setTimeout(() => {
      repeat.current.interval = window.setInterval(() => {
        nudgeRef.current(direction);
      }, 75);
    }, 420);
  }

  function handleInput(raw: string) {
    const cleaned = raw.replace(/[^\d-]/g, "");
    if (!/^-?\d*$/.test(cleaned)) return;
    setDraft(cleaned);
    if (cleaned === "" || cleaned === "-") return;
    const parsed = Number.parseInt(cleaned, 10);
    if (Number.isFinite(parsed)) onChange(parsed);
  }

  function handleBlur() {
    if (draft === "" || draft === "-") {
      const fallback = hasNumeric ? clamp(numeric) : clamp(min ?? 0);
      setDraft(String(fallback));
      onChange(fallback);
      return;
    }
    const parsed = Number.parseInt(draft, 10);
    const next = clamp(Number.isFinite(parsed) ? parsed : min ?? 0);
    if (next !== parsed) {
      setDraft(String(next));
      onChange(next);
    }
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      nudge(1, event.shiftKey ? 10 : 1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      nudge(-1, event.shiftKey ? 10 : 1);
    } else if (event.key === "Home" && typeof min === "number") {
      event.preventDefault();
      setDraft(String(min));
      onChange(min);
    } else if (event.key === "End" && typeof max === "number") {
      event.preventDefault();
      setDraft(String(max));
      onChange(max);
    } else if (event.key === "Enter") {
      event.currentTarget.blur();
    }
  }

  const canDecrease =
    !disabled && (!hasNumeric || typeof min !== "number" || numeric > min);
  const canIncrease =
    !disabled && (!hasNumeric || typeof max !== "number" || numeric < max);
  const isInvalid = Boolean(error);

  return (
    <div className={cx("ctl-field", className)}>
      {label && !hideLabel ? (
        <span id={labelId} className="ctl-field__label">
          {label}
        </span>
      ) : null}
      <div
        className="ctl-stepper"
        data-dense={dense ? "true" : undefined}
        data-invalid={isInvalid ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
      >
        <button
          type="button"
          className="ctl-stepper__btn"
          aria-label={`Decrease ${ariaLabel ?? label ?? "value"}`}
          disabled={!canDecrease}
          onPointerDown={(event) => {
            if (event.pointerType === "mouse" && event.button !== 0) return;
            startRepeat(-1);
          }}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          onBlur={stopRepeat}
          onClick={(event) => {
            // Keyboard/assistive activation generates click without pointerdown.
            if (event.detail === 0) nudge(-1);
          }}
        >
          <Minus className="size-3.5" aria-hidden="true" strokeWidth={2} />
        </button>
        <span className="ctl-stepper__main">
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="numeric"
            className="ctl-stepper__input"
            size={Math.max(1, draft.length)}
            value={draft}
            disabled={disabled}
            aria-label={ariaLabel ?? (label && !hideLabel ? undefined : label ?? "Number")}
            aria-labelledby={!ariaLabel && label && !hideLabel ? labelId : undefined}
            aria-invalid={isInvalid || undefined}
            aria-describedby={error ? `${baseId}-error` : helper ? `${baseId}-hint` : undefined}
            onChange={(event) => handleInput(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            onBlur={handleBlur}
            onKeyDown={handleKeys}
            autoComplete="off"
          />
          {suffix ? <span className="ctl-stepper__suffix">{suffix}</span> : null}
        </span>
        <button
          type="button"
          className="ctl-stepper__btn"
          aria-label={`Increase ${ariaLabel ?? label ?? "value"}`}
          disabled={!canIncrease}
          onPointerDown={(event) => {
            if (event.pointerType === "mouse" && event.button !== 0) return;
            startRepeat(1);
          }}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          onBlur={stopRepeat}
          onClick={(event) => {
            if (event.detail === 0) nudge(1);
          }}
        >
          <Plus className="size-3.5" aria-hidden="true" strokeWidth={2} />
        </button>
      </div>
      {error ? (
        <p id={`${baseId}-error`} className="ctl-field__error" role="alert">
          {error}
        </p>
      ) : helper ? (
        <p id={`${baseId}-hint`} className="ctl-field__hint">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Range slider                                                              */
/* -------------------------------------------------------------------------- */

export interface RangeSliderProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: React.ReactNode;
  valueLabel?: React.ReactNode;
  tone?: "lime" | "amber" | "sky";
  helper?: React.ReactNode;
  ariaLabel: string;
  disabled?: boolean;
  hideHeader?: boolean;
  className?: string;
  id?: string;
}

export function RangeSlider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  valueLabel,
  tone = "lime",
  helper,
  ariaLabel,
  disabled,
  hideHeader,
  className,
  id,
}: RangeSliderProps) {
  const percent =
    max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <div className={cx("ctl-slider", `ctl-slider--${tone}`, className)}>
      {!hideHeader && (label || valueLabel) ? (
        <div className="ctl-slider__head">
          <span className="ctl-slider__label">{label}</span>
          <span className="ctl-slider__value">{valueLabel}</span>
        </div>
      ) : null}
      <input
        id={id}
        type="range"
        className="ctl-range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ "--range-fill": `${percent}%` } as CSSProperties}
      />
      {helper ? <p className="ctl-slider__helper">{helper}</p> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Checkbox                                                                  */
/* -------------------------------------------------------------------------- */

export interface CheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  id?: string;
  name?: string;
  value?: string;
}

export function Checkbox({
  checked,
  indeterminate,
  onChange,
  label,
  description,
  disabled,
  ariaLabel,
  className,
  id,
  name,
  value,
}: CheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = Boolean(indeterminate);
  }, [indeterminate]);
  const state = indeterminate ? "indeterminate" : checked ? "checked" : "unchecked";
  return (
    <label
      className={cx(
        "ctl-check",
        disabled && "ctl-check--disabled",
        !label && !description && "ctl-check--bare",
        className,
      )}
      htmlFor={id}
    >
      <input
        ref={inputRef}
        id={id}
        type="checkbox"
        name={name}
        value={value}
        className="ctl-check__input"
        checked={checked}
        disabled={disabled}
        aria-label={!label && !description ? ariaLabel : undefined}
        aria-checked={indeterminate ? "mixed" : undefined}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="ctl-check__box" data-state={state} aria-hidden="true">
        {indeterminate ? (
          <Minus className="ctl-check__icon" strokeWidth={2.6} />
        ) : checked ? (
          <Check className="ctl-check__icon" strokeWidth={2.6} />
        ) : null}
      </span>
      {label || description ? (
        <span className="ctl-check__text">
          {label ? <span className="ctl-check__label">{label}</span> : null}
          {description ? (
            <span className="ctl-check__desc">{description}</span>
          ) : null}
        </span>
      ) : null}
    </label>
  );
}

/* -------------------------------------------------------------------------- */
/*  Radio group & choice chips                                                */
/* -------------------------------------------------------------------------- */

export interface RadioOption {
  value: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}

export function RadioGroup({
  name,
  value,
  onChange,
  options,
  label,
  className,
  disabled,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioOption[];
  label?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <div className={cx("ctl-choice-group", className)} role="radiogroup" aria-label={label}>
      {label ? <p className="ctl-field__label">{label}</p> : null}
      <div className="ctl-radio-list">
        {options.map((option) => {
          const checked = value === option.value;
          const optionDisabled = disabled || option.disabled;
          return (
            <label
              key={option.value}
              className={cx(
                "ctl-radio",
                optionDisabled && "ctl-radio--disabled",
              )}
              data-checked={checked ? "true" : undefined}
            >
              <input
                type="radio"
                className="ctl-radio__input"
                name={name}
                value={option.value}
                checked={checked}
                disabled={optionDisabled}
                onChange={() => onChange(option.value)}
              />
              <span className="ctl-radio__circle" aria-hidden="true">
                <span className="ctl-radio__dot" />
              </span>
              <span className="ctl-radio__text">
                <span className="ctl-radio__label">{option.label}</span>
                {option.description ? (
                  <span className="ctl-radio__desc">{option.description}</span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export interface ChoiceOption {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

export function ChoiceChips({
  name,
  value,
  onChange,
  options,
  label,
  ariaLabel,
  tone = "lime",
  size = "default",
  className,
}: {
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: ChoiceOption[];
  label?: string;
  ariaLabel?: string;
  tone?: "lime" | "sky";
  size?: "default" | "sm";
  className?: string;
}) {
  const generatedName = useId();
  const groupName = name ?? generatedName;
  return (
    <div
      className={cx("ctl-choice-group", className)}
      role="radiogroup"
      aria-label={ariaLabel ?? label}
    >
      {label ? <p className="ctl-field__label">{label}</p> : null}
      <div className={cx("ctl-chips", size === "sm" && "ctl-chips--sm", `ctl-chips--${tone}`)}>
        {options.map((option) => {
          const checked = value === option.value;
          return (
            <label
              key={option.value}
              className={cx("ctl-chip", option.disabled && "ctl-chip--disabled")}
              data-checked={checked ? "true" : undefined}
            >
              <input
                type="radio"
                className="ctl-chip__input"
                name={groupName}
                value={option.value}
                checked={checked}
                disabled={option.disabled}
                onChange={() => onChange(option.value)}
              />
              <span className="ctl-chip__face">{option.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
