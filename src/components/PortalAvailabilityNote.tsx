export function PortalAvailabilityNote({ className = "" }: { className?: string }) {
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
