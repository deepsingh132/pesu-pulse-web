import { Check, Users } from "lucide-react";
import type { CSSProperties } from "react";

import type { SectionPreview } from "../lib/types";

interface BubbleSlot {
  x: string;
  y: string;
  size: string;
  delay: string;
  cycle: string;
}

// Scattered positions keep a few bubbles in play at once while each bubble
// rises, drifts and pops on its own cycle.
const BUBBLE_SLOTS: BubbleSlot[] = [
  { x: "0%", y: "40%", size: "24%", delay: "0s", cycle: "8.6s" },
  { x: "18%", y: "4%", size: "21%", delay: "1.4s", cycle: "9.2s" },
  { x: "38%", y: "38%", size: "25%", delay: "2.8s", cycle: "8.8s" },
  { x: "59%", y: "4%", size: "21%", delay: "4.2s", cycle: "9.5s" },
  { x: "76%", y: "38%", size: "23%", delay: "5.6s", cycle: "9s" },
  { x: "48%", y: "62%", size: "19%", delay: "7s", cycle: "9.7s" },
];

const SINGLE_SLOT: BubbleSlot = {
  x: "36%",
  y: "30%",
  size: "24%",
  delay: "0s",
  cycle: "8.6s",
};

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
  const slots =
    preview.names.length === 1
      ? [SINGLE_SLOT]
      : preview.names.map((_, index) => BUBBLE_SLOTS[index % BUBBLE_SLOTS.length]);

  return (
    <section
      aria-label="Classmates already linked"
      className="relative rounded-2xl border border-lime/25 bg-lime/[0.04] px-5 py-5 sm:px-6"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="min-w-0 max-w-xl">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-lime">
            <Users className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Already in sync</span>
            {preview.section_label ? (
              <span
                data-tooltip={preview.section_label} data-tooltip-variant="overflow"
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
          <p className="mt-3 hidden items-center gap-1.5 text-[11px] text-dim lg:flex">
            <span className="grid size-4 place-items-center rounded-full bg-lime/15 text-lime">
              <Check className="size-2.5" strokeWidth={2.5} aria-hidden="true" />
            </span>
            Names of linked classmates in your division — nothing else shared.
          </p>
        </div>

        <div className="w-full min-w-0 lg:w-[20rem] lg:shrink-0 xl:w-[27rem]">
          <div
            className="proof-bubble-stage"
            role="group"
            aria-label="Linked classmates"
          >
            {preview.names.map((name, index) => {
              const slot = slots[index];
              return (
                <span
                  key={`${name}-${index}`}
                  className="proof-bubble"
                  style={
                    {
                      "--x": slot.x,
                      "--y": slot.y,
                      "--size": slot.size,
                      "--delay": slot.delay,
                      "--cycle": slot.cycle,
                    } as CSSProperties
                  }
                  data-tooltip={name} data-tooltip-variant="overflow"
                >
                  <span className="proof-bubble-burst" aria-hidden="true" />
                  <span className="proof-bubble-name">{name}</span>
                </span>
              );
            })}
          </div>
          {remaining > 0 ? (
            <p className="mt-1 text-right text-[10px] leading-4 text-dim">
              +{remaining} more in your division
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
