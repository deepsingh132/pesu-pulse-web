import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, api } from "./api";
import { useDocumentVisible } from "./useDocumentVisible";
import { useLowData } from "./lowData";

interface UseApiOptions {
  pollMs?: number;
}

interface PrefetchEntry {
  data: unknown;
  at: number;
}

const PREFETCH_TTL_MS = 120_000;
const prefetched = new Map<string, PrefetchEntry>();
const inFlight = new Map<string, Promise<unknown>>();

function readPrefetched<T>(
  path: string | null,
): (PrefetchEntry & { data: T }) | null {
  if (!path) return null;
  const entry = prefetched.get(path);
  if (!entry) return null;
  if (Date.now() - entry.at > PREFETCH_TTL_MS) {
    prefetched.delete(path);
    return null;
  }
  return entry as PrefetchEntry & { data: T };
}

function fetchShared<T>(path: string): Promise<T> {
  const existing = inFlight.get(path);
  if (existing) return existing as Promise<T>;
  const request = api
    .get<T>(path)
    .then((result) => {
      prefetched.set(path, { data: result, at: Date.now() });
      return result;
    })
    .finally(() => {
      inFlight.delete(path);
    });
  inFlight.set(path, request as Promise<unknown>);
  return request;
}

/**
 * Warm the shared response cache for the next onboarding page. Requests are
 * deduplicated with any in-flight `useApi` call so navigation can join the same
 * promise instead of starting a second fetch.
 */
export function prefetchApi(paths: readonly string[]): void {
  for (const path of new Set(paths.filter(Boolean))) {
    if (readPrefetched(path) || inFlight.has(path)) continue;
    void fetchShared(path).catch(() => undefined);
  }
}

export function clearPrefetchedApi(): void {
  prefetched.clear();
}

export function useApi<T>(path: string | null, options: UseApiOptions = {}) {
  const { pollMs } = options;
  const { enabled: lowData } = useLowData();
  const visible = useDocumentVisible();
  const effectivePoll = pollMs ? (lowData ? pollMs * 3 : pollMs) : undefined;
  const initial = readPrefetched<T>(path);
  const [data, setData] = useState<T | null>(initial?.data ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path) && !initial);
  const pathRef = useRef(path);
  pathRef.current = path;

  const load = useCallback(
    async (silent = false) => {
      const currentPath = pathRef.current;
      if (!currentPath) return;
      if (!silent) setLoading(true);
      try {
        const result = await fetchShared<T>(currentPath);
        if (pathRef.current !== currentPath) return;
        setData(result);
        setError(null);
      } catch (err) {
        if (pathRef.current !== currentPath) return;
        const message =
          err instanceof ApiError ? err.message : "Could not load data.";
        setError(message);
        if (err instanceof ApiError && err.status === 401) {
          window.location.assign("/login");
        }
        if (
          err instanceof ApiError &&
          err.status === 403 &&
          (err.code === "approval_required" || err.code === "admin_required")
        ) {
          // Access or role changed mid-session; let AuthProvider re-check /me.
          window.dispatchEvent(new Event("pesu:access-changed"));
        }
      } finally {
        if (pathRef.current === currentPath) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!path) {
      setData(null);
      setLoading(false);
      return;
    }
    // Hidden tabs must not keep polling. The effect re-runs on visibility and
    // refreshes immediately so the first visible paint is current.
    if (!visible) return;
    const cached = readPrefetched<T>(path);
    if (cached) {
      // Paint the prefetched snapshot immediately; refresh quietly only when it
      // is old enough that the background check matters.
      setData(cached.data);
      setError(null);
      setLoading(false);
      if (Date.now() - cached.at > 2000) void load(true);
    } else {
      void load();
    }
    if (!effectivePoll) return;
    const timer = window.setInterval(() => void load(true), effectivePoll);
    return () => window.clearInterval(timer);
  }, [path, load, effectivePoll, visible]);

  return { data, error, loading, refetch: load, setData };
}
