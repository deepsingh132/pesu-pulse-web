// Minimal app-shell service worker. Never touches /api so auth and polling
// stay network-only; static assets are cached for flaky campus Wi-Fi.
const CACHE = "pesu-pulse-v8";
const SHELL = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/favicon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

// Web Push notifications are shown by the `push` handler below, so they arrive
// even when every PESU Pulse window is closed. The click handler focuses an
// existing window and routes it to the notification's deep link.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/chat", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of windows) {
        if (client.url.startsWith(self.location.origin)) {
          await client.focus();
          if (client.url === target) return;
          client.postMessage({ type: "open-url", url: target });
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});

function urlBase64ToArrayBuffer(value) {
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

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "PESU Pulse";
  const options = {
    body: payload.body || "New message",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: payload.tag || "pesu-chat",
    // Alert again when an older notification with the same tag is replaced,
    // stay visible for high-value alerts, and vibrate on supporting devices.
    renotify: true,
    requireInteraction: Boolean(payload.sticky),
    vibrate: [90, 50, 90],
    silent: false,
    timestamp: Date.now(),
    data: { url: payload.url || "/chat" },
  };
  event.waitUntil(
    (async () => {
      if (payload.suppress_when_open) {
        const target = new URL(payload.url || "/chat", self.location.origin);
        const windows = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        const focused = windows.some((client) => {
          if (!client.focused) return false;
          try {
            const current = new URL(client.url);
            const sameTarget =
              target.pathname === "/chat" || target.pathname === "/clubs"
                ? current.pathname === target.pathname
                : current.pathname === target.pathname &&
                  current.search === target.search;
            return current.origin === target.origin && sameTarget;
          } catch {
            return false;
          }
        });
        // The student is already looking at this conversation.
        if (focused) return;
      }
      try {
        await self.registration.showNotification(title, options);
      } catch {
        // Some platforms reject optional presentation fields. The plain
        // notification still guarantees the user sees the message.
        await self.registration.showNotification(title, {
          body: payload.body || "New message",
          icon: "/icon-192.png",
          tag: payload.tag || "pesu-chat",
          data: { url: payload.url || "/chat" },
        });
      }
    })(),
  );
});

// Chrome rotates/expires push subscriptions occasionally. Repair the endpoint
// automatically instead of silently losing notifications.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        let key = event.oldSubscription?.options?.applicationServerKey;
        if (!key) {
          const config = await fetch("/api/notifications/config", {
            credentials: "include",
          }).then((response) => response.json());
          if (!config?.public_key) return;
          key = urlBase64ToArrayBuffer(config.public_key);
        }
        const subscription = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        });
        const payload = subscription.toJSON();
        if (!payload.endpoint || !payload.keys) return;
        await fetch("/api/notifications/subscribe", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: payload.endpoint,
            keys: payload.keys,
          }),
        });
        const oldEndpoint = event.oldSubscription?.endpoint;
        if (oldEndpoint && oldEndpoint !== payload.endpoint) {
          await fetch(
            `/api/notifications/subscribe?endpoint=${encodeURIComponent(oldEndpoint)}`,
            { method: "DELETE", credentials: "include" },
          ).catch(() => undefined);
        }
      } catch {
        /* the next app open will re-register */
      }
    })(),
  );
});

const SHARE_DB = "pesu-pulse-share";
const SHARE_STORE = "shares";

function shareDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARE_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SHARE_STORE)) {
        db.createObjectStore(SHARE_STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeShare(request) {
  const form = await request.formData();
  const files = [];
  for (const value of form.getAll("files")) {
    if (value instanceof File) {
      files.push({
        name: value.name,
        type: value.type || "application/octet-stream",
        size: value.size,
        blob: value,
      });
    }
  }
  const entry = {
    id: crypto.randomUUID(),
    title: String(form.get("title") || ""),
    text: String(form.get("text") || ""),
    url: String(form.get("url") || ""),
    files,
    createdAt: Date.now(),
  };
  const db = await shareDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(SHARE_STORE, "readwrite");
    tx.objectStore(SHARE_STORE).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return entry.id;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method === "POST" &&
    url.origin === self.location.origin &&
    url.pathname === "/share"
  ) {
    event.respondWith(
      (async () => {
        try {
          const id = await storeShare(request);
          return Response.redirect(
            new URL(`/share?id=${id}`, self.location.origin).href,
            303,
          );
        } catch {
          return Response.redirect(
            new URL("/share?error=1", self.location.origin).href,
            303,
          );
        }
      })(),
    );
    return;
  }

  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/").then((hit) => hit ?? Response.error())),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && (url.pathname.startsWith("/assets/") || SHELL.includes(url.pathname))) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit ?? Response.error())),
  );
});
