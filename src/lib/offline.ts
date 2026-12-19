import { useSyncExternalStore } from "react";

/**
 * Small IndexedDB layer shared by the API client and UI.
 *
 * Two jobs:
 *  - keep the last successful JSON for every GET so a dead campus Wi-Fi still
 *    renders attendance, timetable and flashcards;
 *  - hold flashcard reviews that could not reach the server and replay them
 *    once the connection returns.
 *
 * Everything is scoped to one account. Signing out (or signing in as somebody
 * else) clears the previous account's rows so a shared browser cannot leak one
 * student's data to the next.
 */

const DB_NAME = "pesu-pulse-offline";
const DB_VERSION = 1;
const RESPONSES = "responses";
const QUEUE = "queue";
const OWNER_KEY = "pesu-pulse-offline-owner";
const MAX_ENTRY_BYTES = 1_500_000;

export interface OfflineSnapshot {
  online: boolean;
  usingCache: boolean;
  cachedAt: number | null;
  pending: number;
  syncing: boolean;
}

let state: OfflineSnapshot = {
  online: typeof navigator === "undefined" ? true : navigator.onLine,
  usingCache: false,
  cachedAt: null,
  pending: 0,
  syncing: false,
};

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch: Partial<OfflineSnapshot>) {
  const next = { ...state, ...patch };
  if (
    next.online === state.online &&
    next.usingCache === state.usingCache &&
    next.cachedAt === state.cachedAt &&
    next.pending === state.pending &&
    next.syncing === state.syncing
  ) {
    return;
  }
  state = next;
  emit();
}

export function useOffline(): OfflineSnapshot {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function owner(): string {
  if (typeof window === "undefined") return "anon";
  try {
    return window.localStorage.getItem(OWNER_KEY) || "anon";
  } catch {
    return "anon";
  }
}

function keyFor(path: string): string {
  return `${owner()}:${path}`;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RESPONSES)) {
        db.createObjectStore(RESPONSES, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(QUEUE)) {
        db.createObjectStore(QUEUE, { keyPath: "id", autoIncrement: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function tx<T>(
  store: string,
  mode: IDBTransactionMode,
  run: (object: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        try {
          const transaction = db.transaction(store, mode);
          const request = run(transaction.objectStore(store));
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => resolve(null);
          transaction.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

export async function cacheResponse(path: string, data: unknown): Promise<void> {
  if (typeof window === "undefined") return;
  if (/^\/(auth\/login|auth\/register|auth\/logout|auth\/password)/.test(path)) {
    return;
  }
  let serialised: string;
  try {
    serialised = JSON.stringify(data);
  } catch {
    return;
  }
  if (serialised.length > MAX_ENTRY_BYTES) return;
  await tx(RESPONSES, "readwrite", (store) =>
    store.put({ key: keyFor(path), data, savedAt: Date.now() }),
  );
}

export async function readCached<T>(
  path: string,
): Promise<{ data: T; savedAt: number } | null> {
  const row = await tx<{ key: string; data: T; savedAt: number }>(
    RESPONSES,
    "readonly",
    (store) => store.get(keyFor(path)),
  );
  if (!row) return null;
  return { data: row.data, savedAt: row.savedAt };
}

export async function scopeOffline(userId: number | string): Promise<void> {
  if (typeof window === "undefined") return;
  let previous: string | null = null;
  try {
    previous = window.localStorage.getItem(OWNER_KEY);
    if (previous === String(userId)) return;
    window.localStorage.setItem(OWNER_KEY, String(userId));
  } catch {
    return;
  }
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const transaction = db.transaction([RESPONSES, QUEUE], "readwrite");
      transaction.objectStore(RESPONSES).clear();
      transaction.objectStore(QUEUE).clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
      transaction.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
  setState({ pending: 0, usingCache: false, cachedAt: null });
}

export async function clearOfflineData(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const transaction = db.transaction([RESPONSES, QUEUE], "readwrite");
      transaction.objectStore(RESPONSES).clear();
      transaction.objectStore(QUEUE).clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
      transaction.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
  setState({ pending: 0, usingCache: false, cachedAt: null });
}

interface QueuedRequest {
  id?: number;
  path: string;
  method: string;
  body?: unknown;
  createdAt: number;
}

export function canQueue(path: string, method: string): boolean {
  return method === "POST" && /^\/flashcards\/cards\/\d+\/review$/.test(path);
}

export async function queueRequest(
  path: string,
  method: string,
  body: unknown,
): Promise<boolean> {
  if (!canQueue(path, method)) return false;
  const saved = await tx<IDBValidKey>(QUEUE, "readwrite", (store) =>
    store.add({ path, method, body, createdAt: Date.now() } satisfies QueuedRequest),
  );
  if (saved == null) return false;
  setState({ pending: state.pending + 1, online: false });
  return true;
}

async function pendingRequests(): Promise<QueuedRequest[]> {
  return (
    (await tx<QueuedRequest[]>(QUEUE, "readonly", (store) => store.getAll())) ?? []
  );
}

export async function refreshPendingCount(): Promise<void> {
  const rows = await pendingRequests();
  setState({ pending: rows.length });
}

let flushing = false;

export async function flushQueue(): Promise<void> {
  if (flushing) return;
  const rows = await pendingRequests();
  if (!rows.length) {
    setState({ pending: 0, syncing: false });
    return;
  }
  flushing = true;
  setState({ syncing: true });
  try {
    for (const row of rows) {
      if (!row.id) continue;
      try {
        const response = await fetch(`/api${row.path}`, {
          method: row.method,
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: row.body === undefined ? undefined : JSON.stringify(row.body),
        });
        if (response.status === 401) break;
        if (response.ok || (response.status >= 400 && response.status < 500)) {
          await tx(QUEUE, "readwrite", (store) => store.delete(row.id!));
          setState({
            online: true,
            pending: Math.max(0, state.pending - 1),
          });
        }
      } catch {
        setState({ online: false });
        break;
      }
    }
  } finally {
    flushing = false;
    setState({ syncing: false });
    await refreshPendingCount();
  }
}

export function markOnline(): void {
  setState({ online: true });
}

export function markFresh(): void {
  setState({ online: true, usingCache: false, cachedAt: null });
}

export function markOffline(cachedAt: number | null = null): void {
  setState({
    online: false,
    usingCache: cachedAt !== null,
    cachedAt,
  });
}

export function useCachedSnapshot(savedAt: number): void {
  setState({ usingCache: true, cachedAt: savedAt });
}

if (typeof window !== "undefined") {
  const onOnline = () => {
    markOnline();
    void flushQueue();
  };
  const onOffline = () => markOffline();
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  void refreshPendingCount();
  void flushQueue();
}
