import { useRef, useState, type ReactNode, type RefObject } from "react";
import {
  CheckCircle2,
  CloudUpload,
  FileText,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";

import { cx } from "../ui";

export function FileDropzone({
  accept,
  onFile,
  title = "Drop a deck here or browse",
  formats,
  hint,
  disabled,
  className,
  inputId,
  inputLabel,
  inputRef: externalInputRef,
  icon: Icon = CloudUpload,
}: {
  accept?: string;
  onFile: (file: File) => void;
  title?: string;
  formats?: string;
  hint?: string;
  disabled?: boolean;
  className?: string;
  inputId?: string;
  inputLabel?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  icon?: LucideIcon;
}) {
  const localInputRef = useRef<HTMLInputElement>(null);
  const inputRef = externalInputRef ?? localInputRef;
  const [dragging, setDragging] = useState(false);

  return (
    <div
      className={cx(
        "ctl-dropzone",
        dragging && "ctl-dropzone--drag",
        disabled && "ctl-dropzone--disabled",
        className,
      )}
      onDragEnter={(event) => {
        if (disabled) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (disabled) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (disabled) return;
        const file = event.dataTransfer.files?.[0];
        if (file) onFile(file);
      }}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        disabled={disabled}
        aria-label={inputLabel ?? title}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        className="ctl-dropzone__surface"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        <span className="ctl-dropzone__well" aria-hidden="true">
          <Icon className="ctl-dropzone__icon" strokeWidth={1.8} />
        </span>
        <span className="ctl-dropzone__title">{title}</span>
        {formats ? (
          <span className="ctl-dropzone__formats">{formats}</span>
        ) : null}
        {hint ? <span className="ctl-dropzone__hint">{hint}</span> : null}
      </button>
    </div>
  );
}

export function FileInspectCard({
  name,
  meta,
  progress,
  onCancel,
  icon: Icon = FileText,
}: {
  name: string;
  meta?: string;
  progress: number;
  onCancel?: () => void;
  icon?: LucideIcon;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div className="ctl-file-card" role="status" aria-live="polite">
      <div className="ctl-file-card__row">
        <span className="ctl-file-card__well" aria-hidden="true">
          <Icon className="size-4" strokeWidth={1.8} />
        </span>
        <div className="ctl-file-card__meta">
          <p className="ctl-file-card__name">{name}</p>
          {meta ? <p className="ctl-file-card__sub">{meta}</p> : null}
        </div>
        {onCancel ? (
          <button
            type="button"
            className="ctl-file-card__cancel"
            aria-label="Cancel file import"
            onClick={onCancel}
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className="ctl-file-card__progress-row">
        <div
          className="ctl-progress"
          role="progressbar"
          aria-label={`Inspecting ${name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clamped}
        >
          <span style={{ width: `${clamped}%` }} />
        </div>
        <span className="ctl-file-card__percent">{clamped}%</span>
      </div>
    </div>
  );
}

export function FileErrorCallout({
  title,
  body,
}: {
  title: string;
  body?: ReactNode;
}) {
  return (
    <div className="ctl-file-error" role="alert">
      <TriangleAlert
        className="ctl-file-error__icon"
        aria-hidden="true"
        strokeWidth={1.9}
      />
      <div className="min-w-0">
        <p className="ctl-file-error__title">{title}</p>
        {body ? <p className="ctl-file-error__body">{body}</p> : null}
      </div>
    </div>
  );
}

export function FileReadyLine({ children }: { children: ReactNode }) {
  return (
    <p className="ctl-file-ready" role="status">
      <CheckCircle2
        className="ctl-file-ready__icon"
        aria-hidden="true"
        strokeWidth={2}
      />
      <span>{children}</span>
    </p>
  );
}
