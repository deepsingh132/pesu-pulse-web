import {
  Children,
  Fragment,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";

import { useIsMobile } from "../../lib/useIsMobile";
import { cx } from "../ui";
import { SheetDialog } from "./SheetDialog";
import {
  portalRoot,
  useDismiss,
  useFloatingPosition,
} from "./shared";

export type SelectAvatarTone = "sky" | "amber" | "lime" | "violet" | "neutral";

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
  /** Secondary line shown in searchable/rich menus. */
  description?: string;
  /** Initials for the rich avatar row (derived from label when omitted). */
  initials?: string;
  tone?: SelectAvatarTone;
}

type NormalizedOption = Omit<SelectOption, "value" | "tone"> & {
  value: string;
  tone: SelectAvatarTone;
};

export interface SelectChangeEvent {
  target: { value: string; name: string };
}

export interface SelectProps {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: SelectChangeEvent) => void;
  onValueChange?: (value: string) => void;
  options?: SelectOption[];
  children?: ReactNode;
  label?: string;
  hideLabel?: boolean;
  ariaLabel?: string;
  id?: string;
  name?: string;
  dense?: boolean;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  /** Search input inside the menu. Auto-enabled for 9+ options. */
  searchable?: boolean;
  /** Force the phone bottom-sheet presentation even on wide screens. */
  presentation?: "auto" | "sheet";
  placeholder?: string;
  leadingIcon?: LucideIcon;
  className?: string;
  sheetTitle?: string;
  sheetSubtitle?: string;
  /** Small helper/hint text rendered under the trigger. */
  helper?: ReactNode;
}

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) {
    return textOf((node.props as { children?: ReactNode }).children);
  }
  return "";
}

function optionsFromChildren(children: ReactNode): SelectOption[] {
  const result: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Fragment) {
      result.push(
        ...optionsFromChildren((child.props as { children?: ReactNode }).children),
      );
      return;
    }
    const props = child.props as {
      value?: string | number;
      disabled?: boolean;
      children?: ReactNode;
    };
    if (props.value !== undefined || props.children !== undefined) {
      const label = textOf(props.children);
      const value =
        props.value !== undefined ? String(props.value) : label;
      result.push({
        value,
        label: label || value,
        disabled: props.disabled,
      });
    }
  });
  return result;
}

const TONES: SelectAvatarTone[] = ["sky", "amber", "lime", "violet"];

function initialsFor(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (
    words[0][0] + (words.length > 1 ? words[1][0] : words[0][1] ?? "")
  ).toUpperCase();
}

function sentenceLabel(value: string): string {
  if (!value) return value;
  const trimmed = value.trim();
  if (trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed)) {
    return trimmed.charAt(0) + trimmed.slice(1).toLowerCase();
  }
  return trimmed;
}

export function Select({
  value,
  defaultValue,
  onChange,
  onValueChange,
  options,
  children,
  label,
  hideLabel,
  ariaLabel,
  id,
  name = "",
  dense,
  disabled,
  required,
  invalid,
  searchable,
  presentation = "auto",
  placeholder = "Select…",
  leadingIcon: LeadingIcon,
  className,
  sheetTitle,
  sheetSubtitle,
  helper,
}: SelectProps) {
  const baseId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const typeaheadRef = useRef<{ buffer: string; timer: number | null }>({
    buffer: "",
    timer: null,
  });
  const isMobile = useIsMobile(640);
  const useSheet = isMobile || presentation === "sheet";

  const normalized = useMemo<NormalizedOption[]>(() => {
    const source = options ?? optionsFromChildren(children);
    return source.map((option, index) => ({
      ...option,
      value: String(option.value),
      tone: option.tone ?? TONES[index % TONES.length],
    }));
  }, [options, children]);

  const [internalValue, setInternalValue] = useState(() =>
    defaultValue !== undefined ? String(defaultValue) : "",
  );
  const currentValue = value !== undefined ? String(value) : internalValue;
  const selected = normalized.find((option) => option.value === currentValue);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const searchEnabled = searchable ?? normalized.length > 8;
  const trimmedQuery = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!searchEnabled || !trimmedQuery) return normalized;
    return normalized.filter((option) => {
      const haystack = `${option.label} ${option.description ?? ""}`.toLowerCase();
      return haystack.includes(trimmedQuery);
    });
  }, [normalized, searchEnabled, trimmedQuery]);

  const desktopStyle = useFloatingPosition(open && !useSheet, triggerRef, panelRef, {
    minWidth: searchEnabled ? 334 : 200,
    width: searchEnabled ? undefined : undefined,
    offset: 6,
  });

  function close(returnFocus = true) {
    setOpen(false);
    setQuery("");
    if (returnFocus) triggerRef.current?.focus();
  }

  function openMenu() {
    if (disabled) return;
    setQuery("");
    const nextFiltered = normalized;
    const selectedIndex = nextFiltered.findIndex(
      (option) => option.value === currentValue && !option.disabled,
    );
    const firstEnabled = nextFiltered.findIndex((option) => !option.disabled);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : Math.max(0, firstEnabled));
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    if (searchEnabled && trimmedQuery) {
      const firstEnabled = filtered.findIndex((option) => !option.disabled);
      setActiveIndex(firstEnabled >= 0 ? firstEnabled : 0);
    }
  }, [open, searchEnabled, trimmedQuery, filtered]);

  useEffect(() => {
    if (!open || useSheet) return;
    if (searchEnabled) {
      searchRef.current?.focus();
    } else {
      listboxRef.current?.focus();
    }
  }, [open, useSheet, searchEnabled]);

  useDismiss(open, () => close(), panelRef, triggerRef, !useSheet);

  useEffect(() => {
    return () => {
      if (typeaheadRef.current.timer !== null) {
        window.clearTimeout(typeaheadRef.current.timer);
      }
    };
  }, []);

  function commit(option: NormalizedOption) {
    if (option.disabled) return;
    if (value === undefined) setInternalValue(option.value);
    onChange?.({ target: { value: option.value, name } });
    onValueChange?.(option.value);
    close(true);
  }

  function moveActive(direction: 1 | -1) {
    if (filtered.length === 0) return;
    let index = activeIndex;
    for (let step = 0; step < filtered.length; step += 1) {
      index = (index + direction + filtered.length) % filtered.length;
      if (!filtered[index]?.disabled) {
        setActiveIndex(index);
        return;
      }
    }
  }

  function handleListKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      const first = filtered.findIndex((option) => !option.disabled);
      if (first >= 0) setActiveIndex(first);
    } else if (event.key === "End") {
      event.preventDefault();
      for (let i = filtered.length - 1; i >= 0; i -= 1) {
        if (!filtered[i]?.disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (
      event.key === "Enter" ||
      (event.key === " " &&
        !searchEnabled &&
        typeaheadRef.current.buffer === "")
    ) {
      event.preventDefault();
      const option = filtered[activeIndex] ?? filtered.find((o) => !o.disabled);
      if (option) commit(option);
    } else if (event.key === " " && searchEnabled) {
      // Spaces belong to the search query, not selection.
      return;
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") {
      close(false);
    } else if (
      !searchEnabled &&
      event.key.length === 1 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      const state = typeaheadRef.current;
      if (state.timer !== null) window.clearTimeout(state.timer);
      state.buffer = (state.buffer + event.key.toLowerCase()).slice(-12);
      state.timer = window.setTimeout(() => {
        state.buffer = "";
        state.timer = null;
      }, 700);
      const match = filtered.findIndex(
        (option) =>
          !option.disabled &&
          option.label.toLowerCase().startsWith(state.buffer),
      );
      if (match >= 0) setActiveIndex(match);
    }
  }

  const displayLabel =
    open && searchEnabled
      ? query || selected?.label || ""
      : selected?.label || "";

  const listboxId = `${baseId}-listbox`;
  const labelId = `${baseId}-label`;
  const titleId = `${baseId}-sheet-title`;
  const activeOption = filtered[activeIndex];

  const trigger = (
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
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open && !useSheet ? listboxId : undefined}
        aria-label={ariaLabel ?? (label && !hideLabel ? undefined : placeholder)}
        aria-labelledby={!ariaLabel && label && !hideLabel ? labelId : undefined}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        disabled={disabled}
        data-open={open ? "true" : undefined}
        data-invalid={invalid ? "true" : undefined}
        data-dense={dense ? "true" : undefined}
        className="ctl-trigger ctl-select__trigger"
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(event) => {
          if (open) return;
          if (
            event.key === "ArrowDown" ||
            event.key === "ArrowUp" ||
            event.key === "Enter" ||
            event.key === " "
          ) {
            event.preventDefault();
            openMenu();
          }
        }}
      >
        {LeadingIcon ? (
          <LeadingIcon
            className="ctl-trigger__icon"
            aria-hidden="true"
            strokeWidth={1.8}
          />
        ) : null}
        <span
          className={cx(
            "ctl-trigger__value",
            !displayLabel && "ctl-trigger__value--placeholder",
          )}
        >
          {displayLabel || placeholder}
        </span>
        <ChevronDown
          className="ctl-trigger__chevron"
          aria-hidden="true"
          strokeWidth={1.8}
        />
      </button>
      {helper ? <p className="ctl-field__hint">{helper}</p> : null}
    </div>
  );

  function renderOption(
    option: NormalizedOption,
    originalIndex: number,
    variant: "desktop" | "sheet",
  ) {
    const optionSelected = option.value === currentValue;
    const rich = searchEnabled;
    const active = variant === "desktop" && option === activeOption;
    return (
      <button
        key={option.value}
        id={`${baseId}-opt-${originalIndex}`}
        type="button"
        role="option"
        aria-selected={optionSelected}
        aria-disabled={option.disabled || undefined}
        disabled={option.disabled}
        tabIndex={-1}
        data-selected={optionSelected ? "true" : undefined}
        data-active={active ? "true" : undefined}
        className={cx(
          variant === "desktop" ? "ctl-option" : "ctl-sheet-option",
          rich && "ctl-option--rich",
        )}
        onClick={() => commit(option)}
        onPointerEnter={() => {
          if (variant !== "desktop" || option.disabled) return;
          const index = filtered.indexOf(option);
          if (index >= 0) setActiveIndex(index);
        }}
      >
        {rich ? (
          <>
            <span
              className={cx("ctl-avatar", `ctl-avatar--${option.tone}`)}
              aria-hidden="true"
            >
              {option.initials ?? initialsFor(option.label)}
            </span>
            <span className="ctl-option__label">
              <span className="ctl-option__title">{option.label}</span>
              {option.description ? (
                <span className="ctl-option__sub">{option.description}</span>
              ) : null}
            </span>
          </>
        ) : (
          <span className="ctl-option__label">{option.label}</span>
        )}
        {optionSelected ? (
          <Check
            className="ctl-option__check"
            aria-hidden="true"
            strokeWidth={2.1}
          />
        ) : null}
      </button>
    );
  }

  const searchField = (
    <div className={cx("ctl-search", useSheet && "ctl-search--sheet")}>
      <Search
        className="ctl-search__icon"
        aria-hidden="true"
        strokeWidth={1.9}
      />
      <input
        ref={searchRef}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={handleListKeys}
        placeholder="Search…"
        aria-label="Search options"
        autoComplete="off"
        spellCheck={false}
      />
      <span className="ctl-search__count" aria-live="polite">
        {filtered.length} of {normalized.length}
      </span>
    </div>
  );

  return (
    <>
      {trigger}
      {useSheet ? (
        <SheetDialog
          open={open}
          onClose={() => close()}
          labelledBy={titleId}
        >
          <div className="ctl-sheet__head">
            <p id={titleId} className="ctl-sheet__title">
              {sheetTitle ?? sentenceLabel(label ?? selected?.label ?? placeholder)}
            </p>
            {sheetSubtitle ? (
              <p className="ctl-sheet__sub">{sheetSubtitle}</p>
            ) : null}
          </div>
          {searchEnabled ? searchField : null}
          <div
            id={listboxId}
            role="listbox"
            aria-labelledby={titleId}
            className="ctl-sheet__options"
          >
            {filtered.length === 0 ? (
              <p className="ctl-empty">No matches</p>
            ) : (
              filtered.map((option) =>
                renderOption(option, normalized.indexOf(option), "sheet"),
              )
            )}
          </div>
        </SheetDialog>
      ) : open && typeof document !== "undefined" ? (
        createPortal(
          <div
            ref={panelRef}
            className="ctl-popover ctl-select__popover"
            style={desktopStyle}
            data-searchable={searchEnabled ? "true" : undefined}
          >
            {searchEnabled ? searchField : null}
            <div
              ref={listboxRef}
              id={listboxId}
              role="listbox"
              aria-labelledby={!ariaLabel && label && !hideLabel ? labelId : undefined}
              aria-label={ariaLabel}
              tabIndex={searchEnabled ? -1 : 0}
              aria-activedescendant={
                activeOption
                  ? `${baseId}-opt-${normalized.indexOf(activeOption)}`
                  : undefined
              }
              className="ctl-listbox"
              onKeyDown={searchEnabled ? undefined : handleListKeys}
            >
              {filtered.length === 0 ? (
                <p className="ctl-empty">No matches</p>
              ) : (
                filtered.map((option) =>
                  renderOption(option, normalized.indexOf(option), "desktop"),
                )
              )}
            </div>
          </div>,
          portalRoot(triggerRef.current),
        )
      ) : null}
    </>
  );
}
