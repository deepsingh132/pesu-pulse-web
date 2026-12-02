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

async function ensureChatPushSubscriptionInner(): Promise<boolean> {
  if (notificationState() !== "granted") return false;
  if (
    typeof navigator === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return false;
  }

  try {
    await navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const config = await api.get<PushConfig>("/notifications/config");
    if (!config.web_push || !config.public_key) return false;

    const key = urlBase64ToArrayBuffer(config.public_key);
    const registration = await activeServiceWorker();
    const manager = registration.pushManager as PushManager & {
      getSubscriptions?: () => Promise<PushSubscription[]>;
    };
    const current = manager.getSubscriptions
      ? await manager.getSubscriptions()
      : [await manager.getSubscription()].filter(
          (item): item is PushSubscription => Boolean(item),
        );

    let subscription: PushSubscription | null = null;
    for (const candidate of current) {
      // A rotated push key cannot deliver to the old endpoint. Remove it and
      // subscribe again. Extra subscriptions for the same key are duplicates
      // left by an older concurrent registration; keep only the first.
      const candidateKey = candidate.options?.applicationServerKey;
      const keep =
        !subscription &&
        (!candidateKey || sameApplicationServerKey(candidateKey, key));
      if (keep) {
        subscription = candidate;
        continue;
      }
      const endpoint = candidate.endpoint;
      await candidate.unsubscribe().catch(() => undefined);
      await api
        .del(`/notifications/subscribe?endpoint=${encodeURIComponent(endpoint)}`)
        .catch(() => undefined);
    }

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
    }
    const payload = subscription.toJSON();
    if (!payload.endpoint || !payload.keys?.p256dh || !payload.keys?.auth) {
      return false;
    }
    await api.post("/notifications/subscribe", {
      endpoint: payload.endpoint,
      keys: { p256dh: payload.keys.p256dh, auth: payload.keys.auth },
    });
    return true;
  } catch {
    return false;
  }
}

/** Endpoint of this exact browser installation, or null if not subscribed. */
export async function currentPushEndpoint(): Promise<string | null> {
  if (
    typeof navigator === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return null;
  }
  try {
    await navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const registration = await activeServiceWorker();
    const subscription = await registration.pushManager.getSubscription();
    return subscription?.endpoint ?? null;
  } catch {
    return null;
  }
}

async function activeServiceWorker(): Promise<ServiceWorkerRegistration> {
  return await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<ServiceWorkerRegistration>((_, reject) => {
      window.setTimeout(
        () => reject(new Error("Service worker did not become ready")),
        5000,
      );
    }),
  ]);
}

export async function disableChatPushSubscription(): Promise<void> {
  if (import.meta.env.VITE_DEMO_MODE !== "false") return;
  if (
    typeof navigator === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return;
  }
  try {
    const registration = await activeServiceWorker();
    const manager = registration.pushManager as PushManager & {
      getSubscriptions?: () => Promise<PushSubscription[]>;
    };
    const subscriptions = manager.getSubscriptions
      ? await manager.getSubscriptions()
      : [await manager.getSubscription()].filter(
          (item): item is PushSubscription => Boolean(item),
        );
    for (const subscription of subscriptions) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe().catch(() => undefined);
      await api
        .del(`/notifications/subscribe?endpoint=${encodeURIComponent(endpoint)}`)
        .catch(() => undefined);
    }
  } catch {
    /* logging out should never be blocked by a push cleanup failure */
  }
}
