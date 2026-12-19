import { Button } from "./ui";

export function AuditPager({
  total,
  offset,
  limit,
  page,
  pages,
  hasPrevious,
  hasMore,
  loading,
  onPrevious,
  onNext,
  itemLabel = "entries",
  emptyLabel = "No audit entries",
}: {
  total: number;
  offset: number;
  limit: number;
  page: number;
  pages: number;
  hasPrevious: boolean;
  hasMore: boolean;
  loading: boolean;
  onPrevious: () => void;
  onNext: () => void;
  itemLabel?: string;
  emptyLabel?: string;
}) {
  const from = total ? offset + 1 : 0;
  const to = total ? Math.min(offset + limit, total) : 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/60 px-5 py-3">
      <p className="text-[11px] leading-5 text-muted" aria-live="polite">
        {total
          ? `Showing ${from}–${to} of ${total} ${itemLabel} · Page ${page} of ${pages}`
          : emptyLabel}
      </p>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={!hasPrevious || loading}
          onClick={onPrevious}
        >
          Previous
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={!hasMore || loading}
          onClick={onNext}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
