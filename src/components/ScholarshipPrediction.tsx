import { Award, GraduationCap, Sparkles } from "lucide-react";

import { cx } from "./ui";
import {
  CNR_MIN_SGPA,
  DISTINCTION_MIN_SGPA,
  MRD_MIN_SGPA,
  predictScholarship,
} from "../lib/scholarship";

function formatGap(value: number): string {
  return value.toFixed(2);
}

export function ScholarshipPrediction({
  program,
  sgpa,
}: {
  program?: string | null;
  sgpa: number;
}) {
  if (!Number.isFinite(sgpa) || sgpa <= 0) return null;
  const prediction = predictScholarship(sgpa, program);
  const seats = prediction.seats;

  // Distinction (7.75+ SGPA) is not rank-limited; show it for every course.
  if (!prediction.isMca || !seats) {
    const hasDistinction =
      prediction.band === "mrd" ||
      prediction.band === "cnr" ||
      prediction.band === "distinction";
    return (
      <section
        aria-label="Scholarship prediction"
        className={cx(
          "overflow-hidden rounded-[16px] border p-4 sm:p-5",
          hasDistinction
            ? "border-amber/40 bg-amber/[0.07]"
            : "border-line bg-surface",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={cx(
                "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-[12px] border",
                hasDistinction
                  ? "border-amber/30 bg-amber/15 text-amber"
                  : "border-line bg-elevated text-muted",
              )}
            >
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p
                className={cx(
                  "text-[9px] font-semibold uppercase leading-3 tracking-[0.14em]",
                  hasDistinction ? "text-amber" : "text-dim",
                )}
              >
                Distinction Award · 7.75+ SGPA
              </p>
              <h2
                className={cx(
                  "mt-1 text-[24px] font-bold leading-[1.08] tracking-[-0.02em] sm:text-[30px]",
                  hasDistinction ? "text-amber" : "text-ink",
                )}
              >
                {hasDistinction
                  ? "Distinction Award"
                  : "Distinction Award not projected"}
              </h2>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                {hasDistinction
                  ? "₹3,000 award + merit certificate"
                  : `Projected SGPA is ${formatGap(prediction.gap)} below the 7.75 Distinction Award benchmark`}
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
          </div>
        </div>
        <p className="mt-3 text-[10px] leading-[15px] text-muted">
          {hasDistinction
            ? `Projected SGPA ${sgpa.toFixed(2)} clears the 7.75 Distinction Award benchmark (₹3,000 + merit certificate).`
            : `Gain +${formatGap(prediction.gap)} SGPA in the planner to reach the 7.75 Distinction Award benchmark.`}{" "}
          MRD and CNR Rao batch-seat prediction is configured for the MCA batch
          of 477 students; other courses use their own batch sizes.
        </p>
        <p className="mt-1 text-[9px] leading-[13px] text-dim">
          Projection from your planner SGPA; official awards depend on final
          results and Scholarship Committee rules. One award per semester/year.
        </p>
      </section>
    );
  }

  const { band } = prediction;
  const isMrd = band === "mrd";
  const isCnr = band === "cnr";
  const isDistinction = band === "distinction";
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
  const detail = isMrd
    ? `Projected SGPA ${sgpa.toFixed(2)} clears the ${MRD_MIN_SGPA.toFixed(2)} MRD benchmark. In the MCA batch of ${seats.batchSize}, top 5% = ${seats.mrdSeats} seats (ranks ${seats.mrdRankStart}–${seats.mrdRankEnd}). It is also above the 7.75 Distinction Award benchmark.`
    : isCnr
      ? `Projected SGPA ${sgpa.toFixed(2)} clears the ${CNR_MIN_SGPA.toFixed(2)} CNR Rao benchmark. Next 20% = ${seats.cnrSeats} seats (ranks ${seats.cnrRankStart}–${seats.cnrRankEnd}); ${formatGap(prediction.gap)} more SGPA reaches the ${MRD_MIN_SGPA.toFixed(2)} MRD benchmark.`
      : isDistinction
        ? `Projected SGPA ${sgpa.toFixed(2)} clears the ${DISTINCTION_MIN_SGPA.toFixed(2)} Distinction Award benchmark (₹3,000 + merit certificate). Gain +${formatGap(prediction.gap)} SGPA to reach the ${CNR_MIN_SGPA.toFixed(2)} CNR Rao benchmark (${seats.cnrSeats} seats).`
        : `Projected SGPA ${sgpa.toFixed(2)} needs +${formatGap(prediction.gap)} to reach the ${DISTINCTION_MIN_SGPA.toFixed(2)} Distinction Award benchmark. Top 25% of ${seats.batchSize} = ${seats.top25Seats} seats in total.`;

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
              Scholarship prediction · MCA batch {seats.batchSize}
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

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <ScholarshipBand
          label="Prof. MRD · Top 5%"
          seats={`${seats.mrdSeats} seats`}
          detail={`Ranks ${seats.mrdRankStart}–${seats.mrdRankEnd} · 9.00+ benchmark · 50% fee refund`}
          active={isMrd}
          tone="lime"
        />
        <ScholarshipBand
          label="Prof. CNR Rao · Next 20%"
          seats={`${seats.cnrSeats} seats`}
          detail={`Ranks ${seats.cnrRankStart}–${seats.cnrRankEnd} · 8.50+ benchmark · 40% fee refund`}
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
          seats={`${seats.top25Seats} students`}
          detail={`MCA batch of ${seats.batchSize} only · other courses excluded`}
          tone="neutral"
        />
      </div>

      <p className="mt-3 text-[10px] leading-[15px] text-muted">{detail}</p>
      <p className="mt-1 text-[9px] leading-[13px] text-dim">
        Projection from your planner SGPA (published ISA marks + slider
        estimates). MRD uses final CGPA and CNR Rao uses SGPA with batch rank;
        Distinction is 7.75+ SGPA. One award per semester/year; official awards
        also depend on the Scholarship Committee&apos;s yearly cutoffs.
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
