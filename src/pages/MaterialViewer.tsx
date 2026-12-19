import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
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

  async function deleteAnnotation(annotation: PdfAnnotation) {
    if (!window.confirm(`Delete this ${annotation.kind}?`)) return;
    try {
      await api.del(`/materials/annotations/${annotation.id}`);
      setAnnotations((rows) => rows.filter((row) => row.id !== annotation.id));
      if (editingAnnotation?.id === annotation.id) setEditorOpen(false);
      toast.push("Annotation deleted", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not delete the annotation.",
        "error",
      );
    }
  }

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
    const docId = new URL(href, window.location.origin).pathname.split("/").pop() || "";
    const query = new URLSearchParams({
      doc_id: docId,
      page: String(current),
      title,
    });
    return `/ai-tutor?${query.toString()}`;
  }, [href, current, title]);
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

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/materials"
          className="tap-target flex items-center justify-center rounded-full border border-line text-muted transition hover:bg-elevated hover:text-ink"
          aria-label="Back to course materials"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-dim">
            <FileText className="size-3" aria-hidden="true" /> PDF reader
          </p>
          <h1 className="truncate text-sm font-semibold text-ink">{title}</h1>
        </div>
        <span className="shrink-0 font-mono text-[11px] text-muted">
          {pages ? `${current} / ${pages}` : "—"}
        </span>
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="tap-target flex items-center justify-center rounded-full border border-line text-muted transition hover:bg-elevated hover:text-ink"
          aria-label="Open the original file"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
        <Link
          to={aiHref}
          className="tap-target flex items-center justify-center rounded-full border border-sky/40 bg-sky/10 text-sky transition hover:bg-sky/15"
          aria-label="Ask AI about this page"
          title="Ask AI about this page"
        >
          <Sparkles className="size-4" aria-hidden="true" />
        </Link>
        <a
          href={downloadHref}
          className="tap-target flex items-center justify-center rounded-full border border-line text-muted transition hover:bg-elevated hover:text-ink"
          aria-label="Download this file"
        >
          <Download className="size-4" aria-hidden="true" />
        </a>
      </div>

      {pdf && !annotationsLoading && docId ? (
        <div className="space-y-1.5">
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
          />
          {tool !== "read" && !annotationsLoading ? (
            <p className="px-1 text-[10px] text-dim">
              {tool === "highlight"
                ? "Drag a box over the passage you want to highlight."
                : tool === "note"
                  ? "Tap anywhere on a page to place a note."
                  : tool === "erase"
                    ? "Drag over any highlight, note or drawing to erase it."
                    : "Draw on the page with your finger, pen or mouse."}
            </p>
          ) : null}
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
          <div className="h-full bg-lime transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-[60vh] w-full" />
        </div>
      ) : notPdf ? (
        <Card>
          <EmptyState
            title="This file is not a PDF"
            body="Slides and notes in PowerPoint or Word format open in their own viewer. Download it for offline reading, or open the original."
            action={
              <a href={href} target="_blank" rel="noreferrer">
                <Button>Open file</Button>
              </a>
            }
          />
        </Card>
      ) : error ? (
        <Card>
          <EmptyState
            title="Could not open this PDF"
            body={error}
            action={
              <a href={href} target="_blank" rel="noreferrer">
                <Button variant="secondary">Open the original</Button>
              </a>
            }
          />
        </Card>
      ) : pdf ? (
        <div
          ref={scrollRef}
          data-pdf-scroll
          onScroll={onScroll}
          className="h-[calc(100dvh-12rem)] overflow-auto rounded-2xl border border-line bg-elevated/40 p-2 sm:p-3"
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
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
        annotations={sortAnnotations(annotations)}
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
