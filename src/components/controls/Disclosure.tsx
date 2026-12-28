import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";

import { cx } from "../ui";
import {
  portalRoot,
  useDismiss,
  useFloatingPosition,
} from "./shared";

/* -------------------------------------------------------------------------- */
/*  Disclosure                                                                */
/* -------------------------------------------------------------------------- */

export function Disclosure({
  title,
  children,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
}: {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}) {
  const buttonId = useId();
  const contentId = useId();
  const [internal, setInternal] = useState(defaultOpen);
  const isOpen = open ?? internal;

  function toggle() {
    const next = !isOpen;
    if (open === undefined) setInternal(next);
    onOpenChange?.(next);
  }

  return (
    <div
      className={cx("ctl-disclosure", className)}
      data-open={isOpen ? "true" : undefined}
    >
      <button
        id={buttonId}
        type="button"
        className="ctl-disclosure__summary"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={toggle}
      >
        <span className="ctl-disclosure__title">{title}</span>
        <ChevronDown
          className="ctl-disclosure__chevron"
          aria-hidden="true"
          strokeWidth={1.9}
        />
      </button>
      {isOpen ? (
        <div
          id={contentId}
          role="region"
          aria-labelledby={buttonId}
          className="ctl-disclosure__body"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Action menu popover                                                       */
/* -------------------------------------------------------------------------- */

export interface ActionMenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  variant?: "default" | "danger";
  disabled?: boolean;
}

export function ActionMenu({
  items,
  ariaLabel = "More actions",
  triggerIcon: TriggerIcon = MoreHorizontal,
  align = "end",
  className,
  triggerClassName,
  panelWidth = 220,
}: {
  items: ActionMenuItem[];
  ariaLabel?: string;
  triggerIcon?: LucideIcon;
  align?: "start" | "end";
  className?: string;
  triggerClassName?: string;
  panelWidth?: number;
}) {
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [open, setOpen] = useState(false);

  // Danger actions always render last with an 8px separation.
  const normalItems = items.filter((item) => item.variant !== "danger");
  const dangerItems = items.filter((item) => item.variant === "danger");
  const ordered = [...normalItems, ...dangerItems];
  const firstEnabled = Math.max(
    0,
    ordered.findIndex((item) => !item.disabled),
  );
  const [activeIndex, setActiveIndex] = useState(firstEnabled);

  const style = useFloatingPosition(open, triggerRef, panelRef, {
    offset: 6,
    align,
    width: panelWidth,
    minWidth: panelWidth,
    matchWidth: false,
  });

  useDismiss(open, () => close(), panelRef, triggerRef);

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  function openMenu() {
    setActiveIndex(firstEnabled);
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    itemRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  function move(direction: 1 | -1) {
    if (ordered.length === 0) return;
    let index = activeIndex;
    for (let step = 0; step < ordered.length; step += 1) {
      index = (index + direction + ordered.length) % ordered.length;
      if (!ordered[index]?.disabled) {
        setActiveIndex(index);
        return;
      }
    }
  }

  function handleMenuKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      if (ordered[firstEnabled] && !ordered[firstEnabled].disabled) {
        setActiveIndex(firstEnabled);
      }
    } else if (event.key === "End") {
      event.preventDefault();
      for (let i = ordered.length - 1; i >= 0; i -= 1) {
        if (!ordered[i]?.disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") {
      close(false);
    }
  }

  function activate(item: ActionMenuItem) {
    if (item.disabled) return;
    close(true);
    item.onSelect();
  }

  let runningIndex = -1;

  return (
    <div className={cx("ctl-action", className)}>
      <button
        ref={triggerRef}
        type="button"
        className={cx("ctl-action__trigger", triggerClassName)}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-open={open ? "true" : undefined}
        onClick={() => (open ? close() : openMenu())}
      >
        <TriggerIcon className="size-4" aria-hidden="true" strokeWidth={1.9} />
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              id={menuId}
              role="menu"
              aria-label={ariaLabel}
              className="ctl-popover ctl-menu"
              style={style}
              onKeyDown={handleMenuKeys}
            >
              <div className="ctl-menu__list">
                {normalItems.map((item) => {
                  runningIndex += 1;
                  const index = runningIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={`${item.label}-${index}`}
                      ref={(element) => {
                        itemRefs.current[index] = element;
                      }}
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      disabled={item.disabled}
                      data-active={activeIndex === index ? "true" : undefined}
                      className="ctl-menu__item"
                      onPointerEnter={() => {
                        if (!item.disabled) setActiveIndex(index);
                      }}
                      onClick={() => activate(item)}
                    >
                      {Icon ? (
                        <Icon
                          className="ctl-menu__icon"
                          aria-hidden="true"
                          strokeWidth={1.8}
                        />
                      ) : null}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                {dangerItems.length > 0 && normalItems.length > 0 ? (
                  <div className="ctl-menu__divider" role="separator" />
                ) : null}
                {dangerItems.map((item) => {
                  runningIndex += 1;
                  const index = runningIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={`${item.label}-${index}`}
                      ref={(element) => {
                        itemRefs.current[index] = element;
                      }}
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      disabled={item.disabled}
                      data-active={activeIndex === index ? "true" : undefined}
                      className="ctl-menu__item ctl-menu__item--danger"
                      onPointerEnter={() => {
                        if (!item.disabled) setActiveIndex(index);
                      }}
                      onClick={() => activate(item)}
                    >
                      {Icon ? (
                        <Icon
                          className="ctl-menu__icon"
                          aria-hidden="true"
                          strokeWidth={1.8}
                        />
                      ) : null}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>,
            portalRoot(triggerRef.current),
          )
        : null}
    </div>
  );
}
