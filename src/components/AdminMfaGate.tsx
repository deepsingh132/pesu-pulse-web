import { KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import type { User } from "../lib/types";
import { Button, Card, CardHeader, Field, Input } from "./ui";

export function AdminMfaGate({
  user,
  refresh,
}: {
  user: User;
  refresh: () => Promise<User | null>;
}) {
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user.mfa_enabled) {
    return (
      <Card>
        <CardHeader
          title="Two-factor authentication required"
          subtitle="The staff console is locked until you add an authenticator app"
          icon={<ShieldAlert className="size-4" />}
        />
        <div className="space-y-4 p-5 text-sm leading-relaxed text-muted">
          <p>
            Staff actions can change access, flags, catalogs and student data.
            We require TOTP before any staff API is usable.
          </p>
          <Link to="/settings">
            <Button size="sm">
              <ShieldCheck className="size-3.5" /> Open Settings
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post("/auth/mfa/step-up", { code: code.trim() });
      setCode("");
      await refresh();
      toast.push("Staff step-up verified.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "That code was not accepted.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Confirm it's you"
        subtitle={`Staff actions need a fresh authenticator code every ${user.mfa_step_up_minutes || 15} minutes`}
        icon={<KeyRound className="size-4" />}
      />
      <div className="space-y-4 p-5">
        <p className="text-sm leading-relaxed text-muted">
          Enter the 6-digit code from your authenticator app to unlock feature
          flags, catalog edits, recalculation and abuse actions.
        </p>
        <form onSubmit={verify} className="flex flex-wrap items-end gap-3">
          <div className="min-w-40 flex-1">
            <Field label="Authenticator code">
              <Input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoComplete="one-time-code"
                inputMode="numeric"
                placeholder="123456"
                autoFocus
                required
              />
            </Field>
          </div>
          <Button type="submit" loading={busy}>
            Verify
          </Button>
        </form>
      </div>
    </Card>
  );
}
