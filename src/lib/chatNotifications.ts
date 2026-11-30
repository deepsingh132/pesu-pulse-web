import { api } from "./api";

export type NotificationState =
  | NotificationPermission
  | "unsupported";

export function notificationState(): NotificationState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function enableChatNotifications(): Promise<NotificationState> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if ("serviceWorker" in navigator) {
    await navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }
  let permission: NotificationState = Notification.permission;
  if (permission !== "granted") {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = notificationState();
    }
  }
  if (permission === "granted") {
    await ensureChatPushSubscription();
  }
  return permission;
}

interface PushConfig {
  web_push: boolean;
  public_key: string;
}

function urlBase64ToArrayBuffer(value: string): ArrayBuffer {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return buffer;
}

function sameApplicationServerKey(
  current: ArrayBuffer | null | undefined,
  expected: ArrayBuffer,
): boolean {
  if (!current) return false;
  const left = new Uint8Array(current);
  const right = new Uint8Array(expected);
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

let pushSubscriptionInflight: Promise<boolean> | null = null;

/**
 * Register this browser/installation for Web Push. The app still works if this
 * returns false (for example an older browser or when push is unavailable):
 * the foreground notifier keeps working while PESU Pulse is open.
 *
 * Concurrent callers share one promise: Layout and the Today banner both ask
 * on mount, and two simultaneous `pushManager.subscribe()` calls can create
 * duplicate endpoints (and duplicate notifications).
 */
export function ensureChatPushSubscription(): Promise<boolean> {
  if (import.meta.env.VITE_DEMO_MODE !== "false") return Promise.resolve(false);
  if (pushSubscriptionInflight) return pushSubscriptionInflight;
  const task = ensureChatPushSubscriptionInner().finally(() => {
    if (pushSubscriptionInflight === task) pushSubscriptionInflight = null;
  });
  pushSubscriptionInflight = task;
  return task;
}

