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

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search notes and highlights…"
            aria-label="Search annotations"
            className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-xs text-ink outline-none placeholder:text-dim focus:border-lime/50"
          />
        </label>
        <Link to="/materials">
          <Button size="sm" variant="secondary">
            Open materials <ArrowRight className="size-3.5" />
          </Button>
        </Link>
      </div>

      {loading && !data ? (
        <div className="space-y-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : error ? (
        <Card>
          <ErrorState
            title="Could not load annotations"
            body={error}
            onRetry={() => void refetch()}
          />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            title={query ? "No matching annotations" : "No annotations yet"}
            body={
              query
                ? "Try a different word from a note or file title."
                : "Open a PDF in Course materials, then use Highlight, Note or Draw to build your study layer."
            }
            action={
              <Link to="/materials">
                <Button variant="secondary">Open materials</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <Card key={group.key} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-2 border-b border-line/60 px-4 py-3">
                <BookOpen className="size-4 text-sky" aria-hidden="true" />
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                  {group.title}
                </p>
                <Badge tone="muted">
                  {group.items.length} annotation
                  {group.items.length === 1 ? "" : "s"}
                </Badge>
              </div>
              <div className="divide-y divide-line/60">
                {group.items.map((annotation) => (
                  <div
                    key={annotation.id}
                    className="flex items-start gap-3 px-4 py-3"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1 size-3 shrink-0 rounded-full border border-black/10"
                      style={{ backgroundColor: annotation.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-[11px] text-dim">
                        <span className="font-medium text-ink">
                          Page {annotation.page}
                        </span>
                        <span>· {annotationKindLabel(annotation.kind)}</span>
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap text-xs leading-relaxed text-muted">
                        {annotation.body || "Highlight only"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Link
                        to={annotationViewerHref(annotation)}
                        className="rounded-lg border border-line px-2 py-1 text-[10px] text-sky transition hover:bg-elevated"
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        onClick={() => void remove(annotation)}
                        aria-label={`Delete annotation on page ${annotation.page}`}
                        className="tap-target flex items-center justify-center rounded-lg text-dim transition hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
