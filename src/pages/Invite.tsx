import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

import { InviteCard } from "../components/InviteCard";

export function InvitePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          to="/settings"
          className="inline-flex items-center gap-1 text-xs text-dim transition hover:text-ink"
        >
          <ArrowLeft className="size-3.5" /> Settings
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Invite classmates</h1>
        <p className="mt-1 text-sm text-muted">
          Share this QR or link. New students still need admin approval before they
          can use attendance, chat and materials.
        </p>
      </div>

      <InviteCard />

      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-dim">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
        Only approved students can create a personal invite. If an admin revokes
        it, the old QR stops working immediately.
      </p>
    </div>
  );
}
