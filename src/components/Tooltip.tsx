import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type TooltipSide = "top" | "bottom";

export function Tooltip({
  label,
  children,
  side = "top",
  className = "",
  focusable = false,
}: {
  label: string;
  children: ReactNode;
  side?: TooltipSide;
  className?: string;
  focusable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);
  const position =
    side === "bottom"
      ? "left-1/2 top-full mt-2 -translate-x-1/2"
      : "bottom-full left-1/2 mb-2 -translate-x-1/2";
  const arrow =
    side === "bottom"
      ? "-top-[5px] left-1/2 -translate-x-1/2 border-l border-t"
      : "-bottom-[5px] left-1/2 -translate-x-1/2 border-b border-r";

  return (
    <span
      className={`relative inline-flex ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={() => setOpen((value) => !value)}
      tabIndex={focusable ? 0 : undefined}
    >
      {children}
      {open && label
        ? (() => {
            const panel = (
              <span
                role="tooltip"
                style={
                  mobile
                    ? {
                        position: "fixed",
                        left: 16,
                        right: 16,
                        bottom:
                          "calc(5.75rem + env(safe-area-inset-bottom))",
                        width: "auto",
                        transform: "none",
                      }
                    : undefined
                }
                className={`jago-thought pulse-tooltip pointer-events-none z-[90] w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-line bg-elevated px-3.5 py-2.5 text-sm leading-relaxed text-ink shadow-[0_12px_30px_-12px_rgba(0,0,0,0.65)] ${
                  mobile ? "" : `absolute ${position}`
                }`}
              >
                {!mobile ? (
                  <span
                    aria-hidden="true"
                    className={`pulse-tooltip-arrow absolute size-2 rotate-45 bg-elevated ${arrow}`}
                  />
                ) : null}
                {label}
              </span>
            );
            return mobile ? createPortal(panel, document.body) : panel;
          })()
        : null}
    </span>
  );
}
