import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Highlighter,
  Search,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  annotationKindLabel,
  annotationViewerHref,
} from "../components/PdfAnnotations";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
} from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import type { PdfAnnotation, PdfAnnotationsPayload } from "../lib/types";
import { useApi } from "../lib/useApi";

export function AnnotationsPage() {
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<PdfAnnotationsPayload>(
    "/materials/annotations/recent?limit=200",
  );
  const [query, setQuery] = useState("");
  const [removed, setRemoved] = useState<Set<number>>(new Set());

  const annotations = (data?.annotations ?? []).filter(
    (annotation) => !removed.has(annotation.id),
  );
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return annotations;
    return annotations.filter((annotation) =>
      [annotation.title, annotation.body, `page ${annotation.page}`]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [annotations, query]);

  const groups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        title: string;
        items: PdfAnnotation[];
        updated: string | null;
      }
    >();
    for (const annotation of visible) {
      const key = `${annotation.doc_id}:${annotation.source}`;
      const group = map.get(key) ?? {
        key,
        title: annotation.title || "Course file",
        items: [],
        updated: annotation.updated_at,
      };
      group.items.push(annotation);
      if (!group.updated || (annotation.updated_at ?? "") > group.updated) {
        group.updated = annotation.updated_at;
      }
      map.set(key, group);
    }
    const rows = [...map.values()].sort((a, b) =>
      (b.updated ?? "").localeCompare(a.updated ?? ""),
    );
    for (const row of rows) {
      row.items.sort((a, b) => a.page - b.page || a.id - b.id);
    }
    return rows;
  }, [visible]);

  async function remove(annotation: PdfAnnotation) {
    if (!window.confirm("Delete this annotation?")) return;
    setRemoved((current) => new Set(current).add(annotation.id));
    try {
      await api.del(`/materials/annotations/${annotation.id}`);
      toast.push("Annotation deleted", "success");
      await refetch(true);
    } catch (err) {
      setRemoved((current) => {
        const next = new Set(current);
        next.delete(annotation.id);
        return next;
      });
      toast.push(
        err instanceof ApiError ? err.message : "Could not delete the annotation.",
        "error",
      );
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Study
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
              <Highlighter className="size-3.5" /> PDF annotations
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Your highlights and notes
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              A private study layer over your course PDFs. Open any annotation
              to jump back to its exact page.
            </p>
          </div>
          <Badge tone="sky">{data?.total ?? annotations.length} saved</Badge>
        </div>
      </header>

