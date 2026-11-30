import { Film, Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { Button, Modal, cx } from "./ui";
import { ApiError, api } from "../lib/api";

interface GifResult {
  id: string;
  title: string;
  url: string;
  preview: string;
  width: number;
  height: number;
}

interface GifSearchPayload {
  provider: "tenor" | "giphy";
  results: GifResult[];
  cached: boolean;
}

export function isDirectGifUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" && /\.gif$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function ChatGif({ url }: { url: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer noopener"
        className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-xs underline underline-offset-2"
      >
        <Film className="size-3.5" aria-hidden="true" /> Open GIF
      </a>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      className="block overflow-hidden rounded-xl"
      aria-label="Open GIF in a new tab"
    >
      <img
        src={url}
        alt="GIF"
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="max-h-72 w-full max-w-sm rounded-xl object-contain"
      />
    </a>
  );
}

export function ChatGifButton({
  onSend,
  disabled,
}: {
  onSend: (url: string) => Promise<boolean>;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [sending, setSending] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GifResult[]>([]);
  const [provider, setProvider] = useState<"tenor" | "giphy" | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchConfigured, setSearchConfigured] = useState<boolean | null>(
    null,
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void api
      .get<{ configured: boolean }>("/chat/gifs/status")
      .then((result) => {
        if (!cancelled) setSearchConfigured(result.configured);
      })
      .catch(() => {
        if (!cancelled) setSearchConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || searchConfigured !== true) return;
    const text = query.trim();
    if (text.length < 2) {
      setResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const result = await api.get<GifSearchPayload>(
          `/chat/gifs/search?q=${encodeURIComponent(text)}&limit=18`,
        );
        if (cancelled) return;
        setResults(result.results);
        setProvider(result.provider);
        setSearchError(null);
      } catch (err) {
        if (!cancelled) {
          setResults([]);
          setSearchError(
            err instanceof ApiError
              ? err.message
              : "Could not search for GIFs.",
          );
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, searchConfigured]);

  const trimmed = url.trim();
  let valid = false;
  try {
    const parsed = new URL(trimmed);
    valid = parsed.protocol === "https:" && trimmed.length <= 1000;
  } catch {
    valid = false;
  }

  async function submit() {
    if (!valid || sending) return;
    setSending(true);
    try {
      const sent = await onSend(trimmed);
      if (sent) {
        setOpen(false);
        setUrl("");
        setPreviewError(false);
        setQuery("");
        setResults([]);
        setProvider(null);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        aria-label="Send a GIF"
        title="Send a GIF"
        className="tap-target flex shrink-0 items-center justify-center rounded-xl border border-line text-muted transition hover:bg-elevated hover:text-ink disabled:opacity-50"
      >
        <Film className="size-4" aria-hidden="true" />
      </button>

