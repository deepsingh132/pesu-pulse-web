import { describe, expect, it } from "vitest";

import {
  annotationHistoryShortcut,
  cloneAnnotations,
  hydrateAnnotationSnapshot,
  samePoints,
  type ViewerAnnotation,
} from "./annotationHistory";

function annotation(overrides: Partial<ViewerAnnotation> = {}): ViewerAnnotation {
  return {
    id: 7,
    clientKey: "saved-7",
    doc_id: "doc-12345678",
    source: "slide",
    title: "DBMS",
    page: 1,
    kind: "draw",
    color: "#c9f56d",
    rects: [],
    points: [
      [0.1, 0.2],
      [0.3, 0.4],
    ],
    body: "",
    created_at: null,
    updated_at: null,
    ...overrides,
  };
}

describe("annotation history helpers", () => {
  it("deep-clones annotation geometry so snapshots do not mutate", () => {
    const original = annotation();
    const cloned = cloneAnnotations([original]);
    cloned[0].points[0][0] = 0.9;
    expect(original.points[0][0]).toBe(0.1);
    expect(samePoints(original.points, cloned[0].points)).toBe(false);
    expect(samePoints(original.points, annotation().points)).toBe(true);
  });

  it("reuses current server ids and assigns temp ids for restored rows", () => {
    let next = -10;
    const restored = annotation({ id: 3, clientKey: "saved-3" });
    const result = hydrateAnnotationSnapshot(
      [
        annotation({ id: 7, clientKey: "saved-7" }),
        restored,
      ],
      [annotation({ id: 42, clientKey: "saved-7" })],
      () => {
        next -= 1;
        return next;
      },
    );
    expect(result[0].id).toBe(42);
    expect(result[1].id).toBe(-11);
    expect(result[1].clientKey).toBe("saved-3");
  });

  it("maps Ctrl+Z/Ctrl+Y and ignores editable targets", () => {
    expect(annotationHistoryShortcut({ key: "z", ctrlKey: true })).toBe("undo");
    expect(annotationHistoryShortcut({ key: "y", ctrlKey: true })).toBe("redo");
    expect(
      annotationHistoryShortcut({ key: "z", ctrlKey: true, shiftKey: true }),
    ).toBe("redo");
    expect(annotationHistoryShortcut({ key: "z", metaKey: true })).toBe("undo");
    expect(
      annotationHistoryShortcut({
        key: "z",
        ctrlKey: true,
        editableTarget: true,
      }),
    ).toBeNull();
    expect(annotationHistoryShortcut({ key: "z" })).toBeNull();
  });
});
