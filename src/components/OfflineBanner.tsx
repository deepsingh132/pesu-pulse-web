import { CloudOff, Loader2, RefreshCw, UploadCloud } from "lucide-react";

import { flushQueue, useOffline } from "../lib/offline";
import { relativeTime } from "../lib/format";

export function OfflineBanner() {
  const { online, usingCache, cachedAt, pending, syncing } = useOffline();

  if (online && pending === 0) return null;

  const cachedLabel = cachedAt
    ? relativeTime(new Date(cachedAt).toISOString())
    : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] leading-relaxed text-amber"
    >
      {online ? (
        <UploadCloud className="size-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <CloudOff className="size-3.5 shrink-0" aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1">
        {online ? (
          <>
            {pending} flashcard review{pending === 1 ? "" : "s"} saved on this
            device — syncing when the server is reachable.
          </>
        ) : usingCache && cachedLabel ? (
          <>
            Offline — showing saved data from {cachedLabel}. Readings and reviews
            will sync when you reconnect.
          </>
        ) : (
          <>
            Offline — this page has no saved copy yet. Pages you opened before
            are still available.
          </>
        )}
      </span>
      {pending > 0 ? (
        <button
          type="button"
          onClick={() => void flushQueue()}
          disabled={syncing}
          className="inline-flex items-center gap-1 rounded-md border border-amber/40 px-2 py-1 font-medium text-amber transition hover:bg-amber/10 disabled:opacity-60"
        >
          {syncing ? (
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="size-3" aria-hidden="true" />
          )}
          {syncing ? "Syncing" : "Retry"}
        </button>
      ) : null}
    </div>
  );
}
