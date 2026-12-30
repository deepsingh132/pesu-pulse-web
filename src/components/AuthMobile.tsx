import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  Ticket,
  User,
} from "lucide-react";
import {
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

import { LOGIN_FEATURES } from "../lib/loginFeatures";
import { DISPLAY_NAME_MAX_LENGTH } from "../lib/registration";
import { useTheme } from "../lib/theme";
import { Button, cx } from "./ui";

function MobileBackdrop() {
  return (
    <div aria-hidden="true" className="auth-mobile-backdrop">
      <span className="auth-mobile-glow auth-mobile-glow--lime" />
      <span className="auth-mobile-glow auth-mobile-glow--sky" />
      <span className="auth-mobile-glow auth-mobile-glow--violet" />
    </div>
  );
}

function MobileThemeToggle() {
  const { resolved, mode, toggle } = useTheme();
  const next = resolved === "light" ? "dark" : "light";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next} mode`}
      data-tooltip={`${resolved === "light" ? "Light" : "Dark"} mode${
        mode === "system" ? " (system)" : ""
      } — switch to ${next}`}
      className="absolute right-[18px] top-[16px] z-20 flex size-11 items-center justify-center rounded-full"
    >
      <span className="auth-mobile-toggle flex size-10 items-center justify-center rounded-full border border-line text-muted transition hover:text-ink">
        {resolved === "light" ? (
          <Sun className="size-[18px]" aria-hidden="true" />
        ) : (
          <Moon className="size-[18px]" aria-hidden="true" />
        )}
      </span>
    </button>
  );
}

function MobileHeader() {
  return (
    <header className="relative px-5 pt-5">
      <div className="flex items-start gap-2">
        <span className="auth-mobile-mark flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-lime text-on-primary">
          <Activity className="size-5" strokeWidth={2.5} aria-hidden="true" />
        </span>
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold leading-[18px] tracking-[-0.15px] text-ink">
            PESU Pulse
          </span>
          <span className="mt-[2px] text-[8px] font-semibold uppercase leading-[10px] tracking-[1.3px] text-dim">
            Your class, in sync
          </span>
        </span>
      </div>
      <MobileThemeToggle />
    </header>
  );
}

function PulseTrace({
  dimmed = false,
  className = "",
}: {
  dimmed?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 350 28"
      className={cx("block h-7 w-[calc(100%-40px)] text-lime", className)}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 19H30L35 9L42 29L50 5L58 25L64 15L68 19H108"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={dimmed ? 0.32 : 1}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M112 19H338"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity={dimmed ? 0.1024 : 0.32}
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="344"
        cy="19"
        r="2.2"
        fill="currentColor"
        opacity={dimmed ? 0.32 : 1}
      />
    </svg>
  );
}

function MobileAuthPage({ children }: { children: ReactNode }) {
  return (
    <div className="auth-mobile relative min-h-dvh w-full overflow-x-hidden bg-canvas text-ink">
      <div className="relative mx-auto min-h-dvh w-full max-w-[430px]">
        <MobileBackdrop />
        <div className="relative z-10 flex min-h-dvh w-full flex-col">
          {children}
        </div>
      </div>
    </div>
  );
}

function MobileCapabilityStrip({ className = "" }: { className?: string }) {
  return (
    <div
      role="group"
      aria-label="Pulse capabilities"
      className={cx(
        "auth-mobile-capabilities mx-5 grid h-[52px] grid-cols-4 items-center rounded-[16px] border border-line",
        className,
      )}
    >
      {LOGIN_FEATURES.map(({ icon: Icon, short, tone }, index) => (
        <span
          key={short}
          className={cx(
            "relative flex h-full items-center justify-center gap-[6px] text-[10.5px] font-medium leading-[15px] text-ink",
            index > 0 &&
              "before:absolute before:left-0 before:top-1/2 before:h-5 before:w-px before:-translate-y-1/2 before:bg-line before:content-['']",
          )}
        >
          <Icon
            className={cx("size-4 shrink-0", tone)}
            aria-hidden="true"
            strokeWidth={1.8}
          />
          <span>{short}</span>
        </span>
      ))}
    </div>
  );
}

function MobileAuthDock({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cx(
        "auth-mobile-dock relative mx-4 rounded-[28px] border border-line",
        className,
      )}
    >
      <span aria-hidden="true" className="auth-mobile-dock-hairline" />
      {children}
    </section>
  );
}

function MobileFooter({ className = "" }: { className?: string }) {
  return (
    <p
      className={cx(
        "px-5 text-center text-[9.5px] font-normal leading-[13px] text-dim",
        className,
      )}
    >
      Unofficial project, not affiliated with PESU University.
    </p>
  );
}

function MobileModeTabs({
  mode,
  onChange,
}: {
  mode: "login" | "register";
  onChange: (mode: "login" | "register") => void;
}) {
  const tabs = [
    ["login", "Sign in"],
    ["register", "Create account"],
  ] as const;
  return (
    <div
      className="flex h-10 rounded-[12px] border border-line bg-canvas p-[3px]"
      role="group"
      aria-label="Authentication mode"
    >
      {tabs.map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={mode === key}
          className={cx(
            "h-8 flex-1 rounded-[9px] border text-[12px] font-semibold leading-[15px] transition",
            mode === key
              ? "auth-mobile-tab-active border-line bg-elevated text-ink"
              : "border-transparent text-muted hover:text-ink",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function MobileField({
  label,
  htmlFor,
  hint,
  hintClassName = "mt-[2px]",
  trailing,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  hintClassName?: string;
  trailing?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <div className="mb-px flex h-[13px] items-center justify-between gap-3">
        <label
          htmlFor={htmlFor}
          className="text-[10px] font-semibold uppercase leading-[13px] tracking-[0.8px] text-dim"
        >
          {label}
        </label>
        {trailing}
      </div>
      {children}
      {hint ? (
        <p
          className={cx(
            "text-[9.8px] font-normal leading-[13px] text-dim",
            hintClassName,
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type MobileInputProps = InputHTMLAttributes<HTMLInputElement> & {
  icon: LucideIcon;
  iconClassName?: string;
  trailing?: ReactNode;
};

function MobileInput({
  icon: Icon,
  iconClassName,
  trailing,
  className,
  ...props
}: MobileInputProps) {
  return (
    <div className="relative">
      <Icon
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute left-[13px] top-1/2 size-4 -translate-y-1/2",
          iconClassName ?? "text-dim",
        )}
        strokeWidth={1.8}
      />
      <input
        {...props}
        className={cx(
          "auth-mobile-input w-full rounded-[12px] border border-line bg-elevated pl-[39px] text-ink transition placeholder:text-dim",
          trailing ? "pr-[42px]" : "pr-3",
          className,
        )}
      />
      {trailing ? (
        <div className="absolute right-[7px] top-1/2 flex -translate-y-1/2 items-center">
          {trailing}
        </div>
      ) : null}
    </div>
  );
}

function PasswordToggle({
  shown,
  onToggle,
}: {
  shown: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="relative flex size-8 items-center justify-center rounded-lg text-dim transition hover:text-ink before:absolute before:-inset-1.5 before:content-['']"
    >
      {shown ? (
        <EyeOff className="size-4" aria-hidden="true" strokeWidth={1.8} />
      ) : (
        <Eye className="size-4" aria-hidden="true" strokeWidth={1.8} />
      )}
      <span className="sr-only">{shown ? "Hide password" : "Show password"}</span>
    </button>
  );
}

function MobileErrorBanner({
  message,
  className = "",
}: {
  message: string;
  className?: string;
}) {
  return (
    <p
      role="alert"
      className={cx(
        "flex min-h-9 items-center gap-2 rounded-[10px] border border-danger-border bg-danger-bg px-3 py-2 text-[11px] font-medium leading-[15px] text-danger",
        className,
      )}
    >
      <CircleAlert
        className="size-3.5 shrink-0"
        aria-hidden="true"
        strokeWidth={2}
      />
      <span>{message}</span>
    </p>
  );
}

function MobileTrustRow({ text }: { text: string }) {
  return (
    <div className="relative mt-[10px] flex h-[14px] items-start justify-between gap-2">
      <ShieldCheck
        className="absolute left-0 top-[3px] size-3.5 text-dim"
        aria-hidden="true"
        strokeWidth={1.8}
      />
      <p className="min-w-0 pl-5 text-[10.5px] font-normal leading-[14px] text-dim">
        {text}
      </p>
      <Link
        to="/trust"
        className="shrink-0 text-[11px] font-medium leading-[14px] text-sky hover:underline"
      >
        Trust &amp; privacy →
      </Link>
    </div>
  );
}

export interface MobileLoginViewProps {
  mode: "login" | "register";
  onModeChange: (mode: "login" | "register") => void;
  email: string;
  onEmailChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  displayName: string;
  onDisplayNameChange: (value: string) => void;
  invite: string;
  onInviteChange: (value: string) => void;
  busy: boolean;
  error: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  passkeyAvailable: boolean;
  passkeyBusy: boolean;
  onPasskey: () => void;
}

export function MobileLoginView({
  mode,
  onModeChange,
  email,
  onEmailChange,
  password,
  onPasswordChange,
  displayName,
  onDisplayNameChange,
  invite,
  onInviteChange,
  busy,
  error,
  onSubmit,
  passkeyAvailable,
  passkeyBusy,
  onPasskey,
}: MobileLoginViewProps) {
  const register = mode === "register";
  const loginError = !register && Boolean(error);
  const [showPassword, setShowPassword] = useState(false);
  const inviteFilled = invite.trim().length > 0;

  function changeMode(next: "login" | "register") {
    setShowPassword(false);
    onModeChange(next);
  }

  return (
    <MobileAuthPage>
      <MobileHeader />
      <PulseTrace className="mx-5 mt-[22px]" />
      <h1 className="mx-5 -mt-1 text-[31px] font-semibold leading-[34px] tracking-[-0.9px] text-ink">
        Your whole semester,{" "}
        <br />
        on one pulse<span className="text-lime">.</span>
      </h1>
      {!register ? <MobileCapabilityStrip className="mt-[26px]" /> : null}

      <MobileAuthDock
        className={cx(
          "px-[17px] pt-[15px]",
          register
            ? "mt-[26px] pb-6"
            : loginError
              ? "mt-4 pb-[22px]"
              : "mt-6 pb-[26px]",
        )}
      >
        <MobileModeTabs mode={mode} onChange={changeMode} />
        <h2 className="mt-[14px] text-[22px] font-semibold leading-[27px] tracking-[-0.3px] text-ink">
          {register ? "Create your account" : "Welcome back"}
        </h2>
        <p className="mt-[3px] max-w-[320px] text-[11.5px] font-normal leading-[16.5px] text-muted">
          {register
            ? "Verify your email, then sign in with your new account."
            : "Sign in to pick up your classes, exams, materials and study decks."}
        </p>

        <form
          onSubmit={onSubmit}
          className={cx(
            "flex flex-col",
            register ? "mt-[15.5px]" : "mt-[13px]",
          )}
        >
          <div className={cx("flex flex-col", !register && "gap-3")}>
            {register ? (
              <MobileField
                label="Your name"
                htmlFor="auth-mobile-name"
                hint="Required. Shown on your profile and to classmates."
                hintClassName="mt-1"
              >
                <MobileInput
                  id="auth-mobile-name"
                  icon={User}
                  value={displayName}
                  onChange={(event) => onDisplayNameChange(event.target.value)}
                  placeholder="Aarav Sharma"
                  autoComplete="name"
                  maxLength={DISPLAY_NAME_MAX_LENGTH}
                  required
                  className="h-11"
                />
              </MobileField>
            ) : null}

            <MobileField
              label="Email"
              htmlFor="auth-mobile-email"
              className={register ? "mt-[9px]" : undefined}
            >
              <MobileInput
                id="auth-mobile-email"
                icon={Mail}
                type="email"
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                className={register || loginError ? "h-11" : "h-[46px]"}
              />
            </MobileField>

            <MobileField
              label="Password"
              htmlFor="auth-mobile-password"
              className={register ? "mt-[10px]" : undefined}
              hint={register ? "At least 8 characters." : undefined}
              hintClassName="mt-1"
              trailing={
                register ? undefined : (
                  <Link
                    to="/forgot-password"
                    className="relative text-[11px] font-medium leading-[14px] text-sky before:absolute before:-inset-1 before:content-[''] hover:underline"
                  >
                    Forgot password?
                  </Link>
                )
              }
            >
              <MobileInput
                id="auth-mobile-password"
                icon={Lock}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => onPasswordChange(event.target.value)}
                placeholder="••••••••"
                autoComplete={register ? "new-password" : "current-password"}
                minLength={register ? 8 : 1}
                required
                trailing={
                  <PasswordToggle
                    shown={showPassword}
                    onToggle={() => setShowPassword((value) => !value)}
                  />
                }
                className={register || loginError ? "h-11" : "h-[46px]"}
              />
            </MobileField>

            {register ? (
              <MobileField
                label="Invite code"
                htmlFor="auth-mobile-invite"
                className="mt-[9px]"
                hintClassName="mt-1"
                trailing={
                  <span className="text-[9.5px] font-normal leading-[13px] text-dim">
                    Optional
                  </span>
                }
                hint={
                  inviteFilled
                    ? "Personal invite from a classmate. Admin approval still applies."
                    : "Ask the admin or a classmate for one. Leave blank only if registration is open."
                }
              >
                <MobileInput
                  id="auth-mobile-invite"
                  icon={Ticket}
                  iconClassName={inviteFilled ? "text-lime" : "text-dim"}
                  value={invite}
                  onChange={(event) => onInviteChange(event.target.value)}
                  placeholder="e.g. K7QM3XPZ"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className={cx(
                    "h-11 tracking-[0.6px]",
                    inviteFilled && "auth-mobile-input--invite",
                  )}
                  trailing={
                    inviteFilled ? (
                      <span className="flex size-8 items-center justify-center">
                        <Check
                          className="size-4 text-lime"
                          aria-hidden="true"
                          strokeWidth={2.2}
                        />
                      </span>
                    ) : undefined
                  }
                />
              </MobileField>
            ) : null}
          </div>

          {error ? (
            <MobileErrorBanner message={error} className="mt-[10px]" />
          ) : null}

          <Button
            type="submit"
            loading={busy}
            disabled={passkeyBusy}
            className={cx(
              "auth-mobile-cta h-12 w-full rounded-[12px] px-4 text-[14px]",
              error
                ? "mt-[14px]"
                : register
                  ? "mt-[15px]"
                  : "mt-[18px]",
            )}
          >
            {register ? "Create account" : "Sign in"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>

          {!register && passkeyAvailable ? (
            <>
              <div className="mt-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-dim">
                <span className="h-px flex-1 bg-line" />
                or
                <span className="h-px flex-1 bg-line" />
              </div>
              <Button
                type="button"
                variant="secondary"
                loading={passkeyBusy}
                disabled={busy}
                onClick={onPasskey}
                className="auth-mobile-cta mt-3 h-12 w-full rounded-[12px] px-4 text-[13px]"
              >
                <Fingerprint className="size-4" aria-hidden="true" />
                Sign in with passkey
              </Button>
              <p className="mt-2 text-center text-[10px] leading-[14px] text-dim">
                Use fingerprint, face or device unlock
              </p>
            </>
          ) : null}
        </form>

        <div className="mt-4 h-px w-full bg-line" />
        <MobileTrustRow text="New accounts need admin approval." />
      </MobileAuthDock>

      <MobileFooter className="mt-[14px]" />
    </MobileAuthPage>
  );
}

function MobileOtpBoxes({
  value,
  onChange,
  onRecoveryPaste,
}: {
  value: string;
  onChange: (value: string) => void;
  onRecoveryPaste: (value: string) => void;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = value.replace(/\D/g, "").slice(0, 6);

  function focusIndex(index: number) {
    const input = refs.current[Math.max(0, Math.min(5, index))];
    if (!input) return;
    input.focus();
  }

  function handleChange(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      if (index < digits.length) {
        onChange(digits.slice(0, index));
        focusIndex(Math.max(0, index - 1));
      }
      return;
    }
    if (cleaned.length > 1) {
      const next = (digits.slice(0, index) + cleaned).slice(0, 6);
      onChange(next);
      if (next.length < 6) focusIndex(next.length);
      return;
    }
    if (index > digits.length) {
      const next = (digits + cleaned).slice(0, 6);
      onChange(next);
      if (next.length < 6) focusIndex(next.length);
      return;
    }
    const next = (
      digits.slice(0, index) +
      cleaned +
      digits.slice(index + 1)
    ).slice(0, 6);
    onChange(next);
    if (index < 5) focusIndex(index + 1);
  }

  function handleKeyDown(
    index: number,
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (index < digits.length) {
        onChange(digits.slice(0, index) + digits.slice(index + 1));
        focusIndex(Math.max(0, index - 1));
      } else if (digits.length > 0) {
        onChange(digits.slice(0, -1));
        focusIndex(digits.length - 2);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusIndex(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusIndex(index + 1);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = (event.clipboardData?.getData("text") ?? "").trim();
    if (!text) return;
    event.preventDefault();
    if (/[^0-9]/.test(text) || text.length > 6) {
      onRecoveryPaste(text);
      return;
    }
    const next = text.replace(/\D/g, "").slice(0, 6);
    if (!next) return;
    onChange(next);
    focusIndex(next.length - 1);
  }

  return (
    <div
      className="mx-auto flex w-full max-w-[304px] items-center justify-center gap-2"
      role="group"
      aria-label="6-digit authenticator code"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <input
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          value={digits[index] ?? ""}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={(event) => handlePaste(event)}
          onFocus={(event) => event.currentTarget.select()}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={1}
          aria-label={`Digit ${index + 1} of 6`}
          autoFocus={index === 0}
          className="auth-mobile-otp h-[52px] w-full min-w-0 flex-1 rounded-[12px] border border-line bg-elevated"
        />
      ))}
    </div>
  );
}

export interface MobileMfaViewProps {
  otp: string;
  onOtpChange: (value: string) => void;
  error: string | null;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onReset: () => void;
}

export function MobileMfaView({
  otp,
  onOtpChange,
  error,
  busy,
  onSubmit,
  onReset,
}: MobileMfaViewProps) {
  const [recoveryMode, setRecoveryMode] = useState(false);
  const digits = otp.replace(/\D/g, "");
  const codeReady = recoveryMode
    ? otp.trim().length >= 6
    : digits.length === 6;

  function switchToRecovery(code = "") {
    setRecoveryMode(true);
    onOtpChange(code);
  }

  function switchToTotp() {
    setRecoveryMode(false);
    onOtpChange("");
  }

  function handleReset() {
    setRecoveryMode(false);
    onReset();
  }

  return (
    <MobileAuthPage>
      <MobileHeader />
      <PulseTrace className="mx-5 mt-[26px]" />
      <h1 className="mx-5 -mt-1 text-[31px] font-semibold leading-[34px] tracking-[-0.9px] text-ink">
        Two-factor{" "}
        <br />
        verification.
      </h1>
      <p className="mx-5 mt-3 max-w-[334px] text-[11.5px] font-normal leading-[16.5px] text-muted">
        Enter the 6-digit code from your authenticator app, or one of your saved
        recovery codes.
      </p>

      <MobileAuthDock className="mt-[39px] px-[17px] pb-[22px] pt-[17px]">
        <div className="flex size-11 items-center justify-center rounded-[14px] border border-[var(--auth-lime-border)] bg-[var(--auth-lime-tint-12)]">
          <KeyRound
            className="size-5 text-lime"
            aria-hidden="true"
            strokeWidth={2}
          />
        </div>
        <h2 className="mt-4 text-[20px] font-semibold leading-[25px] tracking-[-0.2px] text-ink">
          Enter your code
        </h2>

        <form id="auth-mobile-mfa-form" onSubmit={onSubmit}>
          <p className="mt-[3px] text-[11.5px] font-normal leading-[16.5px] text-muted">
            {recoveryMode ? (
              <>
                Enter one of your saved recovery codes.{" "}
                <button
                  type="button"
                  onClick={switchToTotp}
                  className="auth-mobile-linklike"
                >
                  Use authenticator code
                </button>
              </>
            ) : (
              <>
                6 digits from your authenticator app or a{" "}
                <button
                  type="button"
                  onClick={() => switchToRecovery("")}
                  className="auth-mobile-linklike"
                >
                  recovery code
                </button>
                .
              </>
            )}
          </p>

          <div className="mt-[17.5px]">
            {recoveryMode ? (
              <div className="relative">
                <KeyRound
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[13px] top-1/2 size-4 -translate-y-1/2 text-dim"
                  strokeWidth={1.8}
                />
                <input
                  id="auth-mobile-recovery-code"
                  aria-label="Recovery code"
                  value={otp}
                  onChange={(event) =>
                    onOtpChange(event.target.value.toUpperCase())
                  }
                  placeholder="XXXXX-XXXXX"
                  autoComplete="one-time-code"
                  autoCapitalize="characters"
                  spellCheck={false}
                  autoFocus
                  className="auth-mobile-input h-[52px] w-full rounded-[12px] border border-line bg-elevated pl-[39px] pr-3 tracking-[0.6px] text-ink transition placeholder:text-dim"
                />
              </div>
            ) : (
              <MobileOtpBoxes
                value={otp}
                onChange={onOtpChange}
                onRecoveryPaste={switchToRecovery}
              />
            )}
          </div>

          {error ? (
            <MobileErrorBanner message={error} className="mt-[10px]" />
          ) : null}

          <button
            type="button"
            onClick={handleReset}
            className="mt-[9px] flex w-fit items-center gap-1.5 rounded-md text-[11.5px] font-medium leading-[15px] text-sky transition hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" strokeWidth={2} />
            Use a different account
          </button>

          <Button
            type="submit"
            loading={busy}
            disabled={!codeReady}
            className={cx(
              "auth-mobile-cta h-12 w-full rounded-[12px] px-4 text-[14px]",
              error ? "mt-[14px]" : "mt-[16px]",
            )}
          >
            Verify account
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </form>

        <div className="mt-4 h-px w-full bg-line" />
        <MobileTrustRow text="Two-factor protects your account." />
      </MobileAuthDock>

      <MobileFooter className="mt-[14px]" />
    </MobileAuthPage>
  );
}
