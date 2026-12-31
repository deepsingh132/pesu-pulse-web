import { BarChart3, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { ApiError, api } from "../lib/api";
import type { IsaGraphPayload } from "../lib/types";
import { Button, Skeleton, cx } from "./ui";

function bucketLabel(label: string): string {
  return label.replace(/\s+to\s+/i, "–");
}

function formatMark(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function IsaClassGraph({
  subjectCode,
  assessment,
  subjectName,
}: {
  subjectCode: string;
  assessment: string;
  subjectName: string;
}) {
  const [data, setData] = useState<IsaGraphPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      subject_code: subjectCode,
      assessment,
    });
    void api
      .get<IsaGraphPayload>(`/results/graph?${params.toString()}`)
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Could not load the class graph right now.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [subjectCode, assessment, reloadKey]);

  if (loading && !data) {
    return (
      <div className="mt-3 rounded-[12px] border border-line/70 bg-elevated/30 p-3">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3 w-20" />
        </div>
        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px]">
          <Skeleton className="h-40 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-2">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-[62px] w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line/70 bg-elevated/30 px-3 py-2.5">
        <p className="text-[11px] text-muted">{error}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setReloadKey((value) => value + 1)}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" /> Retry
        </Button>
      </div>
    );
  }

  if (!data || data.available === false) {
    return (
      <div className="mt-3 rounded-[12px] border border-line/70 bg-elevated/30 px-3 py-2.5">
        <p className="text-[11px] leading-relaxed text-muted">
          {data?.reason ||
            "Class distribution is not available for this subject yet."}
        </p>
      </div>
    );
  }

  const buckets = data.buckets ?? [];
  const maxCount = Math.max(1, ...buckets.map((bucket) => bucket.count));
  const average = data.average ?? 0;
  const yourScore = data.your_score ?? null;
  const maxMarks = data.max_marks ?? null;
  const difference = data.difference ?? null;
  const yourBucket = data.your_bucket ?? null;
  const classSize = data.class_size ?? 0;

  return (
    <div className="mt-3 rounded-[12px] border border-line/70 bg-elevated/30 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sky/10 text-sky">
            <BarChart3 className="size-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold leading-4 text-ink">
              Class distribution · {subjectName}
            </p>
            <p className="text-[10px] leading-[14px] text-dim">
              {assessment} · {classSize} student{classSize === 1 ? "" : "s"} ·
              average {formatMark(average)}
              {maxMarks ? `/${formatMark(maxMarks)}` : ""}
            </p>
          </div>
        </div>
        {data.stale ? (
          <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[9px] text-dim">
            Saved graph
          </span>
        ) : null}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_228px]">
        <div className="rounded-xl border border-line/60 bg-surface/60 p-3">
          {buckets.length ? (
            <>
              <div
                role="img"
                aria-label={`ISA marks distribution for ${subjectName}: ${buckets
                  .map(
                    (bucket) =>
                      `${bucketLabel(bucket.label)}: ${bucket.count} students`,
                  )
                  .join(", ")}`}
                className="flex h-[164px] items-stretch gap-1 sm:gap-1.5"
              >
                {buckets.map((bucket, index) => {
                  const isYours = index === yourBucket;
                  const height =
                    bucket.count > 0
                      ? Math.max(4, (bucket.count / maxCount) * 100)
                      : 2;
                  return (
                    <div
                      key={bucket.label}
                      className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
                    >
                      <span
                        className={cx(
                          "font-mono text-[9px] leading-3 tabular-nums",
                          isYours ? "font-semibold text-lime" : "text-dim",
                        )}
                      >
                        {bucket.count || "0"}
                      </span>
                      <div className="flex h-[112px] w-full items-end justify-center">
                        <div
                          title={`${bucketLabel(bucket.label)}: ${bucket.count} student${bucket.count === 1 ? "" : "s"}`}
                          className={cx(
                            "w-full max-w-[38px] rounded-t-[6px] transition-all",
                            isYours
                              ? "bg-lime shadow-[0_0_18px_rgba(201,245,110,0.22)]"
                              : bucket.count > 0
                                ? "bg-sky/40"
                                : "bg-line/60",
                          )}
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span
                        className={cx(
                          "whitespace-nowrap text-[9px] leading-3",
                          isYours
                            ? "font-semibold text-lime"
                            : "text-dim",
                        )}
                      >
                        {bucketLabel(bucket.label)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[9px] leading-3 text-dim">
                <span>Marks</span>
                {yourBucket != null && buckets[yourBucket] ? (
                  <span className="inline-flex items-center gap-1.5 text-lime">
                    <span className="size-1.5 rounded-full bg-lime" />
                    Your range: {bucketLabel(buckets[yourBucket].label)} (
                    {buckets[yourBucket].count} student
                    {buckets[yourBucket].count === 1 ? "" : "s"})
                  </span>
                ) : null}
              </div>
            </>
          ) : (
            <p className="py-8 text-center text-[11px] text-dim">
              No distribution buckets returned.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <GraphStat
            label="Class average"
            value={`${formatMark(average)}${maxMarks ? ` / ${formatMark(maxMarks)}` : ""}`}
            tone="sky"
          />
          <GraphStat
            label="Your score"
            value={`${formatMark(yourScore)}${maxMarks ? ` / ${formatMark(maxMarks)}` : ""}`}
            tone="lime"
          />
          <GraphStat
            label="Difference"
            value={
              difference == null
                ? "—"
                : `${difference >= 0 ? "+" : "−"}${Math.abs(difference).toFixed(1)}`
            }
            hint={difference == null ? undefined : difference >= 0 ? "above average" : "below average"}
            tone={difference != null && difference >= 0 ? "lime" : "amber"}
          />
          <GraphStat
            label="Highest"
            value={
              maxMarks
                ? `${formatMark(data.highest)} / ${formatMark(maxMarks)}`
                : formatMark(data.highest)
            }
          />
          <GraphStat
            label="Median"
            value={
              maxMarks
                ? `${formatMark(data.median)} / ${formatMark(maxMarks)}`
                : formatMark(data.median)
            }
          />
          <GraphStat
            label="Class rank"
            value={
              data.rank != null && classSize
                ? `#${data.rank} / ${classSize}`
                : "—"
            }
            hint={
              data.rank != null
                ? data.same_score && data.same_score > 1
                  ? `${data.same_score} tied · above ${data.percentile ?? 0}%`
                  : `Above ${data.percentile ?? 0}% of class`
                : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}

function GraphStat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "lime" | "sky" | "amber";
}) {
  return (
    <div className="rounded-xl border border-line/60 bg-elevated/50 px-2.5 py-2">
      <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-dim">
        {label}
      </p>
      <p
        className={cx(
          "mt-0.5 truncate font-mono text-[13px] font-semibold leading-5",
          tone === "lime"
            ? "text-lime"
            : tone === "amber"
              ? "text-amber"
              : "text-ink",
        )}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 truncate text-[9px] leading-3 text-dim">{hint}</p>
      ) : null}
    </div>
  );
}
