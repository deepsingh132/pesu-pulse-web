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

