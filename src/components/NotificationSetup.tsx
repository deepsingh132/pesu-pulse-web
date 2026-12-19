import { BellRing, X } from "lucide-react";
import { useEffect, useState } from "react";

import {
  enableChatNotifications,
  ensureChatPushSubscription,
  notificationState,
  type NotificationState,
} from "../lib/chatNotifications";
import { Button, cx } from "./ui";

export const PUSH_PROMPT_DISMISS_KEY = "pesu-pulse-push-prompt-dismissed";

/**
 * A single, dismissible nudge that gets the installed PWA registered for real
 * Web Push. Browser permission can only be requested from a user gesture, so
 * this cannot be done silently during login.
 */
export function NotificationSetup({ embedded = false }: { embedded?: boolean }) {
  const [permission, setPermission] = useState<NotificationState>(
    notificationState(),
  );
  const [dismissed, setDismissed] = useState(false);
  const [registered, setRegistered] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(PUSH_PROMPT_DISMISS_KEY) === "1");
    } catch {
      /* private mode */
    }
    const refresh = () => setPermission(notificationState());
    window.addEventListener("pesu:push-changed", refresh);
    return () => window.removeEventListener("pesu:push-changed", refresh);
  }, []);

  useEffect(() => {
    if (permission !== "granted") {
      setRegistered(null);
      return;
    }
    let cancelled = false;
    void ensureChatPushSubscription().then((ok) => {
      if (!cancelled) setRegistered(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [permission]);

  function dismiss() {
    try {
      window.localStorage.setItem(PUSH_PROMPT_DISMISS_KEY, "1");
    } catch {
      /* private mode */
    }
    setDismissed(true);
  }

  async function enable() {
    setBusy(true);
    try {
      const result = await enableChatNotifications();
      setPermission(result);
      if (result === "granted") {
        const ok = await ensureChatPushSubscription();
        setRegistered(ok);
        if (ok) dismiss();
      }
    } finally {
      setBusy(false);
    }
  }

  if (dismissed || permission === "unsupported") return null;
  // Permission granted and the subscription is working (or still being
  // checked): nothing to nudge.
  if (permission === "granted" && registered !== false) return null;

  const blocked = permission === "denied";
  const needsRegistration = permission === "granted" && registered === false;

  const panel = (
    <div
      className={cx(
        "notification-info flex flex-wrap items-center justify-between gap-3 border border-lime/25 bg-lime/[0.06]",
        embedded
          ? "rounded-xl px-3 py-2.5"
          : "rounded-2xl px-4 py-3",
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="notification-info-icon mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-lime/15 text-lime">
          <BellRing className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink">
            {blocked
              ? "Notifications are blocked"
              : needsRegistration
                ? "Finish notification setup"
                : "Never miss an attendance update"}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            {blocked
              ? "Allow notifications for this site in your browser settings, then reload."
              : needsRegistration
                ? "Notifications are allowed, but this device is not registered for background delivery."
                : "Attendance changes, class reminders and deadlines reach you even when PESU Pulse is closed."}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {!blocked ? (
          <Button size="sm" variant="secondary" onClick={() => void enable()} loading={busy}>
            {needsRegistration ? "Register device" : "Turn on"}
          </Button>
        ) : null}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss notification setup"
          className="grid size-8 place-items-center rounded-lg text-dim transition hover:bg-elevated hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div className="border-t border-line/60 px-4 py-3">{panel}</div>
    );
  }
  return panel;
}
