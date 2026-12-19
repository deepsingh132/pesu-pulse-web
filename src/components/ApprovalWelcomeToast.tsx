import { useEffect, useRef } from "react";

import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";

const SEEN_PREFIX = "pesu-pulse:approval-message:";

/**
 * Show the admin's approval message once per device after the account becomes
 * active. The message lives in status_reason while the account is approved.
 */
export function ApprovalWelcomeToast() {
  const { user } = useAuth();
  const toast = useToast();
  const shownRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user || user.access_status !== "active") return;
    const message = (user.status_reason ?? "").trim();
    if (!message) return;
    const version = `${user.id}|${user.email}|${user.approved_at ?? ""}|${message}`;
    if (shownRef.current === version) return;
    try {
      if (window.localStorage.getItem(`${SEEN_PREFIX}${user.id}`) === version) {
        shownRef.current = version;
        return;
      }
    } catch {
      /* private mode */
    }
    shownRef.current = version;
    try {
      window.localStorage.setItem(`${SEEN_PREFIX}${user.id}`, version);
    } catch {
      /* private mode */
    }
    toast.push(message, "success");
  }, [user, toast]);

  return null;
}
