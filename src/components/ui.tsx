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

export function Badge({
  children,
  tone = "muted",
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-transparent px-3 py-2.5 transition hover:border-line/80 hover:bg-elevated/60",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-muted">
            {description}
          </span>
        ) : null}
      </span>
      <input
        type="checkbox"
        className="knob mt-1"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export function ProgressBar({
  value,
  target,
  color = "var(--color-lime)",
  className,
  label = "Progress",
}: {
  value: number;
  target?: number | null;
  color?: string;
  className?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-valuetext={`${clamped.toFixed(1)}%${
        target != null ? `, target ${target}%` : ""
      }`}
      className={cx(
        "relative h-1.5 w-full overflow-hidden rounded-full bg-track",
        className,
      )}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${clamped}%`, background: color }}
      />
      {target != null ? (
        <span
          aria-hidden="true"
          className="absolute top-0 h-full w-px bg-track-marker"
          style={{ left: `${Math.max(0, Math.min(100, target))}%` }}
        />
      ) : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx("animate-pulse rounded-lg bg-skeleton", className)}
    />
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon ? (
        <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-line bg-elevated text-muted">
          {icon}
        </div>
      ) : null}
      <p className="text-sm font-medium text-ink">{title}</p>
      {body ? (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{body}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** An error with a concrete next step, never just a dead end. */
export function ErrorState({
  title,
  body,
  onRetry,
  retryLabel = "Try again",
}: {
  title: string;
  body?: string | null;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div role="alert">
      <EmptyState
        icon={<TriangleAlert className="size-4" />}
        title={title}
        body={
          body
            ? `${body} Check your connection, then try again. If it keeps happening, open Settings → Session & privacy.`
            : "Check your connection, then try again. If it keeps happening, open Settings → Session & privacy."
        }
        action={
          onRetry ? (
            <Button variant="secondary" onClick={onRetry}>
              {retryLabel}
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const subtitleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        const trigger = document.activeElement;
        restoreFocusRef.current =
          trigger instanceof HTMLElement ? trigger : null;
        dialog.showModal();
      }
      document.body.style.overflow = "hidden";
    } else {
      if (dialog.open) dialog.close();
      document.body.style.overflow = "";
      const trigger = restoreFocusRef.current;
      restoreFocusRef.current = null;
      if (trigger?.isConnected) trigger.focus();
    }
    return () => {
      if (!open) document.body.style.overflow = "";
    };
  }, [open]);

  // Some callers unmount the dialog as soon as it closes (for example the
  // attendance drawer clears its subject). Restore focus on unmount too.
  useEffect(() => {
    return () => {
      const trigger = restoreFocusRef.current;
      restoreFocusRef.current = null;
      if (trigger?.isConnected) trigger.focus();
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (event: Event) => {
      event.preventDefault();
      closeRef.current();
    };
    const onClick = (event: MouseEvent) => {
      // Clicking the native backdrop targets the dialog itself; clicks inside
      // the panel target its children.
      if (event.target === dialog) closeRef.current();
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("click", onClick);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("click", onClick);
    };
  }, []);

  const embedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("embed");

  const dialog = (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      className={cx(
        "pulse-dialog m-auto max-h-[85%] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl",
        embedded && "mb-20",
        wide ? "max-w-3xl" : "max-w-lg",
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <h3 id={titleId} className="text-base font-semibold text-ink">
            {title}
          </h3>
          {subtitle ? (
            <p id={subtitleId} className="mt-0.5 text-xs text-muted">
              {subtitle}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => closeRef.current()}
          aria-label="Close dialog"
          className="tap-target -m-2 flex items-center justify-center rounded-lg p-2 text-muted transition hover:bg-elevated hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:pb-4">
        {children}
      </div>
    </dialog>
  );

  return typeof document === "undefined"
    ? dialog
    : createPortal(dialog, document.body);
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">
        {label}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-dim">{hint}</span> : null}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cx(
        "w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none transition placeholder:text-dim focus:border-lime/60 focus:ring-2 focus:ring-lime/10",
        props.className,
      )}
    />
  );
}
