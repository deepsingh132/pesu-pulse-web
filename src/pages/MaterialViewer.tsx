import {
  ArrowLeft,
  Download,
  ExternalLink,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { PDFDocumentProxy } from "pdfjs-dist";

import {
  ANNOTATION_COLORS,
  AnnotationEditor,
  AnnotationList,
  AnnotationOverlay,
  AnnotationToolbar,
  annotationKindLabel,
  type AnnotationTool,
} from "../components/PdfAnnotations";
import { Button, Card, EmptyState, Skeleton, cx } from "../components/ui";
import { useToast } from "../context/Toast";
import { confirmDialog } from "../components/controls";
import { ApiError, api } from "../lib/api";
import type { PdfAnnotation } from "../lib/types";

type ViewerAnnotation = PdfAnnotation & { clientKey: string };

function cloneAnnotations(rows: ViewerAnnotation[]): ViewerAnnotation[] {
  return rows.map((row) => ({
    ...row,
    rects: (row.rects ?? []).map((rect) => [...rect]),
    points: (row.points ?? []).map((point) => [...point]),
  }));
}

function samePoints(a: number[][], b: number[][]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i]?.length !== b[i]?.length) return false;
    for (let j = 0; j < (a[i]?.length ?? 0); j += 1) {
      if (a[i][j] !== b[i][j]) return false;
    }
  }
  return true;
}

function safeHref(value: string | null): string {
  if (!value || !value.startsWith("/api/materials/file/")) return "";
  return value;
}

export function MaterialViewerPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const href = safeHref(params.get("href"));
  const title = params.get("title") || "Course file";
  const initialPage = Math.max(1, Number(params.get("page")) || 1);
  const docId = useMemo(() => {
    if (!href) return "";
    try {
      return new URL(href, window.location.origin).pathname.split("/").pop() || "";
    } catch {
      return "";
    }
  }, [href]);
  const source = useMemo(() => {
    if (!href) return "slide";
    try {
      return (
        new URL(href, window.location.origin).searchParams.get("source") ||
        "slide"
      );
    } catch {
      return "slide";
    }
  }, [href]);
  const [bookmarkId, setBookmarkId] = useState<number | null>(
    Number(params.get("bookmark")) || null,
  );
  const [annotations, setAnnotationsState] = useState<ViewerAnnotation[]>([]);
  const annotationsRef = useRef<ViewerAnnotation[]>([]);
  const setAnnotations = useCallback(
    (
      updater:
        | ViewerAnnotation[]
        | ((current: ViewerAnnotation[]) => ViewerAnnotation[]),
    ) => {
      const next =
        typeof updater === "function"
          ? updater(annotationsRef.current)
          : updater;
      annotationsRef.current = next;
      setAnnotationsState(next);
    },
    [],
  );
  const undoStackRef = useRef<ViewerAnnotation[][]>([]);
  const redoStackRef = useRef<ViewerAnnotation[][]>([]);
  const pendingMutationsRef = useRef<Set<Promise<void>>>(new Set());
  const historyBusyRef = useRef(false);
  const tempIdRef = useRef(-Date.now());
  const clientKeySeqRef = useRef(0);
  const [historyState, setHistoryState] = useState({
    canUndo: false,
    canRedo: false,
  });
  const [annotationsLoading, setAnnotationsLoading] = useState(false);
  const [tool, setTool] = useState<AnnotationTool>("read");
  const [annotationColor, setAnnotationColor] = useState<string>(
    ANNOTATION_COLORS[0].value,
  );
  const [eraserSize, setEraserSize] = useState(28);
  const [annotationsHidden, setAnnotationsHidden] = useState(false);
  const [annotationFilter, setAnnotationFilter] = useState<
    "all" | "highlight" | "note" | "draw"
  >("all");
  const [listOpen, setListOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingAnnotation, setEditingAnnotation] =
    useState<ViewerAnnotation | null>(null);
  const [draftNote, setDraftNote] = useState<{
    page: number;
    x: number;
    y: number;
  } | null>(null);
  const [editorBody, setEditorBody] = useState("");
  const [editorColor, setEditorColor] = useState<string>(
    ANNOTATION_COLORS[0].value,
  );
  const [savingAnnotation, setSavingAnnotation] = useState(false);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pages, setPages] = useState(0);
  const [current, setCurrent] = useState(initialPage);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notPdf, setNotPdf] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef(new Map<number, HTMLDivElement>());
  const currentRef = useRef(current);
  const pagesRef = useRef(pages);
  const scrollQueued = useRef(false);
  const historyActionRef = useRef<(direction: "undo" | "redo") => Promise<void>>(
    async () => {},
  );

  function nextTempId(): number {
    tempIdRef.current -= 1;
    return tempIdRef.current;
  }

  function nextClientKey(): string {
    clientKeySeqRef.current += 1;
    return `local-${Date.now()}-${clientKeySeqRef.current}`;
  }

  function refreshHistoryState() {
    setHistoryState({
      canUndo: undoStackRef.current.length > 0,
      canRedo: redoStackRef.current.length > 0,
    });
  }

  function trackPending<T>(promise: Promise<T>): Promise<T> {
    const settled = promise.then(
      () => undefined,
      () => undefined,
    );
    pendingMutationsRef.current.add(settled);
    void settled.finally(() => {
      pendingMutationsRef.current.delete(settled);
    });
    return promise;
  }

  function recordHistory(before: ViewerAnnotation[]): ViewerAnnotation[] {
    const entry = cloneAnnotations(before);
    undoStackRef.current.push(entry);
    if (undoStackRef.current.length > 100) undoStackRef.current.shift();
    redoStackRef.current = [];
    refreshHistoryState();
    return entry;
  }

  function discardHistoryEntry(entry: ViewerAnnotation[]) {
    const stack = undoStackRef.current;
    if (stack.length && stack[stack.length - 1] === entry) {
      stack.pop();
      refreshHistoryState();
    }
  }

  const registerPage = useCallback(
    (number: number, node: HTMLDivElement | null) => {
      if (node) pageRefs.current.set(number, node);
      else pageRefs.current.delete(number);
    },
    [],
  );
  currentRef.current = current;
  pagesRef.current = pages;

  useEffect(() => {
    let cancelled = false;
    let pdfDocument: PDFDocumentProxy | null = null;

    async function load() {
      if (!href) {
        setError("This link is missing or invalid.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      setNotPdf(false);
      setPdf(null);
      setPages(0);
      try {
        const response = await fetch(href, { credentials: "include" });
        if (!response.ok) throw new Error(`Could not open the file (${response.status}).`);
        const bytes = await response.arrayBuffer();
        const header = new TextDecoder("latin1").decode(bytes.slice(0, 1024));
        if (!header.includes("%PDF-")) {
          if (!cancelled) {
            setNotPdf(true);
            setLoading(false);
          }
          return;
        }
        const [pdfjs, worker] = await Promise.all([
          import("pdfjs-dist"),
          import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
        ]);
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        pdfDocument = await pdfjs.getDocument({ data: bytes }).promise;
        if (cancelled) return;
        setPdf(pdfDocument);
        setPages(pdfDocument.numPages);
        setCurrent(Math.min(initialPage, pdfDocument.numPages));
        setLoading(false);
      } catch (exc) {
        if (!cancelled) {
          setError(exc instanceof Error ? exc.message : "Could not open this PDF.");
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
      void pdfDocument?.destroy();
    };
  }, [href, initialPage]);

  useEffect(() => {
    if (!docId) return;
    let cancelled = false;
    undoStackRef.current = [];
    redoStackRef.current = [];
    refreshHistoryState();
    setAnnotations([]);
    setAnnotationsLoading(true);
    void api
      .get<{ annotations: PdfAnnotation[] }>(
        `/materials/annotations?doc_id=${encodeURIComponent(docId)}&source=${encodeURIComponent(source)}`,
      )
      .then((result) => {
        if (!cancelled) {
          setAnnotations(
            result.annotations.map((row) => ({
              ...row,
              clientKey: `saved-${row.id}`,
            })),
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAnnotations([]);
          toast.push(
            err instanceof ApiError
              ? err.message
              : "Could not load annotations for this file.",
            "error",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setAnnotationsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [docId, source, toast]);

  useEffect(() => {
    if (bookmarkId || !href) return;
    let cancelled = false;
    void api
      .post<{ id: number }>("/materials/bookmarks", {
        label: title,
        href,
        kind: "file",
        doc_id: docId,
        source,
      })
      .then((saved) => {
        if (cancelled) return;
        setBookmarkId(saved.id);
        const next = new URLSearchParams(params);
        next.set("bookmark", String(saved.id));
        setParams(next, { replace: true });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // `params` is intentionally omitted: setParams above replaces it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookmarkId, href, title]);

  const save = useCallback(
    (page: number, total: number) => {
      if (!bookmarkId || total < 1) return;
      void fetch(`/api/materials/bookmarks/${bookmarkId}`, {
        method: "PATCH",
        credentials: "include",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page, pages: total }),
      }).catch(() => undefined);
    },
    [bookmarkId],
  );

  useEffect(() => {
    if (!pdf || !bookmarkId) return;
    const timer = window.setTimeout(() => save(current, pages), 1200);
    return () => window.clearTimeout(timer);
  }, [current, pages, pdf, bookmarkId, save]);

  useEffect(() => {
    return () => {
      if (bookmarkId && pagesRef.current > 0) {
        save(currentRef.current, pagesRef.current);
      }
    };
  }, [bookmarkId, save]);

  useEffect(() => {
    if (!pdf) return;
    const frame = window.requestAnimationFrame(() => {
      const node = pageRefs.current.get(current);
      const container = scrollRef.current;
      if (node && container) {
        container.scrollTop = Math.max(
          0,
          container.scrollTop +
            node.getBoundingClientRect().top -
            container.getBoundingClientRect().top -
            8,
        );
      }
    });
    return () => window.cancelAnimationFrame(frame);
    // Only jump once, when the document first renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdf]);

  function onScroll() {
    if (scrollQueued.current) return;
    scrollQueued.current = true;
    window.requestAnimationFrame(() => {
      scrollQueued.current = false;
      const container = scrollRef.current;
      if (!container) return;
      const top = container.getBoundingClientRect().top;
      let best = 1;
      let distance = Number.POSITIVE_INFINITY;
      for (const [number, node] of pageRefs.current) {
        const delta = Math.abs(node.getBoundingClientRect().top - top - 12);
        if (delta < distance) {
          distance = delta;
          best = number;
        }
      }
      setCurrent((value) => (value === best ? value : best));
    });
  }

  function sortAnnotations<T extends PdfAnnotation>(rows: T[]): T[] {
    return [...rows].sort((a, b) => a.page - b.page || a.id - b.id);
  }

  function hydrateSnapshot(
    snapshot: ViewerAnnotation[],
    current: ViewerAnnotation[],
  ): ViewerAnnotation[] {
    const currentByKey = new Map(current.map((row) => [row.clientKey, row]));
    return cloneAnnotations(snapshot).map((row) => {
      const existing = currentByKey.get(row.clientKey);
      return { ...row, id: existing ? existing.id : nextTempId() };
    });
  }

  async function reconcileAnnotations(
    current: ViewerAnnotation[],
    target: ViewerAnnotation[],
  ): Promise<ViewerAnnotation[]> {
    const targetKeys = new Set(target.map((row) => row.clientKey));
    const currentByKey = new Map(current.map((row) => [row.clientKey, row]));
    const resultByKey = new Map(
      target.map((row) => [row.clientKey, { ...row }]),
    );

    for (const row of current) {
      if (targetKeys.has(row.clientKey)) continue;
      if (row.id > 0) {
        await api.del(`/materials/annotations/${row.id}`);
      }
    }

    for (const row of target) {
      const existing = currentByKey.get(row.clientKey);
      if (!existing) {
        const saved = await api.post<PdfAnnotation>("/materials/annotations", {
          doc_id: row.doc_id,
          source: row.source,
          title: row.title,
          page: row.page,
          kind: row.kind,
          color: row.color,
          rects: row.rects,
          points: row.points,
          body: row.body,
        });
        const updated: ViewerAnnotation = { ...saved, clientKey: row.clientKey };
        resultByKey.set(row.clientKey, updated);
        setAnnotations((rows) =>
          sortAnnotations(
            rows.map((item) =>
              item.clientKey === row.clientKey ? updated : item,
            ),
          ),
        );
        continue;
      }
      let next: ViewerAnnotation = { ...row, id: existing.id };
      const patch: { color?: string; body?: string } = {};
      if (existing.color !== row.color) patch.color = row.color;
      if (existing.body !== row.body) patch.body = row.body;
      if (Object.keys(patch).length) {
        const saved = await api.patch<PdfAnnotation>(
          `/materials/annotations/${existing.id}`,
          patch,
        );
        next = { ...saved, clientKey: row.clientKey };
        setAnnotations((rows) =>
          sortAnnotations(
            rows.map((item) =>
              item.clientKey === row.clientKey ? next : item,
            ),
          ),
        );
      } else if (
        row.kind === "draw" &&
        !samePoints(existing.points, row.points)
      ) {
        await api.post<{ deleted: number; updated: number }>(
          "/materials/annotations/erase",
          {
            ids: [],
            updates: [{ id: existing.id, points: row.points }],
          },
        );
        next = { ...next, updated_at: new Date().toISOString() };
      }
      resultByKey.set(row.clientKey, next);
    }
    return sortAnnotations(
      target.map((row) => resultByKey.get(row.clientKey) ?? row),
    );
  }

  async function applyHistory(direction: "undo" | "redo") {
    if (historyBusyRef.current) return;
    const pending = [...pendingMutationsRef.current];
    if (pending.length) await Promise.all(pending);
    if (historyBusyRef.current) return;
    const sourceStack = direction === "undo" ? undoStackRef : redoStackRef;
    const targetStack = direction === "undo" ? redoStackRef : undoStackRef;
    const snapshot = sourceStack.current[sourceStack.current.length - 1];
    if (!snapshot) return;
    historyBusyRef.current = true;
    const before = annotationsRef.current;
    const hydrated = hydrateSnapshot(snapshot, before);
    sourceStack.current.pop();
    targetStack.current.push(cloneAnnotations(before));
    refreshHistoryState();
    setAnnotations(hydrated);
    try {
      const finalRows = await reconcileAnnotations(before, hydrated);
      setAnnotations(finalRows);
    } catch (err) {
      setAnnotations(before);
      targetStack.current.pop();
      sourceStack.current.push(snapshot);
      refreshHistoryState();
      toast.push(
        err instanceof ApiError
          ? err.message
          : `Could not ${direction} the annotation change.`,
        "error",
      );
    } finally {
      historyBusyRef.current = false;
    }
  }

  function createAnnotation(input: {
    kind: "highlight" | "draw";
    rects: number[][];
    points: number[][];
    page: number;
  }) {
    if (!docId) return;
    const before = annotationsRef.current;
    const clientKey = nextClientKey();
    const tempId = nextTempId();
    const optimistic: ViewerAnnotation = {
      id: tempId,
      clientKey,
      doc_id: docId,
      source,
      title,
      page: input.page,
      kind: input.kind,
      color: annotationColor,
      rects: input.rects,
      points: input.points,
      body: "",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const entry = recordHistory(before);
    setAnnotations((rows) => sortAnnotations([...rows, optimistic]));
    const task = (async () => {
      try {
        const saved = await api.post<PdfAnnotation>("/materials/annotations", {
          doc_id: docId,
          source,
          title,
          page: input.page,
          kind: input.kind,
          color: annotationColor,
          rects: input.rects,
          points: input.points,
          body: "",
        });
        setAnnotations((rows) =>
          sortAnnotations(
            rows.map((row) =>
              row.clientKey === clientKey
                ? { ...saved, clientKey }
                : row,
            ),
          ),
        );
      } catch (err) {
        setAnnotations((rows) =>
          rows.filter((row) => row.clientKey !== clientKey),
        );
        discardHistoryEntry(entry);
        toast.push(
          err instanceof ApiError ? err.message : "Could not save the annotation.",
          "error",
        );
      }
    })();
    trackPending(task);
  }

  function requestNote(page: number, point: { x: number; y: number }) {
    setEditingAnnotation(null);
    setDraftNote({ page, x: point.x, y: point.y });
    setEditorBody("");
    setEditorColor(annotationColor);
    setEditorOpen(true);
  }

  function openAnnotation(annotation: PdfAnnotation) {
    const row =
      annotationsRef.current.find((item) => item.id === annotation.id) ??
      annotationsRef.current.find(
        (item) =>
          item.clientKey === (annotation as ViewerAnnotation).clientKey,
      ) ?? { ...annotation, clientKey: `saved-${annotation.id}` };
    setDraftNote(null);
    setEditingAnnotation(row);
    setEditorBody(annotation.body);
    setEditorColor(annotation.color);
    setEditorOpen(true);
  }

  async function saveEditor() {
    const body = editorBody.trim();
    if (!body && (editingAnnotation?.kind === "note" || draftNote)) return;
    if (editingAnnotation) {
      const targetKey = editingAnnotation.clientKey;
      const before = annotationsRef.current;
      setSavingAnnotation(true);
      try {
        const saved = await api.patch<PdfAnnotation>(
          `/materials/annotations/${editingAnnotation.id}`,
          { body, color: editorColor },
        );
        recordHistory(before);
        setAnnotations((rows) =>
          sortAnnotations(
            rows.map((row) =>
              row.clientKey === targetKey
                ? { ...saved, clientKey: targetKey }
                : row,
            ),
          ),
        );
        setEditorOpen(false);
        toast.push("Annotation updated", "success");
      } catch (err) {
        toast.push(
          err instanceof ApiError ? err.message : "Could not update the annotation.",
          "error",
        );
      } finally {
        setSavingAnnotation(false);
      }
      return;
    }
    if (!draftNote) return;
    const noteDraft = draftNote;
    const noteColor = editorColor;
    const before = annotationsRef.current;
    const clientKey = nextClientKey();
    const tempId = nextTempId();
    const optimistic: ViewerAnnotation = {
      id: tempId,
      clientKey,
      doc_id: docId,
      source,
      title,
      page: noteDraft.page,
      kind: "note",
      color: noteColor,
      rects: [],
      points: [[noteDraft.x, noteDraft.y]],
      body,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const entry = recordHistory(before);
    setAnnotations((rows) => sortAnnotations([...rows, optimistic]));
    setSavingAnnotation(true);
    try {
      const saved = await api.post<PdfAnnotation>("/materials/annotations", {
        doc_id: docId,
        source,
        title,
        page: noteDraft.page,
        kind: "note",
        color: noteColor,
        rects: [],
        points: [[noteDraft.x, noteDraft.y]],
        body,
      });
      setAnnotations((rows) =>
        sortAnnotations(
          rows.map((row) =>
            row.clientKey === clientKey ? { ...saved, clientKey } : row,
          ),
        ),
      );
      setEditorOpen(false);
      setDraftNote(null);
      toast.push("Note saved", "success");
    } catch (err) {
      setAnnotations((rows) => rows.filter((row) => row.clientKey !== clientKey));
      discardHistoryEntry(entry);
      toast.push(
        err instanceof ApiError ? err.message : "Could not save the note.",
        "error",
      );
    } finally {
      setSavingAnnotation(false);
    }
  }

  function applyEraseGeometry(input: {
    deletedIds: number[];
    updates: { id: number; points: number[][] }[];
  }) {
    const deletedIds = new Set(input.deletedIds);
    const updates = new Map(
      input.updates.map((update) => [update.id, update.points]),
    );
    if (!deletedIds.size && !updates.size) return;
    const changedIds = new Set([...deletedIds, ...updates.keys()]);
    const beforeAll = annotationsRef.current;
    const beforeChanged = beforeAll.filter((row) => changedIds.has(row.id));
    const changedKeys = new Set(beforeChanged.map((row) => row.clientKey));
    const entry = recordHistory(beforeAll);
    setAnnotations((current) =>
      sortAnnotations(
        current
          .filter((row) => !deletedIds.has(row.id))
          .map((row) => {
            const points = updates.get(row.id);
            return points
              ? { ...row, points, updated_at: new Date().toISOString() }
              : row;
          }),
      ),
    );
    const task = (async () => {
      try {
        await api.post<{ deleted: number; updated: number }>(
          "/materials/annotations/erase",
          {
            ids: [...deletedIds],
            updates: input.updates,
          },
        );
        const count = deletedIds.size + updates.size;
        toast.push(
          count === 1 ? "Erased" : `${count} marks erased`,
          "success",
        );
      } catch (err) {
        setAnnotations((current) =>
          sortAnnotations([
            ...current.filter((row) => !changedKeys.has(row.clientKey)),
            ...cloneAnnotations(beforeChanged),
          ]),
        );
        discardHistoryEntry(entry);
        toast.push(
          err instanceof ApiError ? err.message : "Could not erase those marks.",
          "error",
        );
      }
    })();
    trackPending(task);
  }

  function deleteAnnotation(annotation: PdfAnnotation) {
    void (async () => {
      const confirmed = await confirmDialog({
        title: `Delete this ${annotation.kind}?`,
        callout: {
          title: "This removes the annotation from the document.",
          body: "You can undo or redo annotation changes with Ctrl+Z and Ctrl+Y.",
          tone: "danger",
        },
        tone: "danger",
        confirmVariant: "danger",
        confirmLabel: `Delete ${annotation.kind}`,
      });
      if (!confirmed) return;
      const row = annotationsRef.current.find(
        (item) => item.id === annotation.id,
      );
      if (!row) return;
      const before = annotationsRef.current;
      const task = (async () => {
        try {
          await api.del(`/materials/annotations/${row.id}`);
          recordHistory(before);
          setAnnotations((rows) =>
            rows.filter((item) => item.clientKey !== row.clientKey),
          );
          if (editingAnnotation?.id === row.id) setEditorOpen(false);
          toast.push("Annotation deleted", "success");
        } catch (err) {
          toast.push(
            err instanceof ApiError ? err.message : "Could not delete the annotation.",
            "error",
          );
        }
      })();
      trackPending(task);
    })();
  }

  historyActionRef.current = applyHistory;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (editorOpen || listOpen || savingAnnotation) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      const isUndo = key === "z" && !event.shiftKey;
      const isRedo =
        (key === "y" && !event.shiftKey) || (key === "z" && event.shiftKey);
      if (!isUndo && !isRedo) return;
      event.preventDefault();
      void historyActionRef.current(isUndo ? "undo" : "redo");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editorOpen, listOpen, savingAnnotation]);

  function goToPage(page: number) {
    setCurrent(page);
    window.requestAnimationFrame(() => {
      const node = pageRefs.current.get(page);
      const container = scrollRef.current;
      if (!node || !container) return;
      container.scrollTo({
        top:
          container.scrollTop +
          node.getBoundingClientRect().top -
          container.getBoundingClientRect().top -
          8,
        behavior: "smooth",
      });
    });
  }

  const progress = pages ? Math.min(100, (current / pages) * 100) : 0;
  const aiHref = useMemo(() => {
    if (!href) return "/ai-tutor";
    const hrefUrl = new URL(href, window.location.origin);
    const docId = hrefUrl.pathname.split("/").pop() || "";
    const query = new URLSearchParams({
      doc_id: docId,
      page: String(current),
      source,
      title,
    });
    for (const key of ["subject_id", "subject_code", "subject_title"]) {
      const value = hrefUrl.searchParams.get(key);
      if (value) query.set(key, value);
    }
    return `/ai-tutor?${query.toString()}`;
  }, [href, current, source, title]);
  const downloadHref = useMemo(() => {
    if (!href) return "";
    return `${href}${href.includes("?") ? "&" : "?"}download=1`;
  }, [href]);

  if (!href) {
    return (
      <Card>
        <EmptyState
          title="File link missing"
          body="Open the file from Course materials instead."
          action={
            <Link to="/materials">
              <Button variant="secondary">Back to materials</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const sortedAnnotations = sortAnnotations(annotations);
  const filterCounts = {
    all: sortedAnnotations.length,
    highlight: sortedAnnotations.filter((row) => row.kind === "highlight").length,
    note: sortedAnnotations.filter((row) => row.kind === "note").length,
    draw: sortedAnnotations.filter((row) => row.kind === "draw").length,
  };
  const filteredAnnotations =
    annotationFilter === "all"
      ? sortedAnnotations
      : sortedAnnotations.filter((row) => row.kind === annotationFilter);

  const annotationsPanel = (
    <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold leading-5 text-ink">
            Annotations
          </h2>
          <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] font-medium leading-[14px] text-muted">
            {annotations.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => requestNote(current, { x: 0.5, y: 0.5 })}
          className="flex size-7 items-center justify-center rounded-lg border border-line bg-elevated text-muted transition hover:text-ink"
          aria-label="Add note on this page"
          data-tooltip="Add note on this page"
        >
          +
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 pb-3">
        {(
          [
            ["all", "All", filterCounts.all],
            ["highlight", "Highlights", filterCounts.highlight],
            ["note", "Notes", filterCounts.note],
            ["draw", "Drawings", filterCounts.draw],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            aria-pressed={annotationFilter === key}
            onClick={() => setAnnotationFilter(key)}
            className={cx(
              "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-[14px] transition",
              annotationFilter === key
                ? "border-lime/30 bg-lime/10 text-lime"
                : "border-line bg-elevated/50 text-muted hover:text-ink",
            )}
          >
            {label} · {count}
          </button>
        ))}
      </div>
      <div className="max-h-[420px] divide-y divide-line/60 overflow-y-auto border-t border-line">
        {annotationFilter !== "all" && filteredAnnotations.length === 0 ? (
          <p className="px-4 py-5 text-center text-[10px] text-dim">
            No {annotationKindLabel(annotationFilter).toLowerCase()} annotations
            yet.
          </p>
        ) : sortedAnnotations.length === 0 ? (
          <p className="px-4 py-5 text-center text-[10px] leading-4 text-dim">
            Nothing yet. Pick Highlight, Note or Draw on the page to mark it up.
          </p>
        ) : (
          filteredAnnotations.slice(0, 8).map((annotation) => (
            <button
              key={annotation.id}
              type="button"
              onClick={() => goToPage(annotation.page)}
              className="flex w-full gap-2.5 px-4 py-2.5 text-left transition hover:bg-elevated/40"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 h-7 w-1 shrink-0 rounded-full"
                style={{ backgroundColor: annotation.color }}
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="text-[10px] font-semibold leading-[14px] text-ink">
                    Page {annotation.page}
                  </span>
                  <span className="rounded-full bg-elevated px-1.5 py-0.5 text-[8px] font-medium leading-3 text-muted">
                    {annotationKindLabel(annotation.kind)}
                  </span>
                </span>
                <span className="mt-0.5 line-clamp-2 block text-[10px] leading-[14px] text-muted">
                  {annotation.body || "No note text"}
                </span>
              </span>
            </button>
          ))
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[10px] leading-[14px] text-dim">
        <span>
          Showing {Math.min(filteredAnnotations.length, 8)} of{" "}
          {sortedAnnotations.length}
        </span>
        <button
          type="button"
          onClick={() => setListOpen(true)}
          className="font-semibold text-sky hover:underline"
        >
          View all →
        </button>
      </div>
    </section>
  );

  return (
    <div className="space-y-3">
      <header className="flex items-start gap-2.5">
        <Link
          to="/materials"
          className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-muted transition hover:bg-elevated hover:text-ink"
          aria-label="Back to course materials"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="min-w-0 truncate text-[18px] font-semibold leading-6 tracking-[-0.01em] text-ink sm:text-[22px] sm:leading-7">
              {title}
            </h1>
            <span className="rounded-full bg-elevated px-2 py-0.5 text-[9px] font-semibold uppercase leading-3 tracking-[0.06em] text-muted">
              PDF
            </span>
          </div>
          <p className="mt-0.5 truncate text-[10px] leading-[14px] text-dim sm:text-[11px]">
            {pages
              ? `${pages} page${pages === 1 ? "" : "s"} · Page ${current} of ${pages}`
              : "Course material · PDF"}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 sm:hidden">
            <Link
              to={aiHref}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-sky/30 bg-sky/10 px-2.5 text-[11px] font-semibold leading-4 text-sky"
            >
              <Sparkles className="size-3.5" aria-hidden="true" /> Ask AI about
              page
            </Link>
            <a
              href={downloadHref}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-elevated px-2.5 text-[11px] font-semibold leading-4 text-ink"
              aria-label="Download this file"
            >
              <Download className="size-3.5" aria-hidden="true" /> Download
            </a>
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="flex size-8 items-center justify-center rounded-[10px] border border-line bg-elevated text-muted"
              aria-label="Open the original file"
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[10px] leading-[14px] text-muted">
            {pages ? `${current} / ${pages}` : "—"}
          </span>
          <Link
            to={aiHref}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-sky/30 bg-sky/10 px-3 text-[11px] font-semibold leading-4 text-sky transition hover:bg-sky/15"
          >
            <Sparkles className="size-3.5" aria-hidden="true" /> Ask AI about
            page
          </Link>
          <a
            href={downloadHref}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-elevated px-3 text-[11px] font-semibold leading-4 text-ink transition hover:bg-hover"
            aria-label="Download this file"
          >
            <Download className="size-3.5" aria-hidden="true" /> Download
          </a>
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="flex size-9 items-center justify-center rounded-[10px] border border-line bg-elevated text-muted transition hover:text-ink"
            aria-label="Open the original file"
          >
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_316px]">
        <div className="min-w-0 space-y-3">
          {pdf && !annotationsLoading && docId ? (
            <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
              <AnnotationToolbar
                tool={tool}
                onTool={(next) => {
                  if (next !== "read") setAnnotationsHidden(false);
                  setTool(next);
                }}
                color={annotationColor}
                onColor={setAnnotationColor}
                count={annotations.length}
                hidden={annotationsHidden}
                eraserSize={eraserSize}
                onEraserSize={setEraserSize}
                onToggleHidden={() => {
                  setAnnotationsHidden((hidden) => !hidden);
                  setTool("read");
                }}
                onOpenList={() => setListOpen(true)}
                canUndo={historyState.canUndo}
                canRedo={historyState.canRedo}
                onUndo={() => void applyHistory("undo")}
                onRedo={() => void applyHistory("redo")}
              />
              <p
                className={cx(
                  "border-b border-line/60 px-3 py-2 text-[10px] leading-[14px]",
                  tool === "erase"
                    ? "bg-danger/[0.06] text-danger"
                    : tool !== "read"
                      ? "bg-lime/[0.06] text-lime"
                      : "text-dim",
                )}
              >
                {tool === "highlight"
                  ? "Highlight mode — drag over the passage to highlight it."
                  : tool === "note"
                    ? "Note mode — tap anywhere on a page to place a note."
                    : tool === "draw"
                      ? "Draw mode — draw on the page with your finger, pen or mouse."
                      : tool === "erase"
                        ? "Erase mode — drag over any highlight, note or drawing to remove it."
                        : annotationsHidden
                          ? "Annotations are hidden on this page."
                          : "Read mode — scroll and open any annotation."}
              </p>
              <div className="flex items-center justify-between gap-2 px-4 py-2 font-mono text-[10px] leading-[14px] text-dim">
                <span>
                  Page {current} of {pages || "—"}
                </span>
                <span>{Math.round(progress)}% read</span>
              </div>
            </div>
          ) : null}

          {pages ? (
            <div
              className="h-1 overflow-hidden rounded-full bg-line"
              role="progressbar"
              aria-label="Reading progress"
              aria-valuemin={0}
              aria-valuemax={pages}
              aria-valuenow={current}
            >
              <div
                className="h-full bg-lime transition-[width]"
                style={{ width: `${progress}%` }}
              />
            </div>
          ) : null}

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-[60vh] w-full rounded-[14px]" />
            </div>
          ) : notPdf ? (
            <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
              <EmptyState
                title="This file is not a PDF"
                body="Slides and notes in PowerPoint or Word format open in their own viewer. Download it for offline reading, or open the original."
                action={
                  <a href={href} target="_blank" rel="noreferrer">
                    <Button>Open file</Button>
                  </a>
                }
              />
            </div>
          ) : error ? (
            <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
              <EmptyState
                title="Could not open this PDF"
                body={error}
                action={
                  <a href={href} target="_blank" rel="noreferrer">
                    <Button variant="secondary">Open the original</Button>
                  </a>
                }
              />
            </div>
          ) : pdf ? (
            <div
              ref={scrollRef}
              data-pdf-scroll
              onScroll={onScroll}
              tabIndex={0}
              aria-label="PDF pages"
              className="h-[calc(100dvh-18rem)] overflow-auto rounded-[14px] border border-line bg-elevated/40 p-3 sm:p-4"
            >
              <div className="mx-auto flex max-w-3xl flex-col gap-4">
                {Array.from({ length: pages }, (_, index) => {
                  const number = index + 1;
                  return (
                    <PdfPage
                      key={number}
                      pdf={pdf}
                      number={number}
                      register={registerPage}
                      annotations={annotations}
                      tool={tool}
                      color={annotationColor}
                      hidden={annotationsHidden}
                      eraserSize={eraserSize}
                      onCreate={(input) =>
                        void createAnnotation({ ...input, page: number })
                      }
                      onErase={(input) => void applyEraseGeometry(input)}
                      onRequestNote={requestNote}
                      onOpen={openAnnotation}
                    />
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        <div className="min-w-0 lg:sticky lg:top-4">{annotationsPanel}</div>
      </div>

      <p className="text-[10px] leading-[14px] text-dim">
        PDFs stream on demand. Annotations sync privately to your account. Use
        Ctrl+Z to undo and Ctrl+Y to redo annotation changes.
      </p>

      <AnnotationEditor
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setDraftNote(null);
        }}
        annotation={editingAnnotation}
        draftPage={draftNote?.page ?? null}
        body={editorBody}
        onBody={setEditorBody}
        color={editorColor}
        onColor={setEditorColor}
        saving={savingAnnotation}
        onSave={() => void saveEditor()}
        onDelete={() => {
          if (editingAnnotation) void deleteAnnotation(editingAnnotation);
        }}
      />
      <AnnotationList
        open={listOpen}
        onClose={() => setListOpen(false)}
        annotations={sortedAnnotations}
        currentPage={current}
        onAddNote={(page) => {
          setListOpen(false);
          window.setTimeout(() => requestNote(page, { x: 0.5, y: 0.5 }), 120);
        }}
        onJump={(annotation) => {
          setListOpen(false);
          goToPage(annotation.page);
        }}
        onEdit={(annotation) => {
          setListOpen(false);
          goToPage(annotation.page);
          window.setTimeout(() => openAnnotation(annotation), 120);
        }}
        onDelete={(annotation) => void deleteAnnotation(annotation)}
      />
    </div>
  );

}

function PdfPage({
  pdf,
  number,
  register,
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
  pdf: PDFDocumentProxy;
  number: number;
  register: (number: number, node: HTMLDivElement | null) => void;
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
  onRequestNote: (page: number, point: { x: number; y: number }) => void;
  onOpen: (annotation: PdfAnnotation) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(number <= 2);
  const [ratio, setRatio] = useState(1.414);

  useEffect(() => {
    const node = wrap.current;
    if (!node || visible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { root: node.closest("[data-pdf-scroll]"), rootMargin: "700px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    void pdf.getPage(number).then((page) => {
      if (cancelled) return;
      const unscaled = page.getViewport({ scale: 1 });
      setRatio(unscaled.height / unscaled.width);
      const target = wrap.current;
      if (!target) return;
      const width = Math.max(280, target.clientWidth || 700);
      const viewport = page.getViewport({ scale: width / unscaled.width });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const output = canvas.current;
      if (!output) return;
      output.width = Math.floor(viewport.width * dpr);
      output.height = Math.floor(viewport.height * dpr);
      output.style.width = `${viewport.width}px`;
      output.style.height = `${viewport.height}px`;
      const context = output.getContext("2d");
      if (!context) return;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      task = page.render({ canvasContext: context, viewport });
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, number, visible]);

  return (
    <div
      ref={(node) => {
        wrap.current = node;
        register(number, node);
      }}
      data-pdf-page={number}
      className="relative w-full overflow-hidden rounded-lg border border-line/70 bg-white shadow-sm"
      style={{ aspectRatio: `1 / ${ratio}` }}
    >
      <span className="pointer-events-none absolute right-2 top-2 z-40 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[9px] text-white">
        {number}
      </span>
      {visible ? (
        <>
          <canvas ref={canvas} className="block h-full w-full" aria-label={`Page ${number}`} />
          <AnnotationOverlay
            page={number}
            annotations={annotations}
            tool={tool}
            color={color}
            hidden={hidden}
            eraserSize={eraserSize}
            onCreate={onCreate}
            onErase={onErase}
            onRequestNote={onRequestNote}
            onOpen={onOpen}
          />
        </>
      ) : (
        <div className="grid h-full w-full place-items-center text-[11px] text-dim">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
