import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Highlighter,
  Search,
  Sparkles,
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
  cx,
} from "../components/ui";
import { useToast } from "../context/Toast";
import { confirmDialog } from "../components/controls";
import { ApiError, api } from "../lib/api";
import { shortDate } from "../lib/format";
import type { PdfAnnotation, PdfAnnotationsPayload } from "../lib/types";
import { useApi } from "../lib/useApi";

type AnnotationFilter = "all" | "highlight" | "note" | "draw";

const KIND_CHIP: Record<PdfAnnotation["kind"], string> = {
  highlight: "border-amber/30 bg-amber/10 text-amber",
  note: "border-lime/30 bg-lime/10 text-lime",
  draw: "border-sky/30 bg-sky/10 text-sky",
};

function annotationSnippet(annotation: PdfAnnotation): string {
  if (annotation.body) return annotation.body;
  if (annotation.kind === "draw") return "No note text";
  if (annotation.kind === "note") return "Note";
  return "Highlight only";
}

function StudyLayerCard() {
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-lime">
          <Sparkles className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">
            Build your study layer
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Use Highlight, Note or Draw in the PDF reader. Annotations stay
            private and reopen at the exact page.
          </p>
          <Link
            to="/materials"
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-lime hover:underline"
          >
            Open course materials
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </Card>
  );
}

function SummaryCard({
  counts,
  fileCount,
}: {
  counts: Record<AnnotationFilter, number>;
  fileCount: number;
}) {
  const total = counts.all;
  const share = (value: number) =>
    total > 0 ? `${(value / total) * 100}%` : "0%";
  const rows = [
    {
      label: "Highlights",
      value: counts.highlight,
      dotClass: "bg-amber",
      barClass: "bg-amber",
    },
    {
      label: "Notes",
      value: counts.note,
      dotClass: "bg-lime",
      barClass: "bg-lime",
    },
    {
      label: "Drawings",
      value: counts.draw,
      dotClass: "bg-sky",
      barClass: "bg-sky",
    },
  ];
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-sky">
          <Highlighter className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">
            Annotation summary
          </h2>
          <p className="text-[11px] text-muted">
            Across {fileCount} course file{fileCount === 1 ? "" : "s"}
          </p>
        </div>
      </div>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="font-mono text-3xl font-semibold leading-none text-ink">
          {total}
        </span>
        <span className="text-[11px] text-muted">saved annotations</span>
      </p>
      <div
        className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-elevated"
        role="img"
        aria-label={`Highlights ${counts.highlight}, notes ${counts.note}, drawings ${counts.draw}`}
      >
        {rows.map((row) =>
          row.value > 0 ? (
            <span
              key={row.label}
              className={cx("h-full", row.barClass)}
              style={{ width: share(row.value) }}
            />
          ) : null,
        )}
      </div>
      <div className="mt-3 space-y-1.5">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-2 text-[11px]">
            <span
              aria-hidden="true"
              className={cx("size-2 rounded-full", row.dotClass)}
            />
            <span className="flex-1 text-muted">{row.label}</span>
            <span className="font-mono font-semibold text-ink">
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function AnnotationsPage() {
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<PdfAnnotationsPayload>(
    "/materials/annotations/recent?limit=200",
  );
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<AnnotationFilter>("all");
  const [removed, setRemoved] = useState<Set<number>>(new Set());

  const annotations = (data?.annotations ?? []).filter(
    (annotation) => !removed.has(annotation.id),
  );
  const counts: Record<AnnotationFilter, number> = {
    all: annotations.length,
    highlight: 0,
    note: 0,
    draw: 0,
  };
  for (const annotation of annotations) {
    counts[annotation.kind] += 1;
  }
  const fileCount = new Set(
    annotations.map((annotation) => `${annotation.doc_id}:${annotation.source}`),
  ).size;
  const savedCount = data?.total ?? counts.all;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return annotations.filter((annotation) => {
      if (filter !== "all" && annotation.kind !== filter) return false;
      if (!needle) return true;
      return [
        annotation.title,
        annotation.body,
        annotationKindLabel(annotation.kind),
        `page ${annotation.page}`,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [annotations, query, filter]);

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
    const confirmed = await confirmDialog({
      title: "Delete this annotation?",
      subtitle: `${annotationKindLabel(annotation.kind)} · ${annotation.title}`,
      callout: {
        title: "This cannot be undone.",
        body: "The annotation will be removed from this PDF.",
        tone: "danger",
      },
      icon: Trash2,
      tone: "danger",
      confirmVariant: "danger",
      confirmLabel: "Delete annotation",
    });
    if (!confirmed) return;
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

  const filters: { key: AnnotationFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: counts.all },
    { key: "highlight", label: "Highlights", count: counts.highlight },
    { key: "note", label: "Notes", count: counts.note },
    { key: "draw", label: "Drawings", count: counts.draw },
  ];
  const activeFilterLabel =
    filter === "all"
      ? "annotations"
      : filter === "highlight"
        ? "highlights"
        : filter === "note"
          ? "notes"
          : "drawings";
  const statItems = [
    { label: "Highlights", value: counts.highlight, tone: "text-amber" },
    { label: "Notes", value: counts.note, tone: "text-lime" },
    { label: "Drawings", value: counts.draw, tone: "text-sky" },
  ];

  return (
    <div className="space-y-5">
      <header>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" aria-hidden="true" /> Study
        </Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[30px]">
                Your highlights and notes
              </h1>
              <Badge tone="sky">{savedCount} saved</Badge>
            </div>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
              A private study layer over your course PDFs — open any annotation
              to jump back to its exact page.
            </p>
          </div>
          <Link to="/materials" className="hidden shrink-0 sm:block">
            <Button size="sm" variant="secondary">
              Open course materials{" "}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-3 divide-x divide-line/70 overflow-hidden rounded-2xl border border-line bg-surface lg:hidden">
        {statItems.map((item) => (
          <div key={item.label} className="min-w-0 px-3 py-3">
            <p className="text-[10px] font-medium uppercase tracking-wider text-dim">
              {item.label}
            </p>
            <p
              className={cx(
                "mt-1 font-mono text-xl font-semibold",
                item.tone,
              )}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search notes, highlights, or page numbers…"
            aria-label="Search annotations"
            className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-xs text-ink outline-none placeholder:text-dim focus:border-lime/50"
          />
        </label>
        <div
          role="group"
          aria-label="Filter annotations by type"
          className="flex gap-1.5 overflow-x-auto pb-0.5 lg:shrink-0"
        >
          {filters.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={cx(
                "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-medium transition",
                filter === item.key
                  ? "border-lime/40 bg-lime/10 text-lime"
                  : "border-line text-muted hover:bg-elevated hover:text-ink",
              )}
            >
              {item.label}
              <span className="font-mono text-[10px] opacity-80">
                · {item.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-3">
          {loading && !data ? (
            <div className="space-y-2">
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-36 w-full" />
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
                title={
                  query
                    ? "No matching annotations"
                    : filter !== "all"
                      ? `No ${activeFilterLabel} yet`
                      : "No annotations yet"
                }
                body={
                  query
                    ? "Try a different word from a note, file title or page number."
                    : filter !== "all"
                      ? `You have no saved ${activeFilterLabel}. Switch to All or open a course file to add one.`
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
            groups.map((group) => (
              <Card key={group.key} className="overflow-hidden">
                <div className="flex items-center gap-3 border-b border-line/60 px-4 py-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-sky/20 bg-sky/10 text-sky">
                    <BookOpen className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-medium text-ink">
                      {group.title}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-dim">
                      {group.updated
                        ? `Updated ${shortDate(group.updated)}`
                        : `${group.items.length} saved`}
                    </p>
                  </div>
                  <Badge tone="muted">{group.items.length} saved</Badge>
                </div>
                <div className="divide-y divide-line/60">
                  {group.items.map((annotation) => (
                    <div
                      key={annotation.id}
                      className="flex items-start gap-3 px-4 py-3"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-0.5 w-1 shrink-0 self-stretch rounded-full"
                        style={{ backgroundColor: annotation.color }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-medium text-ink">
                            Page {annotation.page}
                          </span>
                          <span
                            className={cx(
                              "rounded-full border px-1.5 py-0.5 text-[9px] font-medium leading-none",
                              KIND_CHIP[annotation.kind],
                            )}
                          >
                            {annotationKindLabel(annotation.kind)}
                          </span>
                        </p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted">
                          {annotationSnippet(annotation)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Link
                          to={annotationViewerHref(annotation)}
                          className="inline-flex min-h-8 items-center rounded-lg border border-line bg-elevated px-2.5 py-1 text-[11px] font-medium text-sky transition hover:bg-elevated/80"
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
            ))
          )}

          <div className="lg:hidden">
            <StudyLayerCard />
          </div>
        </div>

        <aside className="hidden min-w-0 space-y-3 lg:block">
          <SummaryCard counts={counts} fileCount={fileCount} />
          <StudyLayerCard />
        </aside>
      </div>

      <p className="text-[11px] leading-relaxed text-dim">
        Annotations are stored with your account and stay private to you.
      </p>
    </div>
  );
}
