import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  Loader2,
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
  type AnnotationTool,
} from "../components/PdfAnnotations";
import { Button, Card, EmptyState, Skeleton } from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import type { PdfAnnotation } from "../lib/types";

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
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [annotationsLoading, setAnnotationsLoading] = useState(false);
  const [tool, setTool] = useState<AnnotationTool>("read");
  const [annotationColor, setAnnotationColor] = useState<string>(
    ANNOTATION_COLORS[0].value,
  );
  const [eraserSize, setEraserSize] = useState(28);
  const [annotationsHidden, setAnnotationsHidden] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingAnnotation, setEditingAnnotation] =
    useState<PdfAnnotation | null>(null);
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
    setAnnotations([]);
    setAnnotationsLoading(true);
    void api
      .get<{ annotations: PdfAnnotation[] }>(
        `/materials/annotations?doc_id=${encodeURIComponent(docId)}&source=${encodeURIComponent(source)}`,
      )
      .then((result) => {
        if (!cancelled) setAnnotations(result.annotations);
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

  function sortAnnotations(rows: PdfAnnotation[]): PdfAnnotation[] {
    return [...rows].sort((a, b) => a.page - b.page || a.id - b.id);
  }

  async function createAnnotation(input: {
    kind: "highlight" | "draw";
    rects: number[][];
    points: number[][];
    page: number;
  }) {
    if (!docId) return;
    const tempId = -Date.now();
    const optimistic: PdfAnnotation = {
      id: tempId,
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
    setAnnotations((rows) => sortAnnotations([...rows, optimistic]));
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
        sortAnnotations(rows.map((row) => (row.id === tempId ? saved : row))),
      );
    } catch (err) {
      setAnnotations((rows) => rows.filter((row) => row.id !== tempId));
      toast.push(
        err instanceof ApiError ? err.message : "Could not save the annotation.",
        "error",
      );
    }
  }

  function requestNote(page: number, point: { x: number; y: number }) {
    setEditingAnnotation(null);
    setDraftNote({ page, x: point.x, y: point.y });
    setEditorBody("");
    setEditorColor(annotationColor);
    setEditorOpen(true);
  }

  function openAnnotation(annotation: PdfAnnotation) {
    setDraftNote(null);
    setEditingAnnotation(annotation);
    setEditorBody(annotation.body);
    setEditorColor(annotation.color);
    setEditorOpen(true);
  }

  async function saveEditor() {
    const body = editorBody.trim();
    if (!body && (editingAnnotation?.kind === "note" || draftNote)) return;
    if (editingAnnotation) {
      setSavingAnnotation(true);
      try {
        const saved = await api.patch<PdfAnnotation>(
          `/materials/annotations/${editingAnnotation.id}`,
          { body, color: editorColor },
        );
        setAnnotations((rows) =>
          sortAnnotations(
            rows.map((row) => (row.id === saved.id ? saved : row)),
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
    const tempId = -Date.now();
    const optimistic: PdfAnnotation = {
      id: tempId,
      doc_id: docId,
      source,
      title,
      page: draftNote.page,
      kind: "note",
      color: editorColor,
      rects: [],
      points: [[draftNote.x, draftNote.y]],
      body,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setAnnotations((rows) => sortAnnotations([...rows, optimistic]));
    setSavingAnnotation(true);
    try {
      const saved = await api.post<PdfAnnotation>("/materials/annotations", {
        doc_id: docId,
        source,
        title,
        page: draftNote.page,
        kind: "note",
        color: editorColor,
        rects: [],
        points: [[draftNote.x, draftNote.y]],
        body,
      });
      setAnnotations((rows) =>
        sortAnnotations(rows.map((row) => (row.id === tempId ? saved : row))),
      );
      setEditorOpen(false);
      setDraftNote(null);
      toast.push("Note saved", "success");
    } catch (err) {
      setAnnotations((rows) => rows.filter((row) => row.id !== tempId));
      toast.push(
        err instanceof ApiError ? err.message : "Could not save the note.",
        "error",
      );
    } finally {
      setSavingAnnotation(false);
    }
  }

  async function applyEraseGeometry(input: {
    deletedIds: number[];
    updates: { id: number; points: number[][] }[];
  }) {
    const deletedIds = new Set(input.deletedIds);
    const updates = new Map(
      input.updates.map((update) => [update.id, update.points]),
    );
    if (!deletedIds.size && !updates.size) return;
    const changedIds = new Set([...deletedIds, ...updates.keys()]);
    const before = annotations.filter((row) => changedIds.has(row.id));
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
          ...current.filter((row) => !changedIds.has(row.id)),
          ...before,
        ]),
      );
      toast.push(
        err instanceof ApiError ? err.message : "Could not erase those marks.",
        "error",
      );
    }
  }

