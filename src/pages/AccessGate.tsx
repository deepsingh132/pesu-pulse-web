import {
  Activity,
  Ban,
  CheckCircle2,
  Clock3,
  LogOut,
  Mail,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "../components/ui";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { longDate } from "../lib/format";
import { useLowData } from "../lib/lowData";
import type { User } from "../lib/types";
import { useDocumentVisible } from "../lib/useDocumentVisible";

const PENDING_POLL_MS = 15_000;
const SETTLED_POLL_MS = 60_000;

const COPY = {
  pending: {
    icon: Clock3,
    colour: "text-amber",
    ring: "border-amber/25 bg-amber/10 text-amber",
    title: "Waiting for approval",
    body: "Your account was created successfully. A developer/admin has to approve it before attendance syncing, dashboards and emails unlock.",
  },
  suspended: {
    icon: Ban,
    colour: "text-danger",
    ring: "border-danger/25 bg-danger/10 text-danger",
    title: "Access suspended",
    body: "An administrator has suspended this account. Your saved data is still there — access resumes as soon as you are re-enabled.",
  },
  rejected: {
    icon: XCircle,
    colour: "text-danger",
    ring: "border-danger/25 bg-danger/10 text-danger",
    title: "Access declined",
    body: "Your request for access was declined. If you think this is a mistake, contact the instance admin.",
  },
} as const;

export function AccessGate() {
  const { user, refresh, logout } = useAuth();
  const toast = useToast();
  const visible = useDocumentVisible();
  const { enabled: lowData } = useLowData();
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const inFlight = useRef<Promise<User | null> | null>(null);
  const approvedAnnounced = useRef(false);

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

  if (!user) return null;
  const status =
    user.access_status === "active" ? "pending" : user.access_status;
  const copy = COPY[status];
  const Icon = copy.icon;
  const pollSeconds =
    (status === "pending" ? PENDING_POLL_MS : SETTLED_POLL_MS) *
    (lowData ? 3 : 1) /
    1000;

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

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex items-center justify-between border-b border-line px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-lime text-on-primary">
            <Activity className="size-4" strokeWidth={2.5} />
          </span>
          <span className="text-sm font-semibold">PESU Pulse</span>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition hover:text-ink"
        >
          <LogOut className="size-3.5" /> Sign out
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="w-full max-w-xl">
          <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
            <div
              className={`flex size-12 items-center justify-center rounded-2xl border ${copy.ring}`}
            >
              <Icon className="size-6" />
            </div>

            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              {copy.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{copy.body}</p>

            <dl className="mt-6 grid grid-cols-1 gap-2 rounded-xl border border-line bg-elevated/40 p-4 text-xs">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-dim">Signed in as</dt>
                <dd className="truncate font-medium text-ink">{user.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-dim">Status</dt>
                <dd className={copy.colour}>{status}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-dim">Email</dt>
                <dd className={user.email_verified ? "text-lime" : "text-amber"}>
                  {user.email_verified ? "Verified" : "Not verified"}
                </dd>
              </div>
              {user.requested_at ? (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-dim">Requested</dt>
                  <dd className="text-ink">{longDate(user.requested_at)}</dd>
                </div>
              ) : null}
              {user.approved_at ? (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-dim">Approved</dt>
                  <dd className="text-ink">{longDate(user.approved_at)}</dd>
                </div>
              ) : null}
              {user.status_reason ? (
                <div className="flex items-start justify-between gap-4 border-t border-line/70 pt-2">
                  <dt className="shrink-0 text-dim">Reason</dt>
                  <dd className="text-right text-ink">{user.status_reason}</dd>
                </div>
              ) : null}
            </dl>

            {!user.email_verified ? (
              <div className="mt-4 rounded-xl border border-amber/30 bg-amber/10 p-3 text-xs leading-relaxed text-amber">
                <p className="flex items-start gap-2">
                  <Mail className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Verify your email so the admin can approve you. Open the
                    link in your inbox, or request a fresh one.
                  </span>
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2"
                  onClick={() => void resendVerification()}
                  loading={sending}
                >
                  <Mail className="size-3.5" /> Resend verification email
                </Button>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <Button onClick={() => void checkAgain()} loading={checking}>
                <RefreshCw className="size-4" />
                Check again
              </Button>
              {user.support_email ? (
                <a
                  href={`mailto:${user.support_email}?subject=PESU%20Pulse%20access%20request`}
                  className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm text-muted transition hover:text-ink"
                >
                  <Mail className="size-4" /> Contact admin
                </a>
              ) : null}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-dim">
              {status === "pending"
                ? `Checked automatically every ${pollSeconds} seconds — this page unlocks as soon as you're approved.`
                : `Checked automatically every ${pollSeconds} seconds for updates.`}
            </p>

            <div className="mt-7 border-t border-line/70 pt-5">
              <p className="text-[11px] uppercase tracking-wider text-dim">
                {status === "pending" ? "While you wait" : "What happens next"}
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-muted">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-lime" /> Signing in works —
                  approval only gates the attendance features.
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-lime" /> No PESU credentials
                  have been stored for you yet.
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-lime" /> Every admin decision
                  is written to a tamper-evident audit log.
                </li>
              </ul>
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-dim">
            Unofficial project — not affiliated with PES University.
          </p>
        </div>
      </main>
    </div>
  );
}
