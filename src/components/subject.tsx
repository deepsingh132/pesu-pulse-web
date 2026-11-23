import { ArrowRight, CalendarX2, Check, Minus, TrendingDown } from "lucide-react";
import { useEffect, useState } from "react";

import { MiniBars } from "./charts";
import { Badge, Modal, ProgressBar, Skeleton, cx } from "./ui";
import { RISK_COLOR, RISK_LABEL, monthDay, pct } from "../lib/format";
import type { Subject, SubjectHistory } from "../lib/types";
import { useApi } from "../lib/useApi";

export function SubjectRow({
  subject,
  onClick,
  compact,
}: {
  subject: Subject;
  onClick?: () => void;
  compact?: boolean;
}) {
  const bunk = subject.can_bunk ?? 0;
  const tone = RISK_COLOR[subject.status];

  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full rounded-xl border border-line/60 bg-elevated/40 px-3.5 py-3 text-left transition hover:border-line hover:bg-elevated"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink">
            {subject.subject_name}
          </p>
          <p className="mt-0.5 text-[11px] text-dim">
            {subject.subject_code} · {subject.attended}/{subject.total} classes
            {subject.remaining_classes != null ? (
              <> · {subject.remaining_classes} left</>
            ) : null}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-sm font-semibold" style={{ color: tone }}>
            {pct(subject.percentage)}
          </p>
          {bunk > 0 ? (
            <p className="text-[11px] font-medium text-lime">+{bunk} bunk</p>
          ) : subject.must_attend > 0 ? (
            <p className="text-[11px] font-medium text-amber">
              attend {subject.must_attend}
            </p>
          ) : (
            <p className="text-[11px] font-medium text-danger">no buffer</p>
          )}
        </div>
      </div>
      <ProgressBar
        className="mt-2.5"
        value={subject.percentage}
        target={subject.target_pct}
        color={tone}
      />
      {!compact && subject.projected_if_perfect != null ? (
        <p className="mt-2 text-[11px] text-dim">
          If you attend everything left:{" "}
          <span className={subject.can_recover ? "text-muted" : "text-danger"}>
            {pct(subject.projected_if_perfect)}
          </span>
        </p>
      ) : null}
    </button>
  );
}

