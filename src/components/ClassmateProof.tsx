import { Check, Users } from "lucide-react";
import type { CSSProperties } from "react";

import type { SectionPreview } from "../lib/types";

/**
 * Names-only social proof for a student who has not linked PESU Academy yet.
 * Names are scoped server-side to the student's division (from their own link
 * or the classmate whose personal invite they used) and never include SRNs,
 * photos or attendance.
 */
export function ClassmateProof({ preview }: { preview: SectionPreview | null }) {
  if (!preview || preview.names.length === 0) return null;
  const total = Math.max(preview.total, preview.names.length);
  const remaining = total - preview.names.length;
  const noun = total === 1 ? "classmate" : "classmates";
  const verb = total === 1 ? "has" : "have";

  return (
    <section
      aria-label="Classmates already linked"
      className="relative overflow-hidden rounded-2xl border border-lime/25 bg-lime/[0.04] px-5 py-5 sm:px-6"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="min-w-0 max-w-xl">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-lime">
            <Users className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Already in sync</span>
            {preview.section_label ? (
              <span
                title={preview.section_label}
                className="max-w-full truncate rounded-full border border-lime/20 bg-lime/10 px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-lime"
              >
                {preview.section_label}
              </span>
            ) : null}
          </p>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-ink sm:text-xl">
            {total} {noun} from your division {verb} already linked PESU
            Academy.
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            They&rsquo;re getting absence alerts, deadline reminders, class
            updates and their section hub on Pulse. Link your account to join
            them.
          </p>
        </div>

        <div className="flex max-w-xl flex-wrap gap-2 lg:max-w-md lg:justify-end">
          {preview.names.map((name, index) => (
            <span
              key={`${name}-${index}`}
              className="classmate-bubble inline-flex max-w-full items-center gap-1.5 rounded-2xl border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink shadow-[0_1px_0_rgba(255,255,255,0.03)]"
              style={
                {
                  "--bubble-delay": `${140 + index * 95}ms`,
                } as CSSProperties
              }
            >
              <span
                className="grid size-4 shrink-0 place-items-center rounded-full bg-lime/15 text-lime"
                aria-hidden="true"
              >
                <Check className="size-3" strokeWidth={2.5} />
              </span>
              <span className="truncate" title={name}>
                {name}
              </span>
            </span>
          ))}
          {remaining > 0 ? (
            <span
              className="classmate-bubble inline-flex items-center rounded-2xl border border-dashed border-line px-2.5 py-1.5 text-xs text-muted"
              style={
                {
                  "--bubble-delay": `${140 + preview.names.length * 95}ms`,
                } as CSSProperties
              }
            >
              +{remaining} more
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
