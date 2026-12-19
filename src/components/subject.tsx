import { ArrowRight, BookOpen, CalendarClock, Check, Minus, TrendingDown } from "lucide-react";
import { useEffect, useState } from "react";

import { MiniBars } from "./charts";
import { Badge, Modal, ModalButton, ProgressBar, Skeleton, cx } from "./ui";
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

export function SubjectDrawer({
  subject,
  open,
  onClose,
}: {
  subject: Subject | null;
  open: boolean;
  onClose: () => void;
}) {
  const [bunks, setBunks] = useState(0);
  const [attend, setAttend] = useState(0);

  useEffect(() => {
    setBunks(0);
    setAttend(0);
  }, [subject?.subject_code, open]);

  const history = useApi<SubjectHistory>(
    open && subject ? `/attendance/${subject.subject_code}/history?days=60` : null,
  );

  if (!subject) return null;

  const target = subject.target_pct;
  const remaining = subject.remaining_classes;
  const maxBunk = Math.max(1, Math.min(30, remaining ?? 10));
  const attendMax = Math.max(subject.must_attend + 5, 10);
  const bunkPct = (subject.attended / (subject.total + bunks)) * 100;
  const attendPct = ((subject.attended + attend) / (subject.total + attend)) * 100;
  const tone = RISK_COLOR[subject.status];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={subject.subject_name}
      subtitle={`${subject.subject_code} · target ${target}%`}
      icon={BookOpen}
      tone="lime"
      wide
      footer={
        <ModalButton variant="secondary" onClick={onClose}>
          Close
        </ModalButton>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-2">
          {[
            {
              label: "Attendance",
              value: pct(subject.percentage),
              color: tone,
            },
            {
              label: "Attended",
              value: `${subject.attended}/${subject.total}`,
              color: "var(--color-ink)",
            },
            {
              label: "Status",
              value: RISK_LABEL[subject.status],
              color: tone,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="min-w-0 rounded-[10px] border border-line bg-elevated px-3 py-[9px]"
            >
              <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                {item.label}
              </p>
              <p
                className="mt-0.5 truncate text-[16px] font-semibold leading-6 tracking-[-0.005em] sm:text-[20px]"
                style={{ color: item.color }}
              >
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-[5px]">
          <div className="h-2 overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${Math.max(0, Math.min(100, subject.percentage))}%`,
                background: tone,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] leading-[14px] text-dim">
            <span>0%</span>
            <span>target {target}%</span>
            <span>100%</span>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="flex flex-col gap-[7px] rounded-[10px] border border-line bg-elevated p-3">
            <div className="flex items-center gap-1.5 text-[12px] font-medium leading-4 text-muted">
              <Minus className="size-[13px] shrink-0 text-lime" aria-hidden="true" />
              If I bunk
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[24px] font-bold leading-[30px] tracking-[-0.01em] text-ink">
                {bunks}
              </span>
              <span className="text-[10px] leading-[14px] text-dim">
                more classes
              </span>
            </div>
            <div className="relative mt-0.5 h-4">
              <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-lime"
                  style={{
                    width: `${maxBunk ? (Math.min(bunks, maxBunk) / maxBunk) * 100 : 0}%`,
                  }}
                />
              </div>
              <input
                type="range"
                aria-label="Classes to bunk"
                min={0}
                max={maxBunk}
                value={Math.min(bunks, maxBunk)}
                onChange={(event) => setBunks(Number(event.target.value))}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
            <div className="flex gap-1">
              {[1, 2, 3, 5]
                .filter((count) => count <= maxBunk)
                .map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setBunks(count)}
                    aria-pressed={bunks === count}
                    className={cx(
                      "flex h-[22px] w-6 items-center justify-center rounded-[8px] border transition",
                      bunks === count
                        ? "border-success-border bg-success-bg text-[11px] font-semibold leading-4 text-lime"
                        : "border-line text-[10px] font-normal leading-[14px] text-dim hover:text-ink",
                    )}
                  >
                    {count}
                  </button>
                ))}
            </div>
            <p
              className={cx(
                "text-[11px] leading-4",
                bunkPct >= target ? "text-lime" : "text-amber",
              )}
            >
              Attendance moves to {bunkPct.toFixed(1)}% ·{" "}
              {bunkPct >= target ? "above target" : "below target"}
            </p>
          </div>

          <div className="flex flex-col gap-[7px] rounded-[10px] border border-line bg-elevated p-3">
            <div className="flex items-center gap-1.5 text-[12px] font-medium leading-4 text-muted">
              <Check className="size-[13px] shrink-0 text-sky" aria-hidden="true" />
              If I attend
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[24px] font-bold leading-[30px] tracking-[-0.01em] text-ink">
                {attend}
              </span>
              <span className="text-[10px] leading-[14px] text-dim">
                next classes
              </span>
            </div>
            <div className="relative mt-0.5 h-4">
              <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-sky"
                  style={{
                    width: `${Math.min(100, (attend / attendMax) * 100)}%`,
                  }}
                />
              </div>
              <input
                type="range"
                aria-label="Upcoming classes to attend"
                min={0}
                max={attendMax}
                value={attend}
                onChange={(event) => setAttend(Number(event.target.value))}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
            <div className="flex gap-1">
              {[1, 2, 3, 5].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setAttend(count)}
                  aria-pressed={attend === count}
                  className={cx(
                    "flex h-[22px] w-6 items-center justify-center rounded-[8px] border transition",
                    attend === count
                      ? "border-info-border bg-info-bg text-[11px] font-semibold leading-4 text-sky"
                      : "border-line text-[10px] font-normal leading-[14px] text-dim hover:text-ink",
                  )}
                >
                  {count}
                </button>
              ))}
            </div>
            <p
              className={cx(
                "text-[11px] leading-4",
                attendPct >= target ? "text-lime" : "text-amber",
              )}
            >
              Attendance moves to {attendPct.toFixed(1)}% ·{" "}
              {attendPct >= target ? "above target" : "below target"}
            </p>
          </div>
        </div>

        {subject.remaining_classes != null ? (
          <div className="flex items-start gap-2 rounded-[10px] border border-success-border bg-lime/[0.08] px-2.5 py-[9px]">
            <CalendarClock
              className="mt-px size-3.5 shrink-0 text-lime"
              aria-hidden="true"
            />
            <p className="text-[11px] leading-[1.45] text-muted">
              {subject.remaining_classes} classes left this semester. Attending
              all of them finishes at{" "}
              <span
                className={cx(
                  "font-medium",
                  subject.can_recover === false ? "text-amber" : "text-lime",
                )}
              >
                {pct(subject.projected_if_perfect)}
              </span>{" "}
              —{" "}
              {subject.can_recover === false
                ? "still below your target. Talk to your faculty early."
                : "above your target."}
            </p>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-[10px] leading-3 text-dim">
            <h4 className="font-semibold uppercase tracking-[0.08em]">
              Last 60 days
            </h4>
            {history.data ? (
              <span>
                {history.data.records.filter((r) => r.status === "present").length}{" "}
                present ·{" "}
                {history.data.records.filter((r) => r.status === "absent").length}{" "}
                absent
              </span>
            ) : null}
          </div>

          {history.loading ? (
            <Skeleton className="h-14 w-full" />
          ) : history.data?.daily?.length ? (
            <>
              <div className="overflow-hidden">
                <MiniBars
                  values={history.data.daily
                    .slice(-14)
                    .map((day) => day.percentage)}
                  height={42}
                  colorFor={(value) =>
                    value >= target
                      ? "var(--color-lime)"
                      : "var(--color-danger)"
                  }
                />
              </div>
              <div className="max-h-44 space-y-1 overflow-y-auto pr-0.5">
                {history.data.records
                  .slice()
                  .reverse()
                  .slice(0, 12)
                  .map((record, index) => (
                    <div
                      key={`${record.date}-${record.start_time}-${index}`}
                      className="flex items-center justify-between rounded-[8px] bg-elevated px-2 py-[5px] text-[10px] leading-[14px]"
                    >
                      <span className="text-muted">
                        {monthDay(record.date)} · {record.start_time || "—"}
                      </span>
                      <span
                        className={cx(
                          "font-semibold",
                          record.status === "present"
                            ? "text-lime"
                            : "text-danger",
                        )}
                      >
                        {record.status === "present" ? "Present" : "Absent"}
                      </span>
                    </div>
                  ))}
              </div>
            </>
          ) : (
            <p className="rounded-[10px] border border-line bg-elevated px-3 py-2.5 text-[11px] leading-relaxed text-dim">
              PESU&apos;s portal exposes subject totals, not individual lecture
              marks, so there is no per-lecture timeline to show. Every bunk
              calculation still uses the live totals above.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
export function SubjectGrid({ subjects }: { subjects: Subject[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {subjects.map((subject) => (
        <SubjectRow key={subject.subject_code} subject={subject} />
      ))}
    </div>
  );
}

export function BunkBadge({ subject }: { subject: Subject }) {
  const bunk = subject.can_bunk ?? 0;
  if (bunk > 0)
    return (
      <Badge tone="lime">
        <TrendingDown className="size-3" /> +{bunk} bunk
      </Badge>
    );
  return (
    <Badge tone="danger">
      <ArrowRight className="size-3" /> attend {subject.must_attend}
    </Badge>
  );
}
