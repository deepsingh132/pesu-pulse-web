import { Loader2 } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

import autocheckIcon from "../assets/access-gate/autocheck.svg";
import brandActivityIcon from "../assets/access-gate/brand-activity.svg";
import bulletCheckIcon from "../assets/access-gate/bullet-check.svg";
import clockChipIcon from "../assets/access-gate/clock-chip.svg";
import clockTileIcon from "../assets/access-gate/clock-tile.svg";
import contactMailIcon from "../assets/access-gate/contact-mail.svg";
import declinedIcon from "../assets/access-gate/declined-icon.svg";
import doneCheckIcon from "../assets/access-gate/done-check.svg";
import dotInReviewIcon from "../assets/access-gate/dot-in-review.svg";
import glowLime from "../assets/access-gate/glow-lime.svg";
import glowLimeMobile from "../assets/access-gate/glow-lime-mobile.svg";
import glowPrimary from "../assets/access-gate/glow-primary.svg";
import glowPrimaryDanger from "../assets/access-gate/glow-primary-danger.svg";
import glowPrimaryMobile from "../assets/access-gate/glow-primary-mobile.svg";
import glowSky from "../assets/access-gate/glow-sky.svg";
import mailSmallIcon from "../assets/access-gate/mail-small.svg";
import reasonInfoIcon from "../assets/access-gate/reason-info.svg";
import refreshIcon from "../assets/access-gate/refresh.svg";
import resendIcon from "../assets/access-gate/resend.svg";
import signoutIcon from "../assets/access-gate/signout.svg";
import statusDotAmberIcon from "../assets/access-gate/status-dot-amber.svg";
import statusDotDangerIcon from "../assets/access-gate/status-dot-danger.svg";
import suspendedIcon from "../assets/access-gate/suspended-icon.svg";
import verifiedCheckIcon from "../assets/access-gate/verified-check.svg";
import verifiedMailIcon from "../assets/access-gate/verified-mail.svg";
import verifyShieldIcon from "../assets/access-gate/verify-shield.svg";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { calendarDate } from "../lib/format";
import { useLowData } from "../lib/lowData";
import type { User } from "../lib/types";
import { useDocumentVisible } from "../lib/useDocumentVisible";

const PENDING_POLL_MS = 15_000;
const SETTLED_POLL_MS = 60_000;

type GateStatus = "pending" | "suspended" | "rejected";

const STATUS_LABEL: Record<GateStatus, string> = {
  pending: "Pending approval",
  suspended: "Access suspended",
  rejected: "Access declined",
};

const HEADLINE: Record<GateStatus, { title: string; body: string }> = {
  pending: {
    title: "Two quick steps to unlock PESU Pulse.",
    body: "Your account is created. Finish the two steps below and your dashboard, attendance sync and emails unlock automatically.",
  },
  suspended: {
    title: "Your access is paused.",
    body: "An administrator has suspended this account. Your saved data is still here — access resumes as soon as you're re-enabled.",
  },
  rejected: {
    title: "Your request wasn't approved.",
    body: "An admin reviewed your access request and declined it. If you think that's a mistake, contact the instance admin — they can take another look.",
  },
};

const whileYouWaitCopy = [
  "Signing in already works — approval only gates attendance syncing, dashboards and emails.",
  "Every admin decision is written to a tamper-evident audit log.",
];

const nextStepCopy: Record<"suspended" | "rejected", string[]> = {
  suspended: [
    "Nothing is deleted while your access is paused — your data is still here.",
    "Access returns automatically as soon as an admin re-enables your account.",
    "Every admin decision is written to a tamper-evident audit log.",
  ],
  rejected: [
    "Your saved data is untouched.",
    "An admin can reverse this decision if it was a mistake.",
    "Every admin decision is written to a tamper-evident audit log.",
  ],
};

const ACTION_BASE =
  "inline-flex h-[42px] w-full items-center justify-center gap-[7px] rounded-[10px] px-3.5 text-[13px] font-semibold leading-[18px] transition disabled:cursor-not-allowed disabled:opacity-60 md:h-10 md:w-auto";

const ACTION_VARIANT = {
  primary: "border border-transparent bg-lime text-on-primary hover:bg-primary-hover",
  secondary: "border border-line bg-elevated text-ink hover:bg-hover",
  surface: "border border-line bg-surface text-ink hover:bg-elevated",
} as const;

const CHIP_VARIANT: Record<"amber" | "lime", string> = {
  amber: "border-warning-border bg-warning-bg text-amber",
  lime: "border-success-border bg-success-bg text-lime",
};

function Glyph({ src, className }: { src: string; className?: string }) {
  const style: CSSProperties = {
    WebkitMaskImage: `url("${src}")`,
    maskImage: `url("${src}")`,
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskPosition: "center",
    maskPosition: "center",
    WebkitMaskSize: "contain",
    maskSize: "contain",
  };
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`inline-block shrink-0 bg-current ${className ?? ""}`}
    />
  );
}

function middleEllipsis(value: string, max = 42): string {
  if (value.length <= max) return value;
  const side = Math.max(1, Math.floor((max - 1) / 2));
  return `${value.slice(0, side)}…${value.slice(-side)}`;
}

function StatusPill({
  status,
  waiting,
}: {
  status: GateStatus;
  waiting: boolean;
}) {
  const danger = status !== "pending";
  return (
    <span
      className={`inline-flex h-[26px] shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[10.5px] font-semibold leading-4 md:h-[28px] md:px-[10px] md:text-[11px] ${
        danger
          ? "border-danger-border bg-danger-bg text-danger"
          : "border-warning-border bg-warning-bg text-amber"
      }`}
    >
      <Glyph
        src={danger ? statusDotDangerIcon : statusDotAmberIcon}
        className={`size-1.5 ${waiting ? "live-dot" : ""}`}
      />
      {STATUS_LABEL[status]}
    </span>
  );
}

function StepProgress({ step }: { step: 1 | 2 }) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <span
        aria-hidden="true"
        className={`h-1 w-[18px] rounded-full ${
          step === 1 ? "bg-amber" : "bg-lime"
        }`}
      />
      <span
        aria-hidden="true"
        className={`h-1 w-[18px] rounded-full ${
          step === 1 ? "bg-line" : "bg-amber"
        }`}
      />
      <span className="text-[10.5px] leading-[14px] text-dim md:text-[11px]">
        Step {step} of 2
      </span>
    </div>
  );
}

function StepChip({
  tone,
  children,
}: {
  tone: "amber" | "lime";
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full border px-2 text-[10.5px] font-semibold leading-4 tracking-[0.002em] whitespace-nowrap ${CHIP_VARIANT[tone]}`}
    >
      {children}
    </span>
  );
}

function EmailChip({
  email,
  verified,
}: {
  email: string;
  verified?: boolean;
}) {
  return (
    <span
      data-tooltip={email} data-tooltip-variant="overflow"
      className={`inline-flex h-[30px] max-w-full items-center gap-1.5 rounded-lg border bg-canvas px-2.5 ${
        verified ? "border-success-border" : "border-line"
      }`}
    >
      <Glyph
        src={verified ? verifiedMailIcon : mailSmallIcon}
        className={`size-[13px] ${verified ? "text-lime" : "text-sky"}`}
      />
      <span className="min-w-0 truncate text-[11.5px] font-medium leading-4 text-ink md:text-xs">
        {middleEllipsis(email, 42)}
      </span>
    </span>
  );
}

function StepConnector({ complete }: { complete?: boolean }) {
  return (
    <div aria-hidden="true" className="relative h-2 w-full md:h-2.5">
      <span
        className={`absolute left-[31px] top-0 h-full w-0.5 rounded-[1px] md:left-[38px] ${
          complete ? "bg-success-border" : "bg-line"
        }`}
      />
    </div>
  );
}

function ResendButton({
  sending,
  onResend,
}: {
  sending: boolean;
  onResend: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onResend}
      disabled={sending}
      aria-busy={sending || undefined}
      className={`${ACTION_BASE} ${ACTION_VARIANT.surface} mt-0.5`}
    >
      {sending ? (
        <Loader2 className="size-[15px] animate-spin text-lime" aria-hidden="true" />
      ) : (
        <Glyph src={resendIcon} className="size-[15px] text-lime" />
      )}
      Resend verification email
    </button>
  );
}

function StepVerify({
  email,
  sending,
  onResend,
}: {
  email: string;
  sending: boolean;
  onResend: () => void;
}) {
  return (
    <div className="flex w-full items-start gap-3 rounded-2xl border border-warning-border bg-elevated p-3.5 md:gap-3.5 md:px-[18px] md:py-4">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-warning-border bg-warning-bg text-[17px] font-bold leading-none tracking-[-0.01em] text-amber md:size-[42px] md:text-[19px]"
      >
        1
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <div className="flex w-full flex-col items-start gap-1.5 md:flex-row md:items-center md:gap-2">
          <h2 className="text-[15px] font-semibold leading-4 text-ink md:text-[15.5px]">
            Verify your email
          </h2>
          <span className="hidden min-w-0 flex-1 md:block" />
          <StepChip tone="amber">Action needed</StepChip>
        </div>
        <p className="text-xs leading-[1.5] text-muted md:text-[12.5px]">
          Open the verification link we sent to your inbox to confirm this
          address:
        </p>
        <EmailChip email={email} />
        <div className="flex w-full items-start gap-[9px] rounded-[10px] border border-line bg-canvas p-2.5">
          <Glyph
            src={verifyShieldIcon}
            className="mt-0.5 size-[15px] text-sky"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold leading-4 text-ink">
              Why we verify email
            </p>
            <p className="mt-0.5 max-w-[188px] text-[11px] leading-[1.45] text-muted md:max-w-none md:text-[11.5px]">
              It makes sure every account belongs to its own student — so
              nobody can sign up with a classmate&rsquo;s email. That&rsquo;s
              the only reason we ask.
            </p>
          </div>
        </div>
        <ResendButton sending={sending} onResend={onResend} />
      </div>
    </div>
  );
}

function StepEmailVerified({ email }: { email: string }) {
  return (
    <div className="flex w-full items-start gap-3 rounded-2xl border border-success-border bg-elevated p-3.5 md:gap-3.5 md:px-[18px] md:py-4">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-success-border bg-success-bg md:size-[42px]"
      >
        <Glyph src={verifiedCheckIcon} className="size-5 text-lime" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <div className="flex w-full flex-col items-start gap-1.5 md:flex-row md:items-center md:gap-2">
          <h2 className="text-[15px] font-semibold leading-4 text-ink md:text-[15.5px]">
            Email verified
          </h2>
          <span className="hidden min-w-0 flex-1 md:block" />
          <StepChip tone="lime">
            <Glyph src={doneCheckIcon} className="size-[11px]" />
            Done
          </StepChip>
        </div>
        <p className="text-xs leading-[1.5] text-muted md:text-[12.5px]">
          Your address is confirmed and ready for review.
        </p>
        <EmailChip email={email} verified />
      </div>
    </div>
  );
}

function StepAdminApproval({
  state,
  headingRef,
}: {
  state: "waiting" | "review";
  headingRef?: RefObject<HTMLHeadingElement | null>;
}) {
  const active = state === "review";
  return (
    <div
      className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 md:gap-3.5 md:px-[18px] md:py-4 ${
        active
          ? "border-warning-border bg-elevated"
          : "border-line bg-canvas"
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex size-9 shrink-0 items-center justify-center rounded-xl border text-[17px] font-bold leading-none tracking-[-0.01em] md:size-[42px] md:text-[19px] ${
          active
            ? "border-warning-border bg-warning-bg text-amber"
            : "border-line bg-surface text-dim"
        }`}
      >
        2
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <div className="flex w-full flex-col items-start gap-1.5 md:flex-row md:items-center md:gap-2">
          <h2
            ref={headingRef}
            tabIndex={active ? -1 : undefined}
            className="text-[15px] font-semibold leading-4 text-ink focus:outline-none md:text-[15.5px]"
          >
            Get approved by an admin
          </h2>
          <span className="hidden min-w-0 flex-1 md:block" />
          {active ? (
            <StepChip tone="amber">
              <Glyph src={dotInReviewIcon} className="size-[5px]" />
              In review
            </StepChip>
          ) : (
            <StepChip tone="amber">
              <Glyph src={clockChipIcon} className="size-[11px]" />
              15–30 min
            </StepChip>
          )}
        </div>
        <p className="text-xs leading-[1.5] text-muted md:text-[12.5px]">
          {active
            ? "Your request is with an admin now. Most accounts are approved within 15–30 minutes, and this page unlocks on its own."
            : "Once your email is verified, an admin reviews your account. It usually takes just 15–30 minutes."}
        </p>
      </div>
    </div>
  );
}

function CheckStatusButton({
  primary,
  loading,
  onClick,
}: {
  primary: boolean;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-busy={loading || undefined}
      className={`${ACTION_BASE} ${
        primary ? ACTION_VARIANT.primary : ACTION_VARIANT.secondary
      }`}
    >
      <Glyph
        src={refreshIcon}
        className={`size-[15px] ${loading ? "animate-spin" : ""} ${
          primary ? "text-on-primary" : "text-muted"
        }`}
      />
      Check status
    </button>
  );
}

function ContactAdminLink({
  href,
  primary,
}: {
  href: string;
  primary: boolean;
}) {
  return (
    <a
      href={href}
      className={`${ACTION_BASE} ${
        primary ? ACTION_VARIANT.primary : ACTION_VARIANT.secondary
      }`}
    >
      <Glyph
        src={contactMailIcon}
        className={`size-[15px] ${primary ? "text-on-primary" : "text-muted"}`}
      />
      Contact admin
    </a>
  );
}

function AmbientGlows({ tone }: { tone: "amber" | "danger" }) {
  const primary = tone === "danger" ? glowPrimaryDanger : glowPrimary;
  const primaryMobile =
    tone === "danger" ? glowPrimaryDanger : glowPrimaryMobile;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <img
        src={primaryMobile}
        alt=""
        className="access-glow absolute -top-[74px] left-1/2 h-[540px] w-[650px] max-w-none -translate-x-1/2 select-none md:hidden"
      />
      <img
        src={glowLimeMobile}
        alt=""
        className="access-glow absolute left-[calc(50%-185px)] top-[400px] h-[440px] w-[500px] max-w-none select-none md:hidden"
      />
      <img
        src={primary}
        alt=""
        className="access-glow absolute -top-[60px] left-1/2 hidden h-[760px] w-[1020px] max-w-none -translate-x-1/2 select-none md:block"
      />
      <img
        src={glowLime}
        alt=""
        className="access-glow absolute left-[calc(50%-720px)] top-[420px] hidden h-[600px] w-[800px] max-w-none select-none md:block"
      />
      <img
        src={glowSky}
        alt=""
        className="access-glow absolute left-[calc(50%+150px)] top-[410px] hidden h-[500px] w-[600px] max-w-none select-none md:block"
      />
    </div>
  );
}

export function AccessGate() {
  const { user, refresh, logout } = useAuth();
  const toast = useToast();
  const visible = useDocumentVisible();
  const { enabled: lowData } = useLowData();
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [handoff, setHandoff] = useState(false);
  const inFlight = useRef<Promise<User | null> | null>(null);
  const approvedAnnounced = useRef(false);
  const previousVerified = useRef<boolean | null>(user?.email_verified ?? null);
  const stepTwoHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const currentStatus = user
    ? user.access_status === "active"
      ? "pending"
      : user.access_status
    : null;

  const requestCheck = useCallback((): Promise<User | null> => {
    if (inFlight.current) return inFlight.current;
    const request = refresh();
    inFlight.current = request;
    void request.then(() => {
      if (inFlight.current === request) inFlight.current = null;
    });
    return request;
  }, [refresh]);

  const pollStatus = useCallback(() => {
    const request = requestCheck();
    void request.then((fresh) => {
      if (fresh?.access_status !== "active" || approvedAnnounced.current) return;
      approvedAnnounced.current = true;
      // With an admin welcome message, ApprovalWelcomeToast shows that text
      // when the active account first renders.
      if (!(fresh.status_reason ?? "").trim()) {
        toast.push("Access granted. Welcome in!", "success");
      }
    });
    return request;
  }, [requestCheck, toast]);

  // Poll while the gate is open, pause in hidden tabs, and check immediately
  // when the tab becomes visible again or the manual button is pressed.
  useEffect(() => {
    if (!currentStatus || !visible) return;
    const baseMs =
      currentStatus === "pending" ? PENDING_POLL_MS : SETTLED_POLL_MS;
    const intervalMs = lowData ? baseMs * 3 : baseMs;
    void pollStatus();
    const timer = window.setInterval(() => void pollStatus(), intervalMs);
    return () => window.clearInterval(timer);
  }, [currentStatus, visible, lowData, pollStatus]);

  // Email verification can complete in another tab. Move focus to the new
  // active step heading and play a single 240ms ease-out hand-off.
  useEffect(() => {
    if (!user) return;
    const wasVerified = previousVerified.current;
    previousVerified.current = user.email_verified;
    if (
      user.access_status === "pending" &&
      user.email_verified &&
      wasVerified === false
    ) {
      setHandoff(true);
      stepTwoHeadingRef.current?.focus({ preventScroll: true });
      const timer = window.setTimeout(() => setHandoff(false), 300);
      return () => window.clearTimeout(timer);
    }
  }, [user?.email_verified, user?.access_status]);

  if (!user) return null;
  const status: GateStatus =
    user.access_status === "suspended"
      ? "suspended"
      : user.access_status === "rejected"
        ? "rejected"
        : "pending";
  const isPending = status === "pending";
  const verified = user.email_verified;
  const danger = !isPending;
  const reason = (user.status_reason ?? "").trim();
  const pollSeconds =
    ((isPending ? PENDING_POLL_MS : SETTLED_POLL_MS) *
      (lowData ? 3 : 1)) /
    1000;
  const contactHref = user.support_email
    ? `mailto:${user.support_email}?subject=PESU%20Pulse%20access%20request`
    : null;
  const requested = user.requested_at
    ? `Requested ${calendarDate(user.requested_at)}`
    : null;

  async function checkAgain() {
    setChecking(true);
    try {
      const fresh = await pollStatus();
      if (fresh?.access_status === "active") {
        return;
      }
      if (!fresh) {
        toast.push(
          "Could not check your status right now. We'll keep trying.",
          "error",
        );
      } else if (fresh.access_status !== status) {
        toast.push("Your access status was updated.", "info");
      } else {
        toast.push("Still waiting for an admin decision.", "info");
      }
    } finally {
      setChecking(false);
    }
  }

  async function resendVerification() {
    setSending(true);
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
      setSending(false);
    }
  }

  const headline = isPending
    ? verified
      ? {
          title: "Email verified — one step left.",
          body: "Nice — your email is confirmed. An admin just needs to approve your account, and that usually takes 15–30 minutes.",
        }
      : HEADLINE.pending
    : HEADLINE[status];

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-canvas">
      <AmbientGlows tone={danger ? "danger" : "amber"} />

      <header className="relative z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-4 md:h-16 md:px-7">
        <div className="flex min-w-0 items-center gap-2 md:gap-[9px]">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-lime text-on-primary md:size-[34px] md:rounded-[10px]">
            <Glyph
              src={brandActivityIcon}
              className="size-[15px] md:size-[18px]"
            />
          </span>
          <span className="min-w-0 leading-none">
            <span className="block text-[14px] font-semibold leading-5 tracking-[-0.01em] text-ink md:text-[15px]">
              PESU Pulse
            </span>
            <span className="mt-0.5 hidden text-[8.5px] font-semibold leading-3 tracking-[0.14em] text-dim md:block">
              YOUR CLASS, IN SYNC
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[11.5px] font-medium leading-4 text-muted transition hover:border-muted/40 hover:text-ink md:h-9 md:px-3 md:text-[12.5px]"
        >
          <Glyph src={signoutIcon} className="size-[13px] md:size-[14px]" />
          Sign out
        </button>
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center px-4 pb-7 pt-4 md:pt-10">
        <section
          aria-labelledby="access-gate-title"
          className="access-card relative w-full max-w-[358px] rounded-[20px] border border-line bg-surface p-5 md:max-w-[624px] md:rounded-[24px] md:px-7 md:pb-[22px] md:pt-[26px]"
        >
          <div className="flex w-full items-center justify-between gap-3">
            <StatusPill status={status} waiting={isPending} />
            {isPending ? <StepProgress step={verified ? 2 : 1} /> : null}
          </div>

          <span
            aria-hidden="true"
            className={`mt-3.5 flex size-11 items-center justify-center rounded-xl border md:mt-4 md:size-[50px] md:rounded-[14px] ${
              danger
                ? "border-danger-border bg-danger-bg text-danger"
                : "border-warning-border bg-warning-bg text-amber"
            }`}
          >
            <Glyph
              src={
                status === "suspended"
                  ? suspendedIcon
                  : status === "rejected"
                    ? declinedIcon
                    : clockTileIcon
              }
              className="size-[21px] md:size-[23px]"
            />
          </span>

          <h1
            id="access-gate-title"
            className="mt-3 text-[22px] font-semibold leading-[1.18] tracking-[-0.008em] text-ink md:mt-3.5 md:text-[26px] md:tracking-[-0.012em]"
          >
            {headline.title}
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-[1.5] text-muted md:text-[13.5px]">
            {headline.body}
          </p>

          {isPending ? (
            <div
              className={`mt-4 w-full md:mt-5 ${
                handoff ? "access-step-handoff" : ""
              }`}
            >
              {verified ? (
                <>
                  <StepEmailVerified email={user.email} />
                  <StepConnector complete />
                  <StepAdminApproval
                    state="review"
                    headingRef={stepTwoHeadingRef}
                  />
                </>
              ) : (
                <>
                  <StepVerify
                    email={user.email}
                    sending={sending}
                    onResend={() => void resendVerification()}
                  />
                  <StepConnector />
                  <StepAdminApproval state="waiting" />
                </>
              )}
            </div>
          ) : reason ? (
            <div className="mt-4 flex w-full items-start gap-[9px] rounded-xl border border-line bg-elevated px-3 py-2.5">
              <Glyph
                src={reasonInfoIcon}
                className="mt-0.5 size-[15px] text-muted"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-semibold leading-3 tracking-[0.08em] text-dim">
                  Reason from admin
                </p>
                <p className="mt-0.5 break-words text-xs leading-[1.45] text-ink">
                  {reason}
                </p>
              </div>
            </div>
          ) : null}

          <div className="mt-4 flex w-full flex-col gap-2 md:mt-[18px] md:flex-row md:items-center">
            {isPending ? (
              <>
                <CheckStatusButton
                  primary
                  loading={checking}
                  onClick={() => void checkAgain()}
                />
                {contactHref ? (
                  <ContactAdminLink href={contactHref} primary={false} />
                ) : null}
              </>
            ) : (
              <>
                {contactHref ? (
                  <ContactAdminLink href={contactHref} primary />
                ) : null}
                <CheckStatusButton
                  primary={!contactHref}
                  loading={checking}
                  onClick={() => void checkAgain()}
                />
              </>
            )}
          </div>

          <p className="mt-2.5 flex w-full items-start gap-1.5 text-[11px] leading-[1.4] text-dim md:text-[11.5px]">
            <Glyph
              src={autocheckIcon}
              className="mt-px size-[13px] shrink-0 text-dim"
            />
            {isPending
              ? `Checked automatically every ${pollSeconds} seconds — this page unlocks as soon as you're approved.`
              : `Checked automatically every ${pollSeconds} seconds for updates.`}
          </p>

          <div className="mt-4 h-px w-full bg-line md:mt-[18px]" />

          <h2 className="mt-4 text-xs font-semibold leading-4 text-ink">
            {isPending ? "While you wait" : "What happens next"}
          </h2>
          <ul className="mt-2 space-y-1.5">
            {(isPending ? whileYouWaitCopy : nextStepCopy[status]).map(
              (item) => (
                <li key={item} className="flex items-start gap-2">
                  <Glyph
                    src={bulletCheckIcon}
                    className="mt-px size-3.5 shrink-0 text-lime"
                  />
                  <p className="text-[11.5px] leading-[1.45] text-muted md:text-xs">
                    {item}
                  </p>
                </li>
              ),
            )}
          </ul>

          <div className="mt-4 h-px w-full bg-line" />
          <div className="mt-3 flex w-full flex-col items-start gap-[3px] whitespace-nowrap text-[11px] leading-[14px] text-dim md:flex-row md:items-center md:justify-between md:gap-4">
            <p
              className="max-w-full truncate"
              data-tooltip={`Signed in as ${user.email}`} data-tooltip-variant="overflow"
            >
              Signed in as {middleEllipsis(user.email, 46)}
            </p>
            {requested ? <p className="shrink-0">{requested}</p> : null}
          </div>
        </section>

        <p className="mt-4 text-center text-[10.5px] leading-[14px] text-dim md:text-[11px]">
          Unofficial project — not affiliated with PES University.
        </p>
      </main>
    </div>
  );
}
