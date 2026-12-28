import { BellRing } from "lucide-react";
import { useEffect, useState } from "react";

import {
  enableChatNotifications,
  notificationState,
  type NotificationState,
} from "../lib/chatNotifications";
import { useToast } from "../context/Toast";
import { PUSH_PROMPT_DISMISS_KEY } from "./NotificationSetup";
import { cx } from "./ui";

/**
 * Small always-visible affordance for the most important setup step. Browser
 * permission requires a click, so this is the one-tap path on mobile.
 */
export function NotificationBell({ className }: { className?: string }) {
  const toast = useToast();
  const [permission, setPermission] = useState<NotificationState>(
    notificationState(),
  );
  const [dismissed] = useState(() => {
    try {
      return window.localStorage.getItem(PUSH_PROMPT_DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const refresh = () => setPermission(notificationState());
    window.addEventListener("focus", refresh);
    window.addEventListener("pesu:push-changed", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pesu:push-changed", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  if (permission === "granted" || permission === "unsupported" || dismissed)
    return null;

  async function enable() {
    setBusy(true);
    try {
      const result = await enableChatNotifications();
      setPermission(result);
      if (result === "granted") {
        toast.push("Notifications enabled on this device", "success");
        window.dispatchEvent(new Event("pesu:push-changed"));
      } else if (result === "denied") {
        toast.push("Allow notifications in your browser settings", "error");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      aria-label="Enable notifications"
      data-tooltip="Enable notifications"
      onClick={() => void enable()}
      disabled={busy}
      className={cx(
        "relative flex size-8 items-center justify-center rounded-full border border-line text-muted transition hover:text-ink disabled:opacity-60",
        className,
      )}
    >
      <BellRing className="size-4" />
      <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-amber" />
    </button>
  );
}
