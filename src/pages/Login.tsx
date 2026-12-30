import {
  Activity,
  ArrowRight,
  Fingerprint,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";

import { MobileLoginView, MobileMfaView } from "../components/AuthMobile";
import { ThemeToggleButton } from "../components/ThemeToggle";
import { Button, Field, Input } from "../components/ui";
import { useAuth } from "../context/Auth";
import { ApiError } from "../lib/api";
import { LOGIN_FEATURES } from "../lib/loginFeatures";
import { isPasskeySupported, passkeyErrorMessage } from "../lib/passkeys";
import {
  DISPLAY_NAME_MAX_LENGTH,
  normalizeDisplayName,
  validateDisplayName,
} from "../lib/registration";
import { useIsMobile } from "../lib/useIsMobile";

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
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
  );
}

const PULSE_PATH = "M0 7h15l2.5-5 3.5 10 4-12 4 10 3-5 2 2H54";

function PulseMark() {
  const stroke = {
    d: PULSE_PATH,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg
      width="54"
      height="14"
      viewBox="0 0 54 14"
      aria-hidden="true"
      className="shrink-0 text-lime"
    >
      <path {...stroke} className="auth-pulse-base" />
      <path {...stroke} pathLength={1} className="auth-pulse-trace" />
    </svg>
  );
}

export function LoginPage() {
  const { user, login, loginWithPasskey, register, verifyMfa } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isMobile = useIsMobile(1024);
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
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);
  const passkeyAvailable = mode === "login" && isPasskeySupported();

  if (user) return <Navigate to={next} replace />;

  async function passkeySignIn() {
    setPasskeyBusy(true);
    setError(null);
    try {
      await loginWithPasskey();
      navigate(next, { replace: true });
    } catch (err) {
      setError(passkeyErrorMessage(err));
    } finally {
      setPasskeyBusy(false);
    }
  }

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
    if (isMobile) {
      return (
        <MobileMfaView
          otp={otp}
          onOtpChange={setOtp}
          error={error}
          busy={mfaBusy}
          onSubmit={verify}
          onReset={() => {
            setChallenge(null);
            setOtp("");
            setError(null);
          }}
        />
      );
    }
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas px-5 py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-36 left-1/2 size-[460px] -translate-x-1/2 rounded-full opacity-[0.12] blur-[120px]"
          style={{ background: "var(--color-lime)" }}
        />
        <div className="fixed right-4 top-[calc(1rem+env(safe-area-inset-top))] z-50">
          <ThemeToggleButton className="size-10 bg-surface/85 backdrop-blur" />
        </div>
        <div className="relative w-full max-w-sm">
          <div className="mb-8">
            <Brand />
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-[0_24px_60px_-40px_rgba(0,0,0,0.6)]">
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

  if (isMobile) {
    return (
      <MobileLoginView
        mode={mode}
        onModeChange={(nextMode) => {
          setMode(nextMode);
          setError(null);
        }}
        email={email}
        onEmailChange={setEmail}
        password={password}
        onPasswordChange={setPassword}
        displayName={displayName}
        onDisplayNameChange={setDisplayName}
        invite={invite}
        onInviteChange={setInvite}
        busy={busy}
        error={error}
        onSubmit={submit}
        passkeyAvailable={passkeyAvailable}
        passkeyBusy={passkeyBusy}
        onPasskey={() => void passkeySignIn()}
      />
    );
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-canvas lg:grid-cols-[1.08fr_1fr]">
      <div className="fixed right-4 top-[calc(1rem+env(safe-area-inset-top))] z-50">
        <ThemeToggleButton className="size-10 bg-surface/85 backdrop-blur" />
      </div>

      <div className="relative hidden overflow-hidden border-r border-line bg-surface px-6 py-9 lg:grid lg:grid-rows-[1fr_auto_1fr] xl:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-28 top-[20%] size-[440px] rounded-full opacity-[0.16] blur-[120px]"
          style={{ background: "var(--color-lime)" }}
        />
        <div className="relative mx-auto w-full max-w-lg self-start">
          <Brand />
        </div>

        <div className="relative mx-auto w-full max-w-lg py-8">
          <h1 className="text-[2.2rem] font-semibold leading-[1.12] tracking-tight xl:text-[2.7rem]">
            Your whole semester,{" "}
            <br />
            on one pulse<span className="text-lime">.</span>
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Attendance, exam seating, materials, flashcards and classmates —
            synced from PESU Academy and organised around what&rsquo;s next.
          </p>

          <div className="mt-8 rounded-2xl border border-line bg-canvas/55">
            <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-2.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink">
                Everything in one place
              </span>
              <PulseMark />
            </div>
            <div className="relative px-4 py-1.5">
              <span
                aria-hidden="true"
                className="absolute bottom-8 left-8 top-8 w-px -translate-x-1/2 bg-line"
              />
              {LOGIN_FEATURES.map(({ icon: Icon, title, body, tone }) => (
                <div key={title} className="relative flex gap-3 py-2.5">
                  <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-lime">
                    <Icon className={`size-[15px] ${tone}`} strokeWidth={2} />
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className="text-[13px] font-medium leading-tight text-ink">
                      {title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                      {body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="relative mx-auto w-full max-w-lg self-end text-[11px] leading-relaxed text-dim">
          Unofficial project, not affiliated with PESU University.{" "}
          <Link to="/trust" className="text-sky hover:underline">
            See how your data is handled →
          </Link>
        </p>
      </div>

      <div className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Brand />
            <h1 className="mt-5 text-[1.7rem] font-semibold leading-[1.15] tracking-tight">
              Your whole semester, on one pulse
              <span className="text-lime">.</span>
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Attendance, exams, materials, study and classmates — synced from
              PESU Academy.
            </p>
          </div>

          <div className="mb-7 grid grid-cols-2 rounded-xl border border-line bg-canvas p-1">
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
                aria-pressed={mode === key}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  mode === key
                    ? "bg-elevated text-ink shadow-[inset_0_0_0_1px_var(--color-line)]"
                    : "text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <h2 className="text-2xl font-semibold tracking-tight">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {mode === "login"
              ? "Sign in to pick up your classes, exams, materials and study decks."
              : "Verify your email, then sign in with your new account."}
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "register" ? (
              <Field
                label="Your name"
                hint="Required. Shown on your profile and to classmates."
              >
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

            <Button
              type="submit"
              loading={busy}
              disabled={passkeyBusy}
              className="w-full"
            >
              {mode === "login" ? "Sign in" : "Create account"}
              <ArrowRight className="size-4" />
            </Button>

            {passkeyAvailable ? (
              <>
                <div className="flex items-center gap-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
                  <span className="h-px flex-1 bg-line" />
                  or
                  <span className="h-px flex-1 bg-line" />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  loading={passkeyBusy}
                  disabled={busy}
                  onClick={() => void passkeySignIn()}
                  className="w-full"
                >
                  <Fingerprint className="size-4" aria-hidden="true" />
                  Sign in with passkey
                </Button>
                <p className="-mt-2 text-center text-[10px] leading-4 text-dim">
                  Use fingerprint, face or device unlock
                </p>
              </>
            ) : null}
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line/70 pt-4 text-[11px] leading-relaxed text-dim">
            <p className="flex items-start gap-1.5">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
              <span>New accounts need admin approval before features unlock.</span>
            </p>
            <Link
              to="/trust"
              className="inline-flex items-center gap-1.5 font-medium text-sky hover:underline"
            >
              Trust &amp; privacy →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
