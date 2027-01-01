import { useEffect, useId, useState } from "react";
import { Award, GraduationCap, Sparkles, Users } from "lucide-react";

import { cx } from "./ui";
import {
  CNR_MIN_SGPA,
  DISTINCTION_MIN_SGPA,
  MCA_BATCH_SIZE,
  MRD_MIN_SGPA,
  courseIdentity,
  parseBatchSize,
  predictScholarship,
  scholarshipBatchStorageKey,
} from "../lib/scholarship";

function formatGap(value: number): string {
  return value.toFixed(2);
}

function initialBatchInput(storageKey: string, isMca: boolean): string {
  if (typeof window === "undefined") {
    return isMca ? String(MCA_BATCH_SIZE) : "";
  }
  try {
    const stored = parseBatchSize(window.localStorage.getItem(storageKey));
    if (stored != null) return String(stored);
  } catch {
    // Ignore unavailable storage and fall back to the course preset.
  }
  return isMca ? String(MCA_BATCH_SIZE) : "";
}

export function ScholarshipPrediction({
  program,
  branch,
  sgpa,
}: {
  program?: string | null;
  branch?: string | null;
  sgpa: number;
}) {
  const batchInputId = useId();
  const batchHelpId = useId();
  const course = courseIdentity(program, branch);
  const storageKey = scholarshipBatchStorageKey(course.key);
  const [batchInput, setBatchInput] = useState(() =>
    initialBatchInput(storageKey, course.isMca),
  );

  useEffect(() => {
    setBatchInput(initialBatchInput(storageKey, course.isMca));
  }, [storageKey, course.isMca]);

  if (!Number.isFinite(sgpa) || sgpa <= 0) return null;

  const parsedBatchSize = parseBatchSize(batchInput);
  const batchInvalid = batchInput.trim() !== "" && parsedBatchSize == null;
  const prediction = predictScholarship(sgpa, {
    program,
    branch,
    batchSize: batchInvalid ? null : batchInput,
  });
  const { band, seats, batchSize } = prediction;
  const isMrd = band === "mrd";
  const isCnr = band === "cnr";
  const isDistinction = band === "distinction";

  function handleBatchChange(raw: string) {
    const next = raw.replace(/[^\d]/g, "").slice(0, 6);
    setBatchInput(next);
    try {
      if (parseBatchSize(next) != null) {
        window.localStorage.setItem(storageKey, next);
      } else {
        window.localStorage.removeItem(storageKey);
      }
    } catch {
      // Storage is optional; the input still works for this visit.
    }
  }

  const title = isMrd
    ? "Prof. MRD Scholarship"
    : isCnr
      ? "Prof. CNR Rao Scholarship"
      : isDistinction
        ? "Distinction Award"
        : "No award projected";
  const subtitle = isMrd
    ? "Top 5% range · 50% tuition fee refund + merit certificate"
    : isCnr
      ? "Next 20% range · 40% tuition fee refund + merit certificate"
      : isDistinction
        ? "7.75+ SGPA · ₹3,000 award + merit certificate"
        : `Projected SGPA is ${formatGap(prediction.gap)} below the 7.75 Distinction Award benchmark`;

  const batchSummary =
    batchSize != null
      ? `${prediction.courseLabel} batch of ${batchSize}`
      : `${prediction.courseLabel} batch`;
  const batchHelp = batchInvalid
    ? "Enter a whole number between 1 and 100,000."
    : batchSize == null
      ? `Enter your course batch strength to calculate MRD / CNR Rao seat bands for ${prediction.courseLabel}.`
      : prediction.batchSource === "preset"
        ? `MCA preset · ${batchSize} students. Change it if your batch strength differs.`
        : batchSize === MCA_BATCH_SIZE && course.isMca
          ? `Using the MCA preset of ${MCA_BATCH_SIZE} students.`
          : `Using ${batchSize} students for ${prediction.courseLabel}.`;

  const detail =
    batchSize != null && seats
      ? isMrd
        ? `Projected SGPA ${sgpa.toFixed(2)} clears the ${MRD_MIN_SGPA.toFixed(2)} MRD benchmark. In your ${batchSummary}, top 5% = ${seats.mrdSeats} seats (ranks ${seats.mrdRankStart}–${seats.mrdRankEnd}). It is also above the 7.75 Distinction Award benchmark.`
        : isCnr
          ? `Projected SGPA ${sgpa.toFixed(2)} clears the ${CNR_MIN_SGPA.toFixed(2)} CNR Rao benchmark. Next 20% = ${seats.cnrSeats} seats (ranks ${seats.cnrRankStart}–${seats.cnrRankEnd}); ${formatGap(prediction.gap)} more SGPA reaches the ${MRD_MIN_SGPA.toFixed(2)} MRD benchmark.`
          : isDistinction
            ? `Projected SGPA ${sgpa.toFixed(2)} clears the ${DISTINCTION_MIN_SGPA.toFixed(2)} Distinction Award benchmark (₹3,000 + merit certificate). Gain +${formatGap(prediction.gap)} SGPA to reach the ${CNR_MIN_SGPA.toFixed(2)} CNR Rao benchmark (${seats.cnrSeats} seats in your ${batchSummary}).`
            : `Projected SGPA ${sgpa.toFixed(2)} needs +${formatGap(prediction.gap)} to reach the ${DISTINCTION_MIN_SGPA.toFixed(2)} Distinction Award benchmark. Top 25% of ${batchSize} = ${seats.top25Seats} seats in total.`
      : isMrd
        ? `Projected SGPA ${sgpa.toFixed(2)} clears the ${MRD_MIN_SGPA.toFixed(2)} MRD benchmark. Enter your course batch size above to see the top 5% seat range for your batch. It is also above the 7.75 Distinction Award benchmark.`
        : isCnr
          ? `Projected SGPA ${sgpa.toFixed(2)} clears the ${CNR_MIN_SGPA.toFixed(2)} CNR Rao benchmark; ${formatGap(prediction.gap)} more SGPA reaches the ${MRD_MIN_SGPA.toFixed(2)} MRD benchmark. Enter your course batch size above to see the next 20% seat range for your batch.`
          : isDistinction
            ? `Projected SGPA ${sgpa.toFixed(2)} clears the ${DISTINCTION_MIN_SGPA.toFixed(2)} Distinction Award benchmark (₹3,000 + merit certificate). Gain +${formatGap(prediction.gap)} SGPA to reach the ${CNR_MIN_SGPA.toFixed(2)} CNR Rao benchmark. Enter your course batch size above to see MRD / CNR Rao seat ranges for your course.`
            : `Projected SGPA ${sgpa.toFixed(2)} needs +${formatGap(prediction.gap)} to reach the ${DISTINCTION_MIN_SGPA.toFixed(2)} Distinction Award benchmark. Enter your course batch size above to see MRD / CNR Rao seat ranges for your course.`;

  const icon = isMrd ? (
    <Award className="size-5" aria-hidden="true" />
  ) : isCnr ? (
    <GraduationCap className="size-5" aria-hidden="true" />
  ) : (
    <Sparkles className="size-5" aria-hidden="true" />
  );

  return (
    <section
      aria-label="Scholarship prediction"
      className={cx(
        "overflow-hidden rounded-[16px] border p-4 sm:p-5",
        isMrd
          ? "border-lime/40 bg-lime/[0.07]"
          : isCnr
            ? "border-sky/40 bg-sky/[0.07]"
            : isDistinction
              ? "border-amber/40 bg-amber/[0.07]"
              : "border-line bg-surface",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cx(
              "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-[12px] border",
              isMrd
                ? "border-lime/30 bg-lime/15 text-lime"
                : isCnr
                  ? "border-sky/30 bg-sky/15 text-sky"
                  : isDistinction
                    ? "border-amber/30 bg-amber/15 text-amber"
                    : "border-line bg-elevated text-muted",
            )}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <p
              className={cx(
                "text-[9px] font-semibold uppercase leading-3 tracking-[0.14em]",
                isMrd
                  ? "text-lime"
                  : isCnr
                    ? "text-sky"
                    : isDistinction
                      ? "text-amber"
                      : "text-dim",
              )}
            >
              Scholarship prediction · {prediction.courseLabel}
              {batchSize != null ? ` · batch ${batchSize}` : ""}
            </p>
            <h2
              className={cx(
                "mt-1 text-[24px] font-bold leading-[1.08] tracking-[-0.02em] sm:text-[30px]",
                isMrd
                  ? "text-lime"
                  : isCnr
                    ? "text-sky"
                    : isDistinction
                      ? "text-amber"
                      : "text-ink",
              )}
            >
              {title}
            </h2>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {subtitle}
            </p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-dim">
            Projected SGPA
          </p>
          <p className="font-mono text-[22px] font-bold leading-7 text-ink">
            {sgpa.toFixed(2)}
          </p>
          <p className="text-[9px] leading-3 text-dim">
            {isMrd
              ? `+${formatGap(Math.max(0, sgpa - MRD_MIN_SGPA))} over MRD benchmark`
              : isCnr
                ? `${formatGap(prediction.gap)} from MRD benchmark`
                : isDistinction
                  ? `${formatGap(prediction.gap)} from CNR benchmark`
                  : `${formatGap(prediction.gap)} from Distinction benchmark`}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 rounded-xl border border-line/70 bg-elevated/35 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2">
          <Users className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
          <div className="min-w-0">
            <label
              htmlFor={batchInputId}
              className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted"
            >
              Course batch size
            </label>
            <p
              id={batchHelpId}
              className="mt-0.5 text-[10px] leading-[14px] text-dim"
            >
              {batchHelp}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <input
            id={batchInputId}
            aria-label="Course batch size"
            aria-describedby={batchHelpId}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder={course.isMca ? String(MCA_BATCH_SIZE) : "e.g. 120"}
            value={batchInput}
            onChange={(event) => handleBatchChange(event.target.value)}
            className="w-24 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-right font-mono text-sm text-ink outline-none transition placeholder:text-dim focus:border-lime/60 focus:ring-2 focus:ring-lime/10"
          />
          <span className="text-[10px] text-dim">students</span>
          {course.isMca && batchInput !== String(MCA_BATCH_SIZE) ? (
            <button
              type="button"
              onClick={() => handleBatchChange(String(MCA_BATCH_SIZE))}
              className="rounded-lg border border-line bg-surface px-2 py-1.5 text-[10px] font-medium text-muted transition hover:text-ink"
            >
              Reset to 477
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <ScholarshipBand
          label="Prof. MRD · Top 5%"
          seats={seats ? `${seats.mrdSeats} seats` : "Set batch size"}
          detail={
            seats
              ? `Ranks ${seats.mrdRankStart}–${seats.mrdRankEnd} · 9.00+ benchmark · 50% fee refund`
              : "Top 5% · 9.00+ benchmark · 50% fee refund"
          }
          active={isMrd}
          tone="lime"
        />
        <ScholarshipBand
          label="Prof. CNR Rao · Next 20%"
          seats={seats ? `${seats.cnrSeats} seats` : "Set batch size"}
          detail={
            seats
              ? `Ranks ${seats.cnrRankStart}–${seats.cnrRankEnd} · 8.50+ benchmark · 40% fee refund`
              : "Next 20% · 8.50+ benchmark · 40% fee refund"
          }
          active={isCnr}
          tone="sky"
        />
        <ScholarshipBand
          label="Distinction Award · 7.75+"
          seats="₹3,000"
          detail="7.75+ SGPA · merit certificate · all courses"
          active={isDistinction}
          tone="amber"
        />
        <ScholarshipBand
          label="Top 25% cutoff"
          seats={seats ? `${seats.top25Seats} students` : "Set batch size"}
          detail={
            seats
              ? `Top 25% of ${batchSize} · ${prediction.courseLabel} batch`
              : "Top 25% · per-course batch size"
          }
          tone="neutral"
        />
      </div>

      <p className="mt-3 text-[10px] leading-[15px] text-muted">{detail}</p>
      {seats ? (
        <p className="mt-1 text-[9px] leading-[13px] text-dim">
          Calculation: top 5% of {seats.batchSize} = {seats.mrdSeats} seats;
          next 20% = {seats.cnrSeats} seats; top 25% ={" "}
          {seats.top25Seats} students (each rounded to the nearest student).
        </p>
      ) : null}
      <p className="mt-1 text-[9px] leading-[13px] text-dim">
        Projection from your planner SGPA (published ISA marks + slider
        estimates). MRD uses final CGPA and CNR Rao uses SGPA with batch rank;
        Distinction is 7.75+ SGPA and does not depend on batch size. Seat counts
        use this course&apos;s batch size and may differ if the university uses
        a different rounding or eligibility rule. One award per semester/year;
        official awards also depend on the Scholarship Committee&apos;s yearly
        cutoffs.
      </p>
    </section>
  );
}

function ScholarshipBand({
  label,
  seats,
  detail,
  active,
  tone,
}: {
  label: string;
  seats: string;
  detail: string;
  active?: boolean;
  tone: "lime" | "sky" | "amber" | "neutral";
}) {
  return (
    <div
      className={cx(
        "rounded-xl border px-3 py-2.5",
        active
          ? tone === "lime"
            ? "border-lime/40 bg-lime/10"
            : tone === "sky"
              ? "border-sky/40 bg-sky/10"
              : "border-amber/40 bg-amber/10"
          : "border-line/70 bg-elevated/35",
      )}
    >
      <p
        className={cx(
          "text-[9px] font-semibold uppercase tracking-[0.08em]",
          tone === "lime"
            ? "text-lime"
            : tone === "sky"
              ? "text-sky"
              : tone === "amber"
                ? "text-amber"
                : "text-dim",
        )}
      >
        {label}
      </p>
      <p className="mt-0.5 font-mono text-[14px] font-semibold leading-5 text-ink">
        {seats}
      </p>
      <p className="mt-0.5 text-[9px] leading-[13px] text-dim">{detail}</p>
    </div>
  );
}
