import { Info } from "lucide-react";

export function PortalAvailabilityNote({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <p
        role="note"
        className={`flex items-start gap-2 rounded-[10px] border border-amber/24 bg-amber/[0.06] px-3 py-2 text-[11px] leading-4 text-amber ${className}`}
      >
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">PESU Pulse mirrors PESU Academy</strong>{" "}
          — bundles include only material currently on the portal. Treat
          downloads as a rolling snapshot.
        </span>
      </p>
    );
  }
  return (
    <p
      role="note"
      className={`rounded-xl border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] font-semibold leading-relaxed text-amber ${className}`}
    >
      <strong>PESU Pulse mirrors PESU Academy.</strong> Resource bundles,
      materials and decks can only include what is currently available on the
      portal. If faculty has not uploaded a unit&apos;s slides, notes, question
      bank or other material — or the portal is missing it — it will also be
      missing from PESU Pulse. Treat downloads and decks as a rolling snapshot
      of what PESU Academy currently has available.
    </p>
  );
}
