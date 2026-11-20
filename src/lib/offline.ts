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

