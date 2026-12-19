import {
  Activity,
  ArrowRight,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";

import { ThemeToggleButton } from "../components/ThemeToggle";
import { Button, Field, Input } from "../components/ui";
import { useAuth } from "../context/Auth";
import { ApiError } from "../lib/api";
import {
  DISPLAY_NAME_MAX_LENGTH,
  normalizeDisplayName,
  validateDisplayName,
} from "../lib/registration";

export function LoginPage() {
  const { user, login, register, verifyMfa } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const invitedCode = (searchParams.get("invite") ?? "").trim().toUpperCase();
  const rawNext = searchParams.get("next") || "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const [mode, setMode] = useState<"login" | "register">(
    invitedCode ? "register" : "login",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [invite, setInvite] = useState(invitedCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);

  if (user) return <Navigate to={next} replace />;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const normalizedName = normalizeDisplayName(displayName);
    if (mode === "register") {
      const nameError = validateDisplayName(displayName);
      if (nameError) {
        setError(nameError);
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") {
        const result = await login(email, password);
        if ("challenge" in result) {
          setChallenge(result.challenge);
          setOtp("");
          return;
        }
      } else {
        await register({
          email,
          password,
          display_name: normalizedName,
          invite_code: invite,
        });
      }
      navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    if (!challenge) return;
    setMfaBusy(true);
    setError(null);
    try {
      await verifyMfa(challenge, otp);
      navigate(next, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "That code could not be verified.",
      );
    } finally {
      setMfaBusy(false);
    }
  }

  if (challenge) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-lime text-on-primary">
              <Activity className="size-5" strokeWidth={2.5} />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold">PESU Pulse</span>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-dim">
                your class, in sync
              </span>
            </span>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6">
            <span className="flex size-11 items-center justify-center rounded-xl border border-lime/25 bg-lime/10 text-lime">
              <KeyRound className="size-5" />
            </span>
            <h1 className="mt-4 text-xl font-semibold tracking-tight">
              Two-factor verification
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Enter the 6-digit code from your authenticator app, or one of your
              saved recovery codes.
            </p>

            <form onSubmit={verify} className="mt-6 space-y-4">
              <Field label="Authenticator code">
                <Input
                  value={otp}
                  onChange={(event) => setOtp(event.target.value)}
                  placeholder="123456"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  autoFocus
                  required
                />
              </Field>

              {error ? (
                <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
                  {error}
                </p>
              ) : null}

              <Button type="submit" loading={mfaBusy} className="w-full">
                Verify <ArrowRight className="size-4" />
              </Button>
            </form>

            <button
              type="button"
              onClick={() => {
                setChallenge(null);
                setOtp("");
                setError(null);
              }}
              className="mt-5 text-[11px] text-dim hover:text-ink"
            >
              Use a different account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="fixed right-4 top-[calc(1rem+env(safe-area-inset-top))] z-50">
        <ThemeToggleButton className="size-10 bg-surface/85 backdrop-blur" />
      </div>
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-surface px-12 py-10 lg:flex">
        <div
          className="pointer-events-none absolute -left-24 top-1/3 size-[420px] rounded-full opacity-20 blur-[110px]"
          style={{ background: "var(--color-lime)" }}
        />
        <div className="relative flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-lime text-on-primary">
            <Activity className="size-5" strokeWidth={2.5} />
          </span>
          <span>
            <span className="block text-sm font-semibold">PESU Pulse</span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-dim">
              your class, in sync
            </span>
          </span>
        </div>

        <div className="relative max-w-lg">
          <h1 className="text-4xl font-semibold leading-[1.12] tracking-tight">
            Know exactly how many classes you can{" "}
            <span className="text-lime">skip</span>.
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-muted">
            PESU Pulse mirrors your PESU Academy attendance every 15 minutes,
            turns it into a per-subject bunk budget, and mails you a briefing
            before you leave for college.
          </p>

          <div className="mt-10 space-y-4">
            {[
              ["Live bunk maths", "Targets, projections and recovery plans per subject."],
              ["Daily email brief", "Overall %, every subject, today's classes."],
              ["Instant absence alerts", "An email the moment a lecture is marked absent."],
            ].map(([title, body]) => (
              <div key={title} className="flex items-start gap-3">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-lime" />
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-xs text-muted">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[11px] leading-relaxed text-dim">
          Unofficial project, not affiliated with PES University. PESU
          credentials are encrypted at rest with a dedicated keyring and sent to
          pesuacademy.com by our backend.{" "}
          <Link to="/trust" className="text-sky hover:underline">
            See how your data is handled →
          </Link>
        </p>
      </div>

      <div className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-xl bg-lime text-on-primary">
              <Activity className="size-5" strokeWidth={2.5} />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold">PESU Pulse</span>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-dim">
                your class, in sync
              </span>
            </span>
          </div>

          <div className="mb-6 inline-flex rounded-xl border border-line bg-surface p-1">
            {(
              [
                ["login", "Sign in"],
                ["register", "Create account"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setMode(key);
                  setError(null);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                  mode === key
                    ? "bg-elevated text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]"
                    : "text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <h2 className="text-xl font-semibold tracking-tight">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {mode === "login"
              ? "Sign in to see your bunk budget."
              : "Then link your PESU Academy login in one more step."}
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "register" ? (
              <Field label="Your name" hint="Required. Shown on your profile and leaderboards.">
                <Input
                  name="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Aarav Sharma"
                  autoComplete="name"
                  maxLength={DISPLAY_NAME_MAX_LENGTH}
                  required
                />
              </Field>
            ) : null}

            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </Field>

            <Field
              label="Password"
              hint={mode === "register" ? "At least 8 characters." : undefined}
            >
              <Input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={mode === "register" ? 8 : 1}
                required
              />
            </Field>

            {mode === "login" ? (
              <p className="-mt-2 text-right">
                <Link
                  to="/forgot-password"
                  className="text-[11px] text-sky hover:underline"
                >
                  Forgot password?
                </Link>
              </p>
            ) : null}

            {mode === "register" ? (
              <Field
                label="Invite code"
                hint={
                  invite
                    ? "Personal invite from a classmate. Admin approval still applies."
                    : "Ask the admin or a classmate for one. Leave blank only if registration is open."
                }
              >
                <Input
                  value={invite}
                  onChange={(event) => setInvite(event.target.value)}
                  placeholder="e.g. K7QM3XPZ"
                  autoCapitalize="characters"
                  spellCheck={false}
                />
              </Field>
            ) : null}

            {error ? (
              <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
                {error}
              </p>
            ) : null}

            <Button type="submit" loading={busy} className="w-full">
              {mode === "login" ? "Sign in" : "Create account"}
              <ArrowRight className="size-4" />
            </Button>
          </form>

          <div className="mt-6 space-y-2 border-t border-line/70 pt-4 text-[11px] leading-relaxed text-dim">
            <p className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" /> New accounts need approval from
              the instance admin before attendance features unlock.
            </p>
            <p className="flex items-start gap-1.5">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0" /> PESU passwords and
              tokens are encrypted at rest with a dedicated keyring, never logged,
              and only sent to PESU Academy by the backend.
            </p>
            <p className="flex items-center gap-1.5">
              <Mail className="size-3.5" /> Emails use the instance’s configured
              provider (Resend or SendGrid).
            </p>
            <Link
              to="/trust"
              className="inline-flex items-center gap-1.5 pt-1 font-medium text-sky hover:underline"
            >
              <ShieldCheck className="size-3.5" /> Read the trust &amp; privacy page
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
