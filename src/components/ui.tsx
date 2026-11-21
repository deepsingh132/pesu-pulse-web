import { Loader2, TriangleAlert, X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function Card({
  children,
  className,
  id,
  tour,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  tour?: string;
}) {
  return (
    <section
      id={id}
      data-tour={tour}
      className={cx("panel scroll-mt-24", className)}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  subtitle,
  icon,
  action,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-line/70 px-5 py-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        {icon ? (
          <span className="mt-0.5 flex size-8 items-center justify-center rounded-lg border border-line bg-elevated text-muted">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-tight text-ink">{title}</h2>
          {subtitle ? (
            <p className="mt-1 break-words text-xs leading-relaxed text-muted">{subtitle}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="min-w-0 sm:ml-auto sm:shrink-0">{action}</div> : null}
    </div>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  loading?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const styles = {
    primary:
      "bg-lime text-on-primary hover:bg-primary-hover border border-transparent font-semibold",
    secondary:
      "bg-elevated text-ink hover:bg-elevated border border-line font-medium",
    ghost:
      "bg-transparent text-muted hover:text-ink hover:bg-elevated border border-transparent",
    danger:
      "bg-danger-bg text-danger hover:bg-danger/15 border border-danger/30 font-medium",
  }[variant];

  return (
    <button
      type="button"
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg transition disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm"
          ? "min-h-10 px-3 py-1.5 text-xs"
          : "min-h-11 px-4 py-2 text-sm",
        styles,
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          <span className="sr-only">Working…</span>
        </>
      ) : null}
      {children}
    </button>
  );
}

const TONES = {
  lime: "bg-success-bg text-success border-success-border",
  amber: "bg-warning-bg text-warning border-warning-border",
  danger: "bg-danger-bg text-danger border-danger-border",
  sky: "bg-info-bg text-info border-info-border",
  muted: "bg-elevated text-muted border-line",
} as const;

