import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { Button, Field, Input } from "./ui";

export function LinkPesuForm({ onLinked }: { onLinked: () => void }) {
  const toast = useToast();
  const [srn, setSrn] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<{
        synced: boolean;
        sync_error?: string | null;
      }>("/pesu/link", { srn: srn.trim(), password });
      if (result.synced) {
        toast.push("Account linked and attendance synced.", "success");
      } else {
        toast.push(
          `Account linked, but the first sync failed: ${
            result.sync_error ?? "unknown error"
          }`,
          "error",
        );
      }
      onLinked();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Linking failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-xl border border-line bg-elevated/50 p-3.5">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-lime" />
          <p className="text-xs leading-relaxed text-muted">
            Your PESU password is encrypted at rest (Fernet) and only ever sent to
            PESU Academy. It is used to refresh the session every ~2 weeks.
          </p>
        </div>
      </div>

      <Field
        label="SRN or login ID"
        hint="Use the SRN you sign in with (e.g. PES1UG22CS001), not your email."
      >
        <Input
          value={srn}
          onChange={(event) => setSrn(event.target.value)}
          placeholder="PES1UG22CS001"
          autoComplete="username"
          required
        />
      </Field>

      <Field label="PESU Academy password">
        <div className="relative">
          <Input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
          <KeyRound className="pointer-events-none absolute right-3 top-2.5 size-4 text-dim" />
        </div>
      </Field>

      {error ? (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </p>
      ) : null}

      <Button type="submit" loading={busy} className="w-full">
        {busy ? "Signing in to PESU Academy…" : "Link account"}
      </Button>
      {busy ? (
        <p className="flex items-center justify-center gap-2 text-[11px] text-dim">
          <Loader2 className="size-3 animate-spin" /> First sync can take up to a
          minute.
        </p>
      ) : null}
    </form>
  );
}
