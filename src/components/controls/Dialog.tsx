import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Flag,
  Info,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";

import { useIsMobile } from "../../lib/useIsMobile";
import { cx } from "../ui";
import { useBodyScrollLock } from "./shared";

export type ControlTone = "lime" | "sky" | "amber" | "danger" | "neutral";

export interface DialogCallout {
  title: string;
  body?: string;
  tone?: "danger" | "amber" | "sky" | "lime" | "neutral";
}

export interface ConfirmOptions {
  title: string;
  subtitle?: string;
  body?: string;
  callout?: DialogCallout;
  icon?: LucideIcon;
  tone?: ControlTone;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmIcon?: LucideIcon;
  confirmVariant?: "primary" | "danger";
}

export interface PromptOptions {
  title: string;
  subtitle?: string;
  label?: string;
  defaultValue?: string;
  placeholder?: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: ControlTone;
  confirmLabel?: string;
  cancelLabel?: string;
  required?: boolean;
  maxLength?: number;
  validate?: (value: string) => string | null;
}

export interface AlertOptions {
  title: string;
  subtitle?: string;
  body?: string;
  icon?: LucideIcon;
  tone?: ControlTone;
  primaryLabel?: string;
  secondaryLabel?: string;
}

type PendingRequest =
  | {
      id: number;
      kind: "confirm";
      options: ConfirmOptions;
      resolve: (value: boolean) => void;
    }
  | {
      id: number;
      kind: "prompt";
      options: PromptOptions;
      resolve: (value: string | null) => void;
    }
  | {
      id: number;
      kind: "alert";
      options: AlertOptions;
      resolve: (value: "primary" | "secondary") => void;
    };

let nextId = 1;
let queue: PendingRequest[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function enqueue(request: PendingRequest) {
  queue = [...queue, request];
  emit();
}

function removeRequest(request: PendingRequest) {
  queue = queue.filter((item) => item.id !== request.id);
  emit();
}

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    enqueue({ id: nextId++, kind: "confirm", options, resolve });
  });
}

export function promptDialog(options: PromptOptions): Promise<string | null> {
  return new Promise((resolve) => {
    enqueue({ id: nextId++, kind: "prompt", options, resolve });
  });
}

export function alertDialog(options: AlertOptions): Promise<"primary" | "secondary"> {
  return new Promise((resolve) => {
    enqueue({ id: nextId++, kind: "alert", options, resolve });
  });
}

export function dismissAllDialogs() {
  const pending = queue;
  queue = [];
  for (const request of pending) {
    if (request.kind === "confirm") request.resolve(false);
    else if (request.kind === "prompt") request.resolve(null);
    else request.resolve("primary");
  }
  emit();
}

function useNativeControlDialog(onDismiss: () => void) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    restoreRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      const trigger = restoreRef.current;
      restoreRef.current = null;
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (event: Event) => {
      event.preventDefault();
      dismissRef.current();
    };
    const onClick = (event: MouseEvent) => {
      if (event.target === dialog) dismissRef.current();
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("click", onClick);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("click", onClick);
    };
  }, []);

  useBodyScrollLock(true);
  return dialogRef;
}

function ToneIcon({
  icon: Icon,
  tone,
}: {
  icon?: LucideIcon;
  tone: ControlTone;
}) {
  const Fallback =
    tone === "danger"
      ? Trash2
      : tone === "amber"
        ? Flag
        : tone === "lime"
          ? CheckCircle2
          : tone === "sky"
            ? Info
            : CircleHelp;
  const Resolved = Icon ?? Fallback;
  return (
    <span className={cx("ctl-dialog__icon", `ctl-tone--${tone}`)} aria-hidden="true">
      <Resolved className="ctl-dialog__icon-svg" strokeWidth={1.9} />
    </span>
  );
}

function Callout({
  callout,
  tone,
}: {
  callout: DialogCallout;
  tone: ControlTone;
}) {
  const calloutTone =
    callout.tone ?? (tone === "danger" ? "danger" : "neutral");
  return (
    <div className={cx("ctl-dialog__callout", `ctl-callout--${calloutTone}`)}>
      <AlertTriangle
        className="ctl-callout__icon"
        aria-hidden="true"
        strokeWidth={2}
      />
      <div className="min-w-0">
        <p className="ctl-callout__title">{callout.title}</p>
        {callout.body ? (
          <p className="ctl-callout__body">{callout.body}</p>
        ) : null}
      </div>
    </div>
  );
}

function ConfirmBody({
  request,
  onFinish,
}: {
  request: Extract<PendingRequest, { kind: "confirm" }>;
  onFinish: (result: boolean) => void;
}) {
  const { options } = request;
  const isMobile = useIsMobile(640);
  const titleId = useId();
  const descId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const tone = options.tone ?? (options.confirmVariant === "danger" ? "danger" : "lime");
  const variant =
    options.confirmVariant ?? (tone === "danger" ? "danger" : "primary");
  const ConfirmIcon = options.confirmIcon;
  const dialogRef = useNativeControlDialog(() => onFinish(false));

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  const sheetLine = options.callout?.title ?? options.body;

  return (
    <dialog
      ref={dialogRef}
      className={cx("ctl-dialog", isMobile && "ctl-dialog--sheet")}
      aria-labelledby={titleId}
      aria-describedby={options.subtitle ? descId : undefined}
    >
      {isMobile ? <div className="ctl-dialog__grabber" aria-hidden="true" /> : null}
      <div className={cx("ctl-dialog__head", isMobile && "ctl-dialog__head--sheet")}>
        <ToneIcon icon={options.icon} tone={tone} />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="ctl-dialog__title">
            {options.title}
          </h2>
          {options.subtitle ? (
            <p id={descId} className="ctl-dialog__sub">
              {options.subtitle}
            </p>
          ) : null}
        </div>
        {!isMobile ? (
          <button
            type="button"
            className="ctl-dialog__close"
            onClick={() => onFinish(false)}
            aria-label="Close dialog"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {isMobile ? (
        <>
          {sheetLine ? (
            <p
              className={cx(
                "ctl-dialog__sheet-line",
                (options.callout?.tone ?? tone) === "danger" && "text-danger",
              )}
            >
              {sheetLine}
            </p>
          ) : null}
          <div className="ctl-dialog__divider" />
          <div className="ctl-dialog__footer ctl-dialog__footer--sheet">
            <button
              ref={cancelRef}
              type="button"
              className="ctl-btn ctl-btn--ghost ctl-btn--sheet"
              onClick={() => onFinish(false)}
            >
              {options.cancelLabel ?? "Cancel"}
            </button>
            <button
              type="button"
              className={cx(
                "ctl-btn ctl-btn--sheet",
                variant === "danger" ? "ctl-btn--danger" : "ctl-btn--primary",
              )}
              onClick={() => onFinish(true)}
            >
              {ConfirmIcon ? (
                <ConfirmIcon className="size-3.5" aria-hidden="true" strokeWidth={2} />
              ) : null}
              {options.confirmLabel ?? "Confirm"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="ctl-dialog__divider" />
          {options.body ? (
            <div className="ctl-dialog__body">
              <p>{options.body}</p>
            </div>
          ) : null}
          {options.callout ? (
            <Callout callout={options.callout} tone={tone} />
          ) : null}
          <div className="ctl-dialog__divider" />
          <div className="ctl-dialog__footer">
            <button
              ref={cancelRef}
              type="button"
              className="ctl-btn ctl-btn--ghost"
              onClick={() => onFinish(false)}
            >
              {options.cancelLabel ?? "Cancel"}
            </button>
            <button
              type="button"
              className={cx(
                "ctl-btn",
                variant === "danger" ? "ctl-btn--danger" : "ctl-btn--primary",
              )}
              onClick={() => onFinish(true)}
            >
              {ConfirmIcon ? (
                <ConfirmIcon className="size-3.5" aria-hidden="true" strokeWidth={2} />
              ) : null}
              {options.confirmLabel ?? "Confirm"}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

function PromptBody({
  request,
  onFinish,
}: {
  request: Extract<PendingRequest, { kind: "prompt" }>;
  onFinish: (result: string | null) => void;
}) {
  const { options } = request;
  const isMobile = useIsMobile(640);
  const titleId = useId();
  const descId = useId();
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(options.defaultValue ?? "");
  const [error, setError] = useState<string | null>(null);
  const tone = options.tone ?? "amber";
  const dialogRef = useNativeControlDialog(() => onFinish(null));

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const trimmed = value.trim();
    if (options.required && !trimmed) {
      setError("This field is required.");
      return;
    }
    const validation = options.validate?.(value);
    if (validation) {
      setError(validation);
      return;
    }
    onFinish(value);
  }

  const field = (
    <div className="ctl-prompt">
      {options.label ? (
        <label htmlFor={inputId} className="ctl-field__label">
          {options.label}
        </label>
      ) : null}
      <input
        ref={inputRef}
        id={inputId}
        className="ctl-input"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          if (error) setError(null);
        }}
        placeholder={options.placeholder}
        maxLength={options.maxLength}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : options.hint ? hintId : undefined}
      />
      {error ? (
        <p id={errorId} className="ctl-field__error" role="alert">
          {error}
        </p>
      ) : options.hint ? (
        <p id={hintId} className="ctl-field__hint">
          {options.hint}
        </p>
      ) : null}
    </div>
  );

  return (
    <dialog
      ref={dialogRef}
      className={cx("ctl-dialog", isMobile && "ctl-dialog--sheet")}
      aria-labelledby={titleId}
      aria-describedby={options.subtitle ? descId : undefined}
    >
      {isMobile ? <div className="ctl-dialog__grabber" aria-hidden="true" /> : null}
      <div className={cx("ctl-dialog__head", isMobile && "ctl-dialog__head--sheet")}>
        <ToneIcon icon={options.icon} tone={tone} />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="ctl-dialog__title">
            {options.title}
          </h2>
          {options.subtitle ? (
            <p id={descId} className="ctl-dialog__sub">
              {options.subtitle}
            </p>
          ) : null}
        </div>
        {!isMobile ? (
          <button
            type="button"
            className="ctl-dialog__close"
            onClick={() => onFinish(null)}
            aria-label="Close dialog"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className="ctl-dialog__divider" />
      <form onSubmit={submit} noValidate>
        {field}
        <div className="ctl-dialog__divider" />
        {isMobile ? (
          <div className="ctl-dialog__footer ctl-dialog__footer--sheet">
            <button
              type="button"
              className="ctl-btn ctl-btn--ghost ctl-btn--sheet"
              onClick={() => onFinish(null)}
            >
              {options.cancelLabel ?? "Cancel"}
            </button>
            <button type="submit" className="ctl-btn ctl-btn--primary ctl-btn--sheet">
              {options.confirmLabel ?? "Save"}
            </button>
          </div>
        ) : (
          <div className="ctl-dialog__footer">
            <button
              type="button"
              className="ctl-btn ctl-btn--ghost"
              onClick={() => onFinish(null)}
            >
              {options.cancelLabel ?? "Cancel"}
            </button>
            <button type="submit" className="ctl-btn ctl-btn--primary">
              {options.confirmLabel ?? "Save"}
            </button>
          </div>
        )}
      </form>
    </dialog>
  );
}

function AlertBody({
  request,
  onFinish,
}: {
  request: Extract<PendingRequest, { kind: "alert" }>;
  onFinish: (result: "primary" | "secondary") => void;
}) {
  const { options } = request;
  const isMobile = useIsMobile(640);
  const titleId = useId();
  const descId = useId();
  const primaryRef = useRef<HTMLButtonElement>(null);
  const tone = options.tone ?? "lime";
  const dialogRef = useNativeControlDialog(() => onFinish("primary"));

  useEffect(() => {
    primaryRef.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={cx("ctl-dialog", isMobile && "ctl-dialog--sheet")}
      aria-labelledby={titleId}
      aria-describedby={options.subtitle ? descId : undefined}
    >
      {isMobile ? <div className="ctl-dialog__grabber" aria-hidden="true" /> : null}
      <div className={cx("ctl-dialog__head", isMobile && "ctl-dialog__head--sheet")}>
        <ToneIcon icon={options.icon} tone={tone} />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="ctl-dialog__title">
            {options.title}
          </h2>
          {options.subtitle ? (
            <p id={descId} className="ctl-dialog__sub">
              {options.subtitle}
            </p>
          ) : null}
        </div>
        {!isMobile ? (
          <button
            type="button"
            className="ctl-dialog__close"
            onClick={() => onFinish("primary")}
            aria-label="Close dialog"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className="ctl-dialog__divider" />
      <div className="ctl-dialog__body">
        <p>{options.body}</p>
      </div>
      <div className="ctl-dialog__divider" />
      {isMobile ? (
        <div
          className={cx(
            "ctl-dialog__footer ctl-dialog__footer--sheet",
            !options.secondaryLabel && "ctl-dialog__footer--single",
          )}
        >
          {options.secondaryLabel ? (
            <button
              type="button"
              className="ctl-btn ctl-btn--ghost ctl-btn--sheet"
              onClick={() => onFinish("secondary")}
            >
              {options.secondaryLabel}
            </button>
          ) : null}
          <button
            ref={primaryRef}
            type="button"
            className="ctl-btn ctl-btn--primary ctl-btn--sheet"
            onClick={() => onFinish("primary")}
          >
            {options.primaryLabel ?? "Done"}
          </button>
        </div>
      ) : (
        <div className="ctl-dialog__footer">
          {options.secondaryLabel ? (
            <button
              type="button"
              className="ctl-btn ctl-btn--ghost"
              onClick={() => onFinish("secondary")}
            >
              {options.secondaryLabel}
            </button>
          ) : null}
          <button
            ref={primaryRef}
            type="button"
            className="ctl-btn ctl-btn--primary"
            onClick={() => onFinish("primary")}
          >
            {options.primaryLabel ?? "Done"}
          </button>
        </div>
      )}
    </dialog>
  );
}

function ActiveRequest({
  request,
  onSettled,
}: {
  request: PendingRequest;
  onSettled: () => void;
}) {
  const settledRef = useRef(false);

  function settle<T>(value: T) {
    if (settledRef.current) return;
    settledRef.current = true;
    if (request.kind === "confirm") {
      (request.resolve as (v: boolean) => void)(value as boolean);
    } else if (request.kind === "prompt") {
      (request.resolve as (v: string | null) => void)(value as string | null);
    } else {
      (request.resolve as (v: "primary" | "secondary") => void)(
        value as "primary" | "secondary",
      );
    }
    removeRequest(request);
    onSettled();
  }

  if (request.kind === "confirm") {
    return <ConfirmBody request={request} onFinish={(value) => settle(value)} />;
  }
  if (request.kind === "prompt") {
    return <PromptBody request={request} onFinish={(value) => settle(value)} />;
  }
  return <AlertBody request={request} onFinish={(value) => settle(value)} />;
}

/** Mount once at the app root; renders imperative dialogs in a portal. */
export function ControlsHost() {
  const [active, setActive] = useState<PendingRequest | null>(queue[0] ?? null);

  useEffect(() => {
    const update = () => setActive(queue[0] ?? null);
    listeners.add(update);
    update();
    return () => {
      listeners.delete(update);
    };
  }, []);

  if (!active || typeof document === "undefined") return null;

  return createPortal(
    <ActiveRequest
      key={active.id}
      request={active}
      onSettled={() => setActive(queue[0] ?? null)}
    />,
    document.body,
  );
}
