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
  const bunkPct = (subject.attended / (subject.total + bunks)) * 100;
  const attendPct = ((subject.attended + attend) / (subject.total + attend)) * 100;
  const tone = RISK_COLOR[subject.status];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={subject.subject_name}
      subtitle={`${subject.subject_code} · target ${target}%`}
      wide
    >
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Attendance" value={pct(subject.percentage)} tone={tone} />
          <Stat label="Attended" value={`${subject.attended}/${subject.total}`} />
          <Stat
            label="Status"
            value={RISK_LABEL[subject.status]}
            tone={tone}
          />
        </div>

        <div>
          <ProgressBar
            value={subject.percentage}
            target={target}
            color={tone}
            className="h-2"
          />
          <div className="mt-1.5 flex justify-between text-[11px] text-dim">
            <span>0%</span>
            <span>target {target}%</span>
            <span>100%</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-elevated/40 p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-muted">
              <Minus className="size-3.5 text-lime" /> If I bunk
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold text-ink">
                {bunks}
              </span>
              <span className="text-xs text-dim">more classes</span>
            </div>
            <input
              type="range"
              aria-label="Classes to bunk"
              min={0}
              max={maxBunk}
              value={Math.min(bunks, maxBunk)}
              onChange={(event) => setBunks(Number(event.target.value))}
              className="mt-3 w-full accent-[var(--color-lime)]"
            />
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 5].filter((count) => count <= maxBunk).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setBunks(count)}
                  className={cx(
                    "rounded-md border px-2 py-0.5 text-[10px] transition",
                    bunks === count
                      ? "border-lime/50 bg-lime/10 text-lime"
                      : "border-line text-dim hover:text-ink",
                  )}
                >
                  {count}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[10px] text-dim">
              {remaining != null
                ? `${remaining} scheduled class${remaining === 1 ? "" : "es"} left`
                : "Future classes are not published yet"}
            </p>
            <p className="mt-2 text-xs">
              Attendance drops to{" "}
              <span
                className={bunkPct >= target ? "text-lime" : "text-danger"}
                style={{ fontWeight: 600 }}
              >
                {bunkPct.toFixed(1)}%
              </span>
              {bunks > 0 ? (
                <span className={bunkPct >= target ? " text-lime" : " text-danger"}>
                  {" "}
                  · {bunkPct >= target ? "still above target" : "below target"}
                </span>
              ) : null}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-elevated/40 p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-muted">
              <Check className="size-3.5 text-sky" /> If I attend
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold text-ink">
                {attend}
              </span>
              <span className="text-xs text-dim">next classes</span>
            </div>
            <input
              type="range"
              aria-label="Upcoming classes to attend"
              min={0}
              max={Math.max(subject.must_attend + 5, 10)}
              value={attend}
              onChange={(event) => setAttend(Number(event.target.value))}
              className="mt-3 w-full accent-[var(--color-sky)]"
            />
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 5].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setAttend(count)}
                  className={cx(
                    "rounded-md border px-2 py-0.5 text-[10px] transition",
                    attend === count
                      ? "border-sky/50 bg-sky/10 text-sky"
                      : "border-line text-dim hover:text-ink",
                  )}
                >
                  {count}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs">
              Attendance rises to{" "}
              <span
                className={attendPct >= target ? "text-lime" : "text-muted"}
                style={{ fontWeight: 600 }}
              >
                {attendPct.toFixed(1)}%
              </span>
            </p>
          </div>
        </div>

        {subject.remaining_classes != null ? (
          <div className="flex items-start gap-2 rounded-xl border border-line bg-elevated/40 px-3.5 py-3 text-xs leading-relaxed text-muted">
            <CalendarX2 className="mt-0.5 size-4 shrink-0 text-dim" />
            <span>
              {subject.remaining_classes} classes are left this semester. If you
              attend all of them you finish at{" "}
              <span style={{ color: tone, fontWeight: 600 }}>
                {pct(subject.projected_if_perfect)}
              </span>
              {subject.can_recover === false
                ? " — which is still below target. Talk to your faculty early."
                : "."}
            </span>
          </div>
        ) : null}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Last 60 days
            </h4>
            {history.data ? (
              <Badge tone="muted">
                {history.data.records.filter((r) => r.status === "present").length}{" "}
                present ·{" "}
                {history.data.records.filter((r) => r.status === "absent").length}{" "}
                absent
              </Badge>
            ) : null}
          </div>

          {history.loading ? (
            <Skeleton className="h-16 w-full" />
          ) : history.data?.daily?.length ? (
            <>
              <MiniBars
                values={history.data.daily.map((day) => day.percentage)}
                height={48}
                colorFor={(value) =>
                  value >= target ? "var(--color-lime)" : "var(--color-danger)"
                }
              />
              <div className="mt-3 max-h-44 space-y-1 overflow-y-auto pr-1">
                {history.data.records
                  .slice()
                  .reverse()
                  .slice(0, 12)
                  .map((record, index) => (
                    <div
                      key={`${record.date}-${record.start_time}-${index}`}
                      className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs odd:bg-elevated/40"
                    >
                      <span className="text-muted">
                        {monthDay(record.date)} · {record.start_time || "—"}
                      </span>
                      <span
                        className={
                          record.status === "present" ? "text-lime" : "text-danger"
                        }
                      >
                        {record.status === "present" ? "Present" : "Absent"}
                      </span>
                    </div>
                  ))}
              </div>
            </>
          ) : (
            <p className="rounded-lg border border-line bg-elevated/40 px-3 py-3 text-xs leading-relaxed text-dim">
              PESU's portal exposes subject totals, not individual lecture marks,
              so there is no per-lecture timeline to show. Every bunk calculation
              still uses the live totals above.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-elevated/40 px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-wider text-dim">{label}</p>
      <p
        className={cx("mt-1 font-mono text-sm font-semibold")}
        style={tone ? { color: tone } : undefined}
      >
        {value}
      </p>
    </div>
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
