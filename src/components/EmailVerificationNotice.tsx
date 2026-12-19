import { Mail, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { Button } from "./ui";

export function EmailVerificationNotice() {
  const { user } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  if (!user || user.email_verified) return null;

  async function resend() {
    setBusy(true);
    try {
      await api.post("/auth/resend-verification");
      toast.push("Verification email sent. Check your inbox.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not send the verification email.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber/30 bg-amber/10 px-3.5 py-2.5 text-xs text-amber">
      <ShieldAlert className="size-4 shrink-0" />
      <p className="min-w-0 flex-1">
        Verify your email to finish activation. An admin can approve your
        account only after the address is confirmed.
      </p>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => void resend()}
        loading={busy}
      >
        <Mail className="size-3.5" /> Resend email
      </Button>
    </div>
  );
}
