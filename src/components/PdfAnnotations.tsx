import {
  Eraser,
  Eye,
  EyeOff,
  Highlighter,
  List,
  MousePointer2,
  PenLine,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { Button, Modal, cx } from "./ui";
import type { PdfAnnotation } from "../lib/types";

export type AnnotationTool = "read" | "highlight" | "note" | "draw" | "erase";

export const ERASER_SIZES = [
  { value: 14, label: "S", hint: "Small eraser" },
  { value: 28, label: "M", hint: "Medium eraser" },
  { value: 48, label: "L", hint: "Large eraser" },
] as const;

export const ANNOTATION_COLORS = [
  { value: "#f5c451", label: "Yellow" },
  { value: "#7ddc8a", label: "Green" },
  { value: "#7cc7ff", label: "Blue" },
  { value: "#ff9ec7", label: "Pink" },
  { value: "#c9a7ff", label: "Purple" },
] as const;

const KIND_LABEL: Record<string, string> = {
  highlight: "Highlight",
  note: "Note",
  draw: "Drawing",
};

export function annotationKindLabel(kind: string): string {
  return KIND_LABEL[kind] ?? "Annotation";
}

export function annotationViewerHref(annotation: PdfAnnotation): string {
  const title = annotation.title || "Course file";
  const file = `/api/materials/file/${annotation.doc_id}?source=${annotation.source}&title=${encodeURIComponent(title)}`;
  const params = new URLSearchParams({
    href: file,
    title,
    page: String(annotation.page),
  });
  return `/materials/view?${params.toString()}`;
}

export function AnnotationToolbar({
  tool,
  onTool,
  color,
  onColor,
  count,
  hidden,
  eraserSize,
  onEraserSize,
  onToggleHidden,
  onOpenList,
}: {
  tool: AnnotationTool;
  onTool: (tool: AnnotationTool) => void;
  color: string;
  onColor: (color: string) => void;
  count: number;
  hidden: boolean;
  eraserSize: number;
  onEraserSize: (size: number) => void;
  onToggleHidden: () => void;
  onOpenList: () => void;
}) {
  const tools: Array<{
    key: AnnotationTool;
    label: string;
    icon: typeof MousePointer2;
    hint: string;
  }> = [
    { key: "read", label: "Read", icon: MousePointer2, hint: "Scroll and open annotations" },
    { key: "highlight", label: "Highlight", icon: Highlighter, hint: "Drag a box over a passage" },
    { key: "note", label: "Note", icon: StickyNote, hint: "Tap the page to place a note" },
    { key: "draw", label: "Draw", icon: PenLine, hint: "Draw freehand on the page" },
    { key: "erase", label: "Erase", icon: Eraser, hint: "Rub out any annotation" },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface px-2 py-2">
      <span className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
        Annotate
      </span>
      {tools.map((entry) => {
        const Icon = entry.icon;
        return (
          <button
            key={entry.key}
            type="button"
            aria-label={entry.label}
            aria-pressed={tool === entry.key}
            title={entry.hint}
            onClick={() => onTool(entry.key)}
            className={cx(
              "tap-target inline-flex items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium transition",
              tool === entry.key
                ? "bg-lime/15 text-lime"
                : "text-muted hover:bg-elevated hover:text-ink",
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{entry.label}</span>
          </button>
        );
      })}

      {tool === "erase" ? (
        <div
          role="radiogroup"
          aria-label="Eraser size"
          className="ml-1 flex items-center gap-1 border-l border-line pl-2"
        >
          {ERASER_SIZES.map((entry) => (
            <button
              key={entry.value}
              type="button"
              role="radio"
              aria-checked={eraserSize === entry.value}
              aria-label={entry.hint}
              title={entry.hint}
              onClick={() => onEraserSize(entry.value)}
              className={cx(
                "tap-target flex items-center justify-center gap-1 rounded-lg px-1.5 text-[10px] font-semibold transition",
                eraserSize === entry.value
                  ? "bg-danger/15 text-danger"
                  : "text-muted hover:bg-elevated hover:text-ink",
              )}
            >
              <span
                className="rounded-full border-2 border-current"
                style={{ width: 6 + entry.value / 4, height: 6 + entry.value / 4 }}
              />
              <span className="hidden sm:inline">{entry.label}</span>
            </button>
          ))}
        </div>
      ) : tool !== "read" ? (
        <div
          role="radiogroup"
          aria-label="Annotation colour"
          className="ml-1 flex items-center gap-1 border-l border-line pl-2"
        >
          {ANNOTATION_COLORS.map((entry) => (
            <button
              key={entry.value}
              type="button"
              role="radio"
              aria-checked={color === entry.value}
              aria-label={`${entry.label} annotation colour`}
              onClick={() => onColor(entry.value)}
              className={cx(
                "size-6 rounded-full border-2 transition",
                color === entry.value
                  ? "scale-110 border-ink"
                  : "border-transparent hover:scale-105",
              )}
              style={{ backgroundColor: entry.value }}
            />
          ))}
        </div>
      ) : null}

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={onOpenList}
          className="tap-target inline-flex items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-muted transition hover:bg-elevated hover:text-ink"
          aria-label={`Open annotations list (${count})`}
        >
          <List className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Annotations</span>
          <span className="rounded-full bg-elevated px-1.5 text-[10px] font-bold text-ink">
            {count}
          </span>
        </button>
        <button
          type="button"
          onClick={onToggleHidden}
          aria-pressed={hidden}
          className={cx(
            "tap-target inline-flex items-center justify-center rounded-lg px-2 transition",
            hidden ? "text-amber" : "text-muted hover:bg-elevated hover:text-ink",
          )}
          aria-label={hidden ? "Show annotations" : "Hide annotations"}
          title={hidden ? "Show annotations" : "Hide annotations"}
        >
          {hidden ? (
            <EyeOff className="size-3.5" aria-hidden="true" />
          ) : (
            <Eye className="size-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

interface Point {
  x: number;
  y: number;
}

function normalise(event: ReactPointerEvent<HTMLDivElement>): Point {
  const box = event.currentTarget.getBoundingClientRect();
  return {
    x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
    y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
  };
}

function segmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = dx * dx + dy * dy;
  if (length === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / length));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

