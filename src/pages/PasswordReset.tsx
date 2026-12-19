import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ThemeToggleButton } from "../components/ThemeToggle";
import { Button, Field, Input } from "../components/ui";
import { ApiError, api } from "../lib/api";

function AuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-canvas px-5 py-10">
      <div className="fixed right-4 top-[calc(1rem+env(safe-area-inset-top))] z-50">
        <ThemeToggleButton className="size-10 bg-surface/85 backdrop-blur" />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 size-[520px] -translate-x-1/2 rounded-full opacity-[0.13] blur-[120px]"
        style={{ background: "var(--color-lime)" }}
      />
      <div className="relative w-full max-w-md">
        <Link
          to="/login"
          className="mb-8 flex items-center gap-2.5 text-ink transition hover:opacity-90"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-lime text-on-primary">
            <Activity className="size-5" strokeWidth={2.5} />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold">PESU Pulse</span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-dim">
              your class, in sync
            </span>
          </span>
        </Link>

        <div className="rounded-2xl border border-line bg-surface p-6 shadow-[0_24px_60px_-40px_rgba(0,0,0,0.9)] sm:p-7">
          <span className="flex size-11 items-center justify-center rounded-xl border border-lime/25 bg-lime/10 text-lime">
            <KeyRound className="size-5" />
          </span>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>

        <p className="mt-5 flex items-start justify-center gap-1.5 text-center text-[11px] leading-relaxed text-dim">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
          Reset links are single-use, expire in 30 minutes, and sign out older
          sessions.
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/forgot-password", { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not send the reset email. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <AuthFrame
        title="Check your inbox"
        subtitle="If an account exists for that address, a reset link is on its way."
      >
        <div className="rounded-xl border border-line/70 bg-elevated/60 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-ink">
            <Mail className="size-4 text-lime" />
            {email.trim()}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            The link works once and expires in 30 minutes. Check spam if it has not
            arrived in a couple of minutes.
          </p>
        </div>
        <div className="mt-5 space-y-3">
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => setSent(false)}
          >
            Use a different email
          </Button>
          <Link
            to="/login"
            className="flex items-center justify-center gap-1.5 text-xs text-sky hover:underline"
          >
            <ArrowLeft className="size-3.5" /> Back to sign in
          </Link>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Forgot your password?"
      subtitle="Enter the email on your account and we'll send a secure reset link."
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
            autoFocus
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" loading={busy} className="w-full">
          Send reset link
          <ArrowRight className="size-4" />
        </Button>
      </form>

      <div className="mt-5 border-t border-line/70 pt-4 text-center">
        <Link to="/login" className="text-xs text-sky hover:underline">
          Remembered it? Sign in
        </Link>
      </div>
    </AuthFrame>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await api.post("/auth/reset-password", { token, password });
      setDone(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not reset the password. Request a new link.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthFrame
        title="This link is incomplete"
        subtitle="Open the reset link from your email exactly as it was sent."
      >
        <Link to="/forgot-password">
          <Button className="w-full">
            Request a new link <ArrowRight className="size-4" />
          </Button>
        </Link>
      </AuthFrame>
    );
  }

  if (done) {
    return (
      <AuthFrame
        title="Password updated"
        subtitle="Your new password is active. Older sessions have been signed out."
      >
        <div className="flex items-start gap-3 rounded-xl border border-lime/25 bg-lime/[0.07] p-4">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-lime" />
          <p className="text-xs leading-relaxed text-muted">
            You can now sign in with the new password. The reset link cannot be used
            again.
          </p>
        </div>
        <Link to="/login" className="mt-5 block">
          <Button className="w-full">
            Sign in <ArrowRight className="size-4" />
          </Button>
        </Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Choose a new password"
      subtitle="Pick something you have not used before. At least 8 characters."
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password">
          <Input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            autoComplete="new-password"
            minLength={8}
            required
            autoFocus
          />
        </Field>
        <Field label="Confirm password">
          <Input
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder="••••••••"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" loading={busy} className="w-full">
          Update password <ArrowRight className="size-4" />
        </Button>
      </form>

      <div className="mt-5 border-t border-line/70 pt-4 text-center">
        <Link to="/forgot-password" className="text-xs text-sky hover:underline">
          Link expired? Request a new one
        </Link>
      </div>
    </AuthFrame>
  );
}
