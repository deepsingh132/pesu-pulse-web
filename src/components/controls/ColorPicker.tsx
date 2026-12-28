import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { cx } from "../ui";
import {
  portalRoot,
  useDismiss,
  useFloatingPosition,
} from "./shared";

const SWATCHES = [
  "#1B2430",
  "#26384C",
  "#33495C",
  "#1D463A",
  "#314A2E",
  "#3A2A47",
  "#4A2836",
  "#5C3A1F",
];

function normalizeHex(input: string): string | null {
  const cleaned = input.trim().replace(/^#/, "").toUpperCase();
  if (/^[0-9A-F]{6}$/.test(cleaned)) return `#${cleaned}`;
  if (/^[0-9A-F]{3}$/.test(cleaned)) {
    return `#${cleaned
      .split("")
      .map((char) => char + char)
      .join("")}`;
  }
  return null;
}

function rawHex(value: string): string {
  return value.replace(/^#/, "").toUpperCase().slice(0, 6);
}

export interface ColorPickerProps {
  color: string;
  color2?: string;
  showEnd?: boolean;
  onApply: (color: string, color2?: string) => void;
  ariaLabel: string;
  previewLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function ColorPicker({
  color,
  color2,
  showEnd = false,
  onApply,
  ariaLabel,
  previewLabel = "Wallpaper preview",
  disabled,
  className,
}: ColorPickerProps) {
  const baseId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const startInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<"start" | "end">("start");
  const [startText, setStartText] = useState(() => rawHex(color));
  const [endText, setEndText] = useState(() =>
    rawHex(color2 ?? color),
  );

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

  useEffect(() => {
    if (!open) return;
    setActive("start");
    setStartText(rawHex(color));
    setEndText(rawHex(color2 ?? color));
  }, [open, color, color2]);

  const startValue = normalizeHex(startText);
  const endValue = showEnd ? normalizeHex(endText) : startValue;
  const valid = Boolean(startValue && endValue);
  const previewStart = startValue ?? color;
  const previewEnd = showEnd ? endValue ?? color2 ?? color : previewStart;
  const previewId = `${baseId}-preview`;

  function openPicker() {
    if (disabled) return;
    setStartText(rawHex(color));
    setEndText(rawHex(color2 ?? color));
    setActive("start");
    setOpen(true);
  }

  function pickSwatch(hex: string) {
    if (active === "end" && showEnd) {
      setEndText(rawHex(hex));
    } else {
      setStartText(rawHex(hex));
    }
  }

  function apply() {
    if (!startValue || !endValue) return;
    onApply(startValue, showEnd ? endValue : undefined);
    close(true);
  }

  const activeValue = active === "end" && showEnd ? endValue : startValue;

  return (
    <div className={cx("ctl-color", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="ctl-color__trigger"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-open={open ? "true" : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openPicker())}
        style={{
          background: showEnd
            ? `linear-gradient(135deg, ${color}, ${color2 ?? color})`
            : color,
        }}
      />
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              className="ctl-popover ctl-color__popover"
              style={style}
              role="dialog"
              aria-label="Colour picker"
              aria-describedby={previewId}
            >
              <div className="ctl-color__body">
                <div
                  id={previewId}
                  className="ctl-color__preview"
                  style={{
                    background: `linear-gradient(90deg, ${previewStart}, ${previewEnd})`,
                  }}
                >
                  <span className="ctl-color__preview-aa">Aa</span>
                  <span className="ctl-color__preview-label">{previewLabel}</span>
                </div>

                <div className="ctl-color__row">
                  <span className="ctl-field__label">START COLOUR</span>
                  <label
                    className={cx(
                      "ctl-hex",
                      startText.length > 0 && !startValue && "ctl-hex--invalid",
                    )}
                  >
                    <span aria-hidden="true">#</span>
                    <input
                      ref={startInputRef}
                      value={startText}
                      onFocus={() => setActive("start")}
                      onChange={(event) =>
                        setStartText(
                          event.target.value
                            .replace(/[^0-9a-fA-F]/g, "")
                            .toUpperCase()
                            .slice(0, 6),
                        )
                      }
                      maxLength={6}
                      spellCheck={false}
                      autoComplete="off"
                      aria-label="Start colour hex"
                    />
                  </label>
                </div>

                <div className="ctl-color__swatches" role="group" aria-label="Colour palette">
                  {SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className="ctl-color__swatch"
                      style={{ backgroundColor: hex }}
                      aria-label={`Use colour ${hex}`}
                      aria-pressed={activeValue === hex}
                      data-selected={activeValue === hex ? "true" : undefined}
                      onClick={() => pickSwatch(hex)}
                    />
                  ))}
                </div>

                {showEnd ? (
                  <div className="ctl-color__row">
                    <span className="ctl-field__label">END COLOUR</span>
                    <label
                      className={cx(
                        "ctl-hex",
                        endText.length > 0 && !endValue && "ctl-hex--invalid",
                      )}
                    >
                      <span aria-hidden="true">#</span>
                      <input
                        value={endText}
                        onFocus={() => setActive("end")}
                        onChange={(event) =>
                          setEndText(
                            event.target.value
                              .replace(/[^0-9a-fA-F]/g, "")
                              .toUpperCase()
                              .slice(0, 6),
                          )
                        }
                        maxLength={6}
                        spellCheck={false}
                        autoComplete="off"
                        aria-label="End colour hex"
                      />
                    </label>
                  </div>
                ) : null}
              </div>

              <div className="ctl-color__divider" />
              <div className="ctl-color__foot">
                <button
                  type="button"
                  className="ctl-btn ctl-btn--ghost"
                  onClick={() => close(true)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="ctl-btn ctl-btn--primary ctl-color__apply"
                  disabled={!valid}
                  onClick={apply}
                >
                  Apply colour
                </button>
              </div>
            </div>,
            portalRoot(triggerRef.current),
          )
        : null}
    </div>
  );
}
