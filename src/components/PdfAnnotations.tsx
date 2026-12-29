import {
  Check,
  Eraser,
  Eye,
  EyeOff,
  FileText,
  Highlighter,
  Info,
  List,
  MousePointer2,
  PenLine,
  Plus,
  Redo2,
  StickyNote,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { Modal, ModalButton, cx } from "./ui";
import type { PdfAnnotation } from "../lib/types";

export type AnnotationTool = "read" | "highlight" | "note" | "draw" | "erase";

export const ERASER_SIZES = [
  { value: 14, label: "S", hint: "Small eraser" },
  { value: 28, label: "M", hint: "Medium eraser" },
  { value: 48, label: "L", hint: "Large eraser" },
] as const;

export const ANNOTATION_COLORS = [
  { value: "#c9f56d", label: "Lime" },
  { value: "#f5c451", label: "Amber" },
  { value: "#7cc7ff", label: "Sky" },
  { value: "#ff7d72", label: "Coral" },
  { value: "#a78bfa", label: "Violet" },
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
  canUndo,
  canRedo,
  onUndo,
  onRedo,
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
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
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
    <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface px-2.5 py-2">
      <span className="hidden px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-dim sm:inline">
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
            data-tooltip={entry.hint}
            onClick={() => onTool(entry.key)}
            className={cx(
              "tap-target inline-flex items-center gap-1 rounded-lg px-1.5 text-[10px] font-medium transition sm:gap-1.5 sm:px-2 sm:text-[11px]",
              tool === entry.key
                ? "bg-lime/15 text-lime"
                : "text-muted hover:bg-elevated hover:text-ink",
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            <span>{entry.label}</span>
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
              data-tooltip={entry.hint}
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
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Undo annotation change"
          data-tooltip="Undo (Ctrl+Z)"
          className="tap-target inline-flex items-center justify-center rounded-lg px-2 text-muted transition hover:bg-elevated hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
        >
          <Undo2 className="size-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Redo annotation change"
          data-tooltip="Redo (Ctrl+Y)"
          className="tap-target inline-flex items-center justify-center rounded-lg px-2 text-muted transition hover:bg-elevated hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
        >
          <Redo2 className="size-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onOpenList}
          className="tap-target inline-flex items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-muted transition hover:bg-elevated hover:text-ink"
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
          data-tooltip={hidden ? "Show annotations" : "Hide annotations"}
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

function strokePaths(points: number[][]): Point[][] {
  const paths: Point[][] = [];
  let current: Point[] = [];
  for (const point of points) {
    if (point[0] === -1 && point[1] === -1) {
      if (current.length >= 2) paths.push(current);
      current = [];
      continue;
    }
    current.push({ x: point[0], y: point[1] });
  }
  if (current.length >= 2) paths.push(current);
  return paths;
}

function flattenPaths(paths: Point[][]): number[][] {
  const points: number[][] = [];
  for (const path of paths) {
    if (path.length < 2) continue;
    if (points.length) points.push([-1, -1]);
    for (const point of path) {
      if (points.length >= 7900) break;
      const x = Number(point.x.toFixed(5));
      const y = Number(point.y.toFixed(5));
      const last = points[points.length - 1];
      if (
        last &&
        last[0] !== -1 &&
        Math.hypot(last[0] - x, last[1] - y) < 1e-5
      ) {
        continue;
      }
      points.push([x, y]);
    }
  }
  return points;
}

function outsideIntervals(
  p1: Point,
  p2: Point,
  cx: number,
  cy: number,
  radius: number,
): Array<[number, number]> {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const lengthSq = dx * dx + dy * dy;
  const startDistance = Math.hypot(p1.x - cx, p1.y - cy);
  if (lengthSq < 1e-9) {
    return startDistance < radius ? [] : [[0, 1]];
  }
  const fx = p1.x - cx;
  const fy = p1.y - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  const discriminant = b * b - 4 * lengthSq * c;
  if (discriminant <= 0) {
    return startDistance < radius ? [] : [[0, 1]];
  }
  const root = Math.sqrt(discriminant);
  const t1 = (-b - root) / (2 * lengthSq);
  const t2 = (-b + root) / (2 * lengthSq);
  const lo = Math.max(0, Math.min(t1, t2));
  const hi = Math.min(1, Math.max(t1, t2));
  if (hi <= 0 || lo >= 1) return [[0, 1]];
  const intervals: Array<[number, number]> = [];
  if (lo > 0) intervals.push([0, lo]);
  if (hi < 1) intervals.push([hi, 1]);
  return intervals;
}

function clipSubpath(
  path: Point[],
  cx: number,
  cy: number,
  radius: number,
): Point[][] {
  const pieces: Point[][] = [];
  let current: Point[] = [];
  for (let index = 1; index < path.length; index += 1) {
    const p1 = path[index - 1];
    const p2 = path[index];
    const intervals = outsideIntervals(p1, p2, cx, cy, radius);
    if (!intervals.length) {
      if (current.length >= 2) pieces.push(current);
      current = [];
      continue;
    }
    for (const [startT, endT] of intervals) {
      const start = {
        x: p1.x + (p2.x - p1.x) * startT,
        y: p1.y + (p2.y - p1.y) * startT,
      };
      const end = {
        x: p1.x + (p2.x - p1.x) * endT,
        y: p1.y + (p2.y - p1.y) * endT,
      };
      const last = current[current.length - 1];
      const joins =
        startT === 0 &&
        last !== undefined &&
        Math.hypot(last.x - p1.x, last.y - p1.y) < 1e-6;
      if (joins) {
        current.push(end);
      } else {
        if (current.length >= 2) pieces.push(current);
        current = [start, end];
      }
      if (endT < 1) {
        if (current.length >= 2) pieces.push(current);
        current = [];
      }
    }
  }
  if (current.length >= 2) pieces.push(current);
  return pieces;
}

function clipStroke(
  points: number[][],
  cx: number,
  cy: number,
  radius: number,
  width: number,
  height: number,
): number[][] {
  const paths = strokePaths(points);
  const pieces: Point[][] = [];
  for (const path of paths) {
    const pixelPath = path.map((point) => ({
      x: point.x * width,
      y: point.y * height,
    }));
    pieces.push(...clipSubpath(pixelPath, cx, cy, radius));
  }
  return flattenPaths(
    pieces.map((path) =>
      path.map((point) => ({ x: point.x / width, y: point.y / height })),
    ),
  );
}

function annotationHit(
  annotation: PdfAnnotation,
  px: number,
  py: number,
  width: number,
  height: number,
  radius: number,
): boolean {
  if (annotation.kind === "highlight") {
    return annotation.rects.some((rect) => {
      if (rect.length !== 4) return false;
      const x = rect[0] * width;
      const y = rect[1] * height;
      const w = rect[2] * width;
      const h = rect[3] * height;
      const dx = Math.max(x - px, 0, px - (x + w));
      const dy = Math.max(y - py, 0, py - (y + h));
      return Math.hypot(dx, dy) <= radius;
    });
  }
  if (annotation.kind === "note") {
    const point = annotation.points[0];
    if (!point) return false;
    return (
      Math.hypot(px - point[0] * width, py - point[1] * height) <= radius
    );
  }
  const points = annotation.points;
  if (!points.length) return false;
  if (points.length === 1) {
    return (
      Math.hypot(px - points[0][0] * width, py - points[0][1] * height) <=
      radius
    );
  }
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    if (
      segmentDistance(
        px,
        py,
        previous[0] * width,
        previous[1] * height,
        current[0] * width,
        current[1] * height,
      ) <= radius
    ) {
      return true;
    }
  }
  return false;
}

export function AnnotationOverlay({
  page,
  annotations,
  tool,
  color,
  hidden,
  eraserSize,
  onCreate,
  onErase,
  onRequestNote,
  onOpen,
}: {
  page: number;
  annotations: PdfAnnotation[];
  tool: AnnotationTool;
  color: string;
  hidden: boolean;
  eraserSize: number;
  onCreate: (input: {
    kind: "highlight" | "draw";
    rects: number[][];
    points: number[][];
  }) => void;
  onErase: (input: {
    deletedIds: number[];
    updates: { id: number; points: number[][] }[];
  }) => void;
  onRequestNote: (page: number, point: Point) => void;
  onOpen: (annotation: PdfAnnotation) => void;
}) {
  const drag = useRef<{
    pointerId: number;
    start: Point;
    points: Point[];
  } | null>(null);
  const eraseStroke = useRef<{
    pointerId: number;
    deleted: Set<number>;
    updates: Map<number, number[][]>;
    last: Point | null;
  } | null>(null);
  const [preview, setPreview] = useState<{
    rect?: [number, number, number, number];
    points?: Point[];
  } | null>(null);
  const [erasedPreview, setErasedPreview] = useState<Set<number>>(new Set());
  const [drawOverrides, setDrawOverrides] = useState<Map<number, number[][]>>(
    new Map(),
  );
  const [hover, setHover] = useState<Point | null>(null);

  const pageAnnotations = annotations
    .filter((item) => item.page === page && !erasedPreview.has(item.id))
    .map((item) => {
      const points = drawOverrides.get(item.id);
      return points ? { ...item, points } : item;
    });
  const active = tool !== "read" && !hidden;

  function eraseCircle(cx: number, cy: number, box: DOMRect) {
    const stroke = eraseStroke.current;
    if (!stroke) return;
    const radius = eraserSize / 2;
    for (const annotation of annotations) {
      if (annotation.page !== page || stroke.deleted.has(annotation.id)) {
        continue;
      }
      if (annotation.kind === "draw") {
        const points = stroke.updates.get(annotation.id) ?? annotation.points;
        const clipped = clipStroke(
          points,
          cx,
          cy,
          radius,
          box.width,
          box.height,
        );
        const actual = clipped.filter(
          (point) => point[0] !== -1 || point[1] !== -1,
        ).length;
        if (actual < 2) {
          stroke.deleted.add(annotation.id);
          stroke.updates.delete(annotation.id);
          continue;
        }
        const changed =
          clipped.length !== points.length ||
          clipped.some((point, index) =>
            point.some(
              (value, axis) =>
                Math.abs(value - (points[index]?.[axis] ?? value)) > 1e-6,
            ),
          );
        if (changed) stroke.updates.set(annotation.id, clipped);
        continue;
      }
      if (
        annotationHit(
          annotation,
          cx,
          cy,
          box.width,
          box.height,
          radius,
        )
      ) {
        stroke.deleted.add(annotation.id);
      }
    }
  }

  function eraseAt(event: ReactPointerEvent<HTMLDivElement>) {
    const stroke = eraseStroke.current;
    if (!stroke || stroke.pointerId !== event.pointerId) return;
    const box = event.currentTarget.getBoundingClientRect();
    const current = {
      x: Math.min(box.width, Math.max(0, event.clientX - box.left)),
      y: Math.min(box.height, Math.max(0, event.clientY - box.top)),
    };
    const radius = eraserSize / 2;
    if (stroke.last) {
      const distance = Math.hypot(
        current.x - stroke.last.x,
        current.y - stroke.last.y,
      );
      const steps = Math.max(
        1,
        Math.ceil(distance / Math.max(2, radius * 0.45)),
      );
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        eraseCircle(
          stroke.last.x + (current.x - stroke.last.x) * t,
          stroke.last.y + (current.y - stroke.last.y) * t,
          box,
        );
      }
    } else {
      eraseCircle(current.x, current.y, box);
    }
    stroke.last = current;
    setDrawOverrides(new Map(stroke.updates));
    setErasedPreview(new Set(stroke.deleted));
  }

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    if (!active) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const point = normalise(event);
    setHover(point);
    if (tool === "note") {
      onRequestNote(page, point);
      return;
    }
    event.preventDefault();
    if (tool === "erase") {
      eraseStroke.current = {
        pointerId: event.pointerId,
        deleted: new Set(),
        updates: new Map(),
        last: null,
      };
      eraseAt(event);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* pointer ended before capture */
      }
      return;
    }
    drag.current = {
      pointerId: event.pointerId,
      start: point,
      points: [point],
    };
    setPreview(
      tool === "highlight" ? { rect: [point.x, point.y, 0, 0] } : { points: [point] },
    );
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* pointer ended before capture */
    }
  }

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    setHover(normalise(event));
    if (tool === "erase") {
      eraseAt(event);
      return;
    }
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const point = normalise(event);
    if (tool === "highlight") {
      setPreview({
        rect: [
          Math.min(current.start.x, point.x),
          Math.min(current.start.y, point.y),
          Math.abs(point.x - current.start.x),
          Math.abs(point.y - current.start.y),
        ],
      });
      return;
    }
    const last = current.points[current.points.length - 1];
    if (!last || Math.hypot(point.x - last.x, point.y - last.y) > 0.003) {
      current.points.push(point);
      if (current.points.length > 1800) current.points.shift();
      setPreview({ points: [...current.points] });
    }
  }

  function up(event: ReactPointerEvent<HTMLDivElement>) {
    if (tool === "erase") {
      const stroke = eraseStroke.current;
      if (!stroke || stroke.pointerId !== event.pointerId) return;
      eraseAt(event);
      eraseStroke.current = null;
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        /* already released */
      }
      const deletedIds = [...stroke.deleted];
      const updates = [...stroke.updates].map(([id, points]) => ({
        id,
        points,
      }));
      if (deletedIds.length || updates.length) {
        onErase({ deletedIds, updates });
      }
      setDrawOverrides(new Map());
      setErasedPreview(new Set());
      return;
    }
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      /* already released */
    }
    if (tool === "highlight") {
      const point = normalise(event);
      const rect: [number, number, number, number] = [
        Math.min(current.start.x, point.x),
        Math.min(current.start.y, point.y),
        Math.abs(point.x - current.start.x),
        Math.abs(point.y - current.start.y),
      ];
      setPreview(null);
      if (rect[2] > 0.01 && rect[3] > 0.005) {
        onCreate({ kind: "highlight", rects: [rect], points: [] });
      }
      return;
    }
    setPreview(null);
    if (current.points.length >= 2) {
      onCreate({
        kind: "draw",
        rects: [],
        points: current.points.map((item) => [item.x, item.y]),
      });
    }
  }

  function cancel() {
    drag.current = null;
    eraseStroke.current = null;
    setPreview(null);
    setDrawOverrides(new Map());
    setErasedPreview(new Set());
    setHover(null);
  }

  return (
    <>
      {!hidden
        ? pageAnnotations.map((annotation) => {
            if (annotation.kind === "highlight") {
              return annotation.rects.map((rect, index) => {
                const [x, y, width, height] = rect;
                if (width <= 0 || height <= 0) return null;
                return (
                  <button
                    key={`${annotation.id}-${index}`}
                    type="button"
                    aria-label={`${annotationKindLabel(annotation.kind)} on page ${page}`}
                    data-tooltip={annotation.body || annotationKindLabel(annotation.kind)}
                    onClick={() => onOpen(annotation)}
                    className="absolute z-10 rounded-sm border-2 mix-blend-multiply transition hover:brightness-95"
                    style={{
                      left: `${x * 100}%`,
                      top: `${y * 100}%`,
                      width: `${width * 100}%`,
                      height: `${height * 100}%`,
                      backgroundColor: `${annotation.color}66`,
                      borderColor: annotation.color,
                    }}
                  />
                );
              });
            }
            if (annotation.kind === "note") {
              const point = annotation.points[0];
              if (!point) return null;
              return (
                <button
                  key={annotation.id}
                  type="button"
                  aria-label={`Note on page ${page}`}
                  data-tooltip={annotation.body || "Open note"}
                  onClick={() => onOpen(annotation)}
                  className="absolute z-20 flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-black/70 shadow-lg transition hover:scale-110"
                  style={{
                    left: `${point[0] * 100}%`,
                    top: `${point[1] * 100}%`,
                    backgroundColor: annotation.color,
                  }}
                >
                  <StickyNote className="size-3" aria-hidden="true" />
                </button>
              );
            }
            return (
              <svg
                key={annotation.id}
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                aria-hidden="true"
              >
                {strokePaths(annotation.points).map((path, index) => (
                  <path
                    key={index}
                    d={path
                      .map(
                        (point, pointIndex) =>
                          `${pointIndex === 0 ? "M" : "L"}${point.x} ${point.y}`,
                      )
                      .join(" ")}
                    fill="none"
                    stroke={annotation.color}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    opacity={0.85}
                  />
                ))}
              </svg>
            );
          })
        : null}

      {preview?.rect ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-30 rounded-sm border-2 border-dashed"
          style={{
            left: `${preview.rect[0] * 100}%`,
            top: `${preview.rect[1] * 100}%`,
            width: `${preview.rect[2] * 100}%`,
            height: `${preview.rect[3] * 100}%`,
            backgroundColor: `${color}33`,
            borderColor: color,
          }}
        />
      ) : null}
      {preview?.points ? (
        <svg
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-30 h-full w-full"
          aria-hidden="true"
        >
          <path
            d={preview.points
              .map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`)
              .join(" ")}
            fill="none"
            stroke={color}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}

      {tool === "erase" && !hidden && hover ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-danger bg-danger/10 shadow-[0_0_0_1px_rgba(0,0,0,0.25)]"
          style={{
            left: `${hover.x * 100}%`,
            top: `${hover.y * 100}%`,
            width: eraserSize,
            height: eraserSize,
          }}
        />
      ) : null}

      {active ? (
        <div
          role="presentation"
          className={cx(
            "absolute inset-0 z-30",
            tool === "note"
              ? "cursor-copy"
              : tool === "erase"
                ? "cursor-none"
                : "cursor-crosshair",
          )}
          style={{ touchAction: "none" }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          onPointerLeave={() => setHover(null)}
        />
      ) : null}
    </>
  );
}

export function AnnotationEditor({
  open,
  onClose,
  annotation,
  draftPage,
  body,
  onBody,
  color,
  onColor,
  saving,
  onSave,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  annotation: PdfAnnotation | null;
  draftPage: number | null;
  body: string;
  onBody: (value: string) => void;
  color: string;
  onColor: (value: string) => void;
  saving: boolean;
  onSave: () => void;
  onDelete: () => void;
}) {
  const kind = annotation?.kind ?? "note";
  const page = annotation?.page ?? draftPage ?? 1;
  const needsBody = kind === "note";

  const selectedColor = ANNOTATION_COLORS.find(
    (entry) => entry.value === color,
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        annotation
          ? `Edit ${annotationKindLabel(kind).toLowerCase()}`
          : "Add a note"
      }
      subtitle={`Page ${page}${annotation ? ` · ${annotationKindLabel(kind)}` : ""}`}
      icon={PenLine}
      tone="amber"
      footer={
        <>
          {annotation ? (
            <ModalButton
              variant="ghost"
              onClick={onDelete}
              disabled={saving}
              className="sm:mr-auto"
            >
              <Trash2 className="size-3.5" aria-hidden="true" /> Delete
            </ModalButton>
          ) : null}
          <ModalButton
            variant="ghost"
            onClick={onClose}
            disabled={saving}
            className={annotation ? undefined : "sm:mr-auto"}
          >
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            onClick={onSave}
            loading={saving}
            disabled={needsBody && !body.trim()}
          >
            <Check className="size-3.5" aria-hidden="true" /> Save
          </ModalButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
              Colour
            </p>
            <span className="rounded-full border border-success-border bg-success-bg px-2 py-0.5 text-[10px] font-medium leading-[14px] text-lime">
              Selected · {selectedColor?.label ?? "Custom"}
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Annotation colour"
            className="mt-1.5 flex gap-2"
          >
            {ANNOTATION_COLORS.map((entry) => {
              const selected = color === entry.value;
              return (
                <button
                  key={entry.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${entry.label} annotation colour`}
                  onClick={() => onColor(entry.value)}
                  className={cx(
                    "flex size-[34px] items-center justify-center rounded-full border-2 transition",
                    selected
                      ? "border-lime"
                      : "border-transparent hover:scale-105",
                  )}
                >
                  <span
                    className="flex size-6 items-center justify-center rounded-full"
                    style={{ backgroundColor: entry.value }}
                  >
                    {selected ? (
                      <Check
                        className="size-3 text-white"
                        strokeWidth={3}
                        aria-hidden="true"
                      />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="block">
          <span className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
            {needsBody ? "Note" : "Note (optional)"}
          </span>
          <textarea
            value={body}
            onChange={(event) => onBody(event.target.value)}
            rows={4}
            maxLength={5000}
            autoFocus
            placeholder={
              needsBody
                ? "What do you want to remember about this page?"
                : "Add a thought to this highlight…"
            }
            className="mt-1.5 min-h-[104px] w-full resize-y rounded-[10px] border border-line bg-elevated px-3 py-2.5 text-[12px] leading-5 text-ink outline-none placeholder:text-dim focus:border-lime/50"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] leading-[14px] text-dim">
          <span>Saved to this PDF only. Edit or delete it anytime.</span>
          <span className="font-mono">
            {body.length} / 5000
          </span>
        </div>
      </div>
    </Modal>
  );
}

export function AnnotationList({
  open,
  onClose,
  annotations,
  currentPage,
  onAddNote,
  onJump,
  onEdit,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  annotations: PdfAnnotation[];
  currentPage: number;
  onAddNote: (page: number) => void;
  onJump: (annotation: PdfAnnotation) => void;
  onEdit: (annotation: PdfAnnotation) => void;
  onDelete: (annotation: PdfAnnotation) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Annotations (${annotations.length})`}
      subtitle="Highlights, notes and drawings on this file"
      icon={FileText}
      tone="sky"
      wide
      footer={
        <ModalButton variant="secondary" onClick={onClose}>
          Close
        </ModalButton>
      }
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-elevated px-3 py-2">
          <p className="flex min-w-0 flex-1 items-center gap-2 text-[11px] leading-4 text-muted">
            <Info className="size-3.5 shrink-0 text-dim" aria-hidden="true" />
            Use page tools, or add a note at the centre of the current page.
          </p>
          <button
            type="button"
            onClick={() => onAddNote(currentPage)}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 text-[11px] font-semibold leading-4 text-ink transition hover:bg-hover"
          >
            <Plus className="size-3" aria-hidden="true" /> Add note
          </button>
        </div>
        {annotations.length === 0 ? (
          <p className="py-8 text-center text-[11px] text-muted">
            Nothing yet. Pick Highlight, Note or Draw and mark up the page.
          </p>
        ) : (
          <div className="max-h-[260px] divide-y divide-line/60 overflow-y-auto pr-0.5">
            {annotations.map((annotation) => (
              <div key={annotation.id} className="flex items-start gap-2.5 py-2.5">
                <span
                  aria-hidden="true"
                  className="mt-1 size-2 shrink-0 rounded-full border border-black/10"
                  style={{ backgroundColor: annotation.color }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-muted">
                    Page {annotation.page} · {annotationKindLabel(annotation.kind)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-[11px] leading-[1.45] text-muted">
                    {annotation.body || "No note text"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onJump(annotation)}
                    className="inline-flex h-6 items-center rounded-full border border-sky/35 bg-sky/[0.06] px-2.5 text-[10px] font-semibold leading-4 text-sky transition hover:bg-sky/10"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onEdit(annotation)}
                    className="inline-flex h-6 items-center rounded-full border border-line bg-elevated px-2.5 text-[10px] font-semibold leading-4 text-ink transition hover:bg-hover"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(annotation)}
                    aria-label={`Delete annotation on page ${annotation.page}`}
                    className="inline-flex size-6 items-center justify-center rounded-full text-dim transition hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
