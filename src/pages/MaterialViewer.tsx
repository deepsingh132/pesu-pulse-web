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

