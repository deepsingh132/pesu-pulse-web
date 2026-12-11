import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  FileText,
  Inbox,
  Link2,
  Loader2,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Button, Card, CardHeader, EmptyState, ErrorState, Skeleton } from "../components/ui";
import { JagoCoach } from "../components/JagoCoach";
import { ApiError, api } from "../lib/api";
import type { SharedItem } from "../lib/types";
import { useApi } from "../lib/useApi";

const DB_NAME = "pesu-pulse-share";
const STORE = "shares";

interface LocalShare {
  id: string;
  title: string;
  text: string;
  url: string;
  files: { name: string; type: string; size: number; blob: Blob }[];
  createdAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readShares(): Promise<LocalShare[]> {
  const db = await openDb();
  const rows = await new Promise<LocalShare[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as LocalShare[]);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

async function removeShare(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

function sizeLabel(bytes: number): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function uploadShare(entry: LocalShare): Promise<number> {
  let saved = 0;
  if (entry.files.length) {
    for (const file of entry.files) {
      const body = new FormData();
      body.append("title", entry.title || file.name.replace(/\.[^.]+$/, ""));
      body.append("file", file.blob, file.name);
      const response = await fetch("/api/share/file", {
        method: "POST",
        credentials: "include",
        body,
      });
      if (!response.ok) {
        let message = "Could not save the file.";
        try {
          const data = await response.json();
          if (typeof data?.detail === "string") message = data.detail;
        } catch {
          /* ignore */
        }
        throw new ApiError(response.status, message);
      }
      saved += 1;
    }
    return saved;
  }
  await api.post("/share/link", {
    title: entry.title,
    url: entry.url,
    text: entry.text,
  });
  return 1;
}

export function SharePage() {
  const [params, setParams] = useSearchParams();
  const shareId = params.get("id") || "";
  const failed = params.get("error") === "1";
  const { data, loading, error, refetch } = useApi<{ items: SharedItem[] }>(
    "/share/items",
  );
  const [locals, setLocals] = useState<LocalShare[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const attempted = useRef(new Set<string>());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void readShares()
      .then((rows) => {
        if (!cancelled) setLocals(rows);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const pending = shareId ? locals.filter((item) => item.id === shareId) : locals;

  useEffect(() => {
    if (!shareId || saving) return;
    const entry = locals.find((item) => item.id === shareId);
    if (!entry || attempted.current.has(shareId)) return;
    attempted.current.add(shareId);
    let cancelled = false;
    setSaving(true);
    setSaveError(null);
    void uploadShare(entry)
      .then(async (count) => {
        if (cancelled) return;
        await removeShare(entry.id);
        setLocals((prev) => prev.filter((item) => item.id !== entry.id));
        setNotice(
          count > 1
            ? `${count} files saved to your shared inbox.`
            : "Saved to your shared inbox.",
        );
        setParams({}, { replace: true });
        void refetch(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setSaveError(
            err instanceof Error ? err.message : "Could not save this share.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setSaving(false);
      });
    return () => {
      cancelled = true;
    };
  }, [shareId, locals, saving, refetch, setParams]);

  async function savePending(entry: LocalShare) {
    setSaving(true);
    setSaveError(null);
    try {
      const count = await uploadShare(entry);
      await removeShare(entry.id);
      setLocals((prev) => prev.filter((item) => item.id !== entry.id));
      setNotice(
        count > 1 ? `${count} files saved.` : "Saved to your shared inbox.",
      );
      void refetch(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save this share.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: number) {
    try {
      await api.del(`/share/items/${id}`);
      void refetch(true);
    } catch {
      /* leave the row */
    }
  }

  return (
    <div className="space-y-4">
      <header>
        <Link
          to="/materials"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Course materials
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <Inbox className="size-3.5" /> Shared inbox
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Links and PDFs you shared
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Share a link or PDF from WhatsApp, Drive or your files app into your
          private PESU Pulse inbox.
        </p>
      </header>

      {notice ? (
        <div className="flex items-center gap-2 rounded-xl border border-lime/30 bg-lime/10 px-3 py-2 text-xs text-lime">
          <Check className="size-3.5" /> {notice}
        </div>
      ) : null}
      {failed ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          The share could not be read. Try sharing again.
        </div>
      ) : null}
      {saveError ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {saveError}
        </div>
      ) : null}

      {pending.length ? (
        <Card>
          <CardHeader
            title="Waiting to be saved"
            subtitle="Shared while you were offline or not signed in"
            icon={<Loader2 className="size-4" />}
          />
          <div className="divide-y divide-line/60">
            {pending.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-4 py-3">
                <FileText className="size-4 shrink-0 text-sky" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-ink">
                    {entry.title || entry.files[0]?.name || entry.url || entry.text}
                  </p>
                  <p className="text-[10px] text-dim">
                    {entry.files.length
                      ? `${entry.files.length} file${entry.files.length === 1 ? "" : "s"} · ${sizeLabel(entry.files[0].size)}`
                      : entry.url || "Text"}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => void savePending(entry)}
                  loading={saving}
                >
                  Save
                </Button>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Saved shares"
          subtitle={`${data?.items.length ?? 0} saved`}
          icon={<Inbox className="size-4" />}
        />
        {loading && !data ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load shared items"
            body={error}
            onRetry={() => void refetch()}
          />
        ) : !data?.items.length ? (
          <div className="space-y-3 p-4">
            <EmptyState
              title="Nothing shared yet"
              body="Use your phone's share sheet on a PDF or link and choose PESU Pulse."
            />
            <JagoCoach title="Share straight from WhatsApp or Drive">
              Open a PDF or link, tap Share, and choose PESU Pulse. It lands here
              without downloading and finding the file again.
            </JagoCoach>
          </div>
        ) : (
          <div className="divide-y divide-line/60">
            {data.items.map((item) => (
              <div key={item.id} className="flex items-start gap-3 px-4 py-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-sky">
                  {item.kind === "file" ? (
                    <FileText className="size-4" />
                  ) : (
                    <Link2 className="size-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-ink">
                    {item.title || item.filename || item.url || "Shared item"}
                  </p>
                  <p className="truncate text-[10px] text-dim">
                    {item.kind === "file"
                      ? `${item.filename || "File"} · ${sizeLabel(item.size)}`
                      : item.url || item.text}
                  </p>
                  {item.text && item.url ? (
                    <p className="mt-0.5 line-clamp-2 text-[10px] text-muted">
                      {item.text}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {item.kind === "file" ? (
                    <a
                      href={`/api/share/items/${item.id}/file`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${item.title}`}
                      className="rounded p-1.5 text-dim hover:text-sky"
                    >
                      <Download className="size-3.5" />
                    </a>
                  ) : item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${item.title}`}
                      className="rounded p-1.5 text-dim hover:text-sky"
                    >
                      <ExternalLink className="size-3.5" />
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void remove(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="rounded p-1.5 text-dim hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <p className="text-[11px] leading-relaxed text-dim">
        Shared files are private to your account and stay in your own shared
        folder until you remove them.
      </p>
    </div>
  );
}
