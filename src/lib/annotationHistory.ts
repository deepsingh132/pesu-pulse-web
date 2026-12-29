import type { PdfAnnotation } from "./types";

export type ViewerAnnotation = PdfAnnotation & { clientKey: string };

export function cloneAnnotations(rows: ViewerAnnotation[]): ViewerAnnotation[] {
  return rows.map((row) => ({
    ...row,
    rects: (row.rects ?? []).map((rect) => [...rect]),
    points: (row.points ?? []).map((point) => [...point]),
  }));
}

export function samePoints(a: number[][], b: number[][]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i]?.length !== b[i]?.length) return false;
    for (let j = 0; j < (a[i]?.length ?? 0); j += 1) {
      if (a[i][j] !== b[i][j]) return false;
    }
  }
  return true;
}

export function hydrateAnnotationSnapshot(
  snapshot: ViewerAnnotation[],
  current: ViewerAnnotation[],
  nextTempId: () => number,
): ViewerAnnotation[] {
  const currentByKey = new Map(current.map((row) => [row.clientKey, row]));
  return cloneAnnotations(snapshot).map((row) => {
    const existing = currentByKey.get(row.clientKey);
    return { ...row, id: existing ? existing.id : nextTempId() };
  });
}

export function annotationHistoryShortcut(input: {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  editableTarget?: boolean;
}): "undo" | "redo" | null {
  if (input.editableTarget || input.altKey) return null;
  if (!input.ctrlKey && !input.metaKey) return null;
  const key = input.key.toLowerCase();
  if (key === "z" && !input.shiftKey) return "undo";
  if ((key === "y" && !input.shiftKey) || (key === "z" && input.shiftKey)) {
    return "redo";
  }
  return null;
}
