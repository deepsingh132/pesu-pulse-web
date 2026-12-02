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

      <Modal
        open={open}
        onClose={() => {
          if (!sending) {
            setOpen(false);
            setPreviewError(false);
          }
        }}
        title="Send a GIF"
        subtitle="Search Tenor/Giphy or paste a direct link. Only the URL is stored; the GIF loads from its host."
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {searchConfigured === true ? (
            <div>
              <label className="block">
                <span className="text-[11px] font-medium text-ink">
                  Search GIFs
                </span>
                <span className="relative mt-1.5 block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    maxLength={80}
                    autoFocus
                    placeholder="Search Tenor or Giphy…"
                    className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-3 text-sm text-ink outline-none placeholder:text-dim focus:border-lime/50"
                  />
                </span>
              </label>
              {searching ? (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-dim">
                  <Loader2 className="size-3 animate-spin" /> Searching…
                </p>
              ) : searchError ? (
                <p className="mt-2 text-[11px] text-amber">{searchError}</p>
              ) : results.length ? (
                <>
                  <div className="mt-2 grid max-h-48 grid-cols-3 gap-1.5 overflow-y-auto">
                    {results.map((result) => (
                      <button
                        key={result.id}
                        type="button"
                        onClick={() => {
                          setUrl(result.url);
                          setPreviewError(false);
                        }}
                        title={result.title}
                        aria-label={`Use GIF: ${result.title}`}
                        className={cx(
                          "overflow-hidden rounded-lg border-2 bg-elevated transition",
                          url === result.url
                            ? "border-lime"
                            : "border-transparent hover:border-line",
                        )}
                      >
                        <img
                          src={result.preview}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="aspect-[4/3] w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                  {provider ? (
                    <p className="mt-1 text-[9px] text-dim">
                      Powered by {provider === "tenor" ? "Tenor" : "Giphy"}
                    </p>
                  ) : null}
                </>
              ) : query.trim().length >= 2 ? (
                <p className="mt-2 text-[11px] text-dim">
                  No GIFs found for that search.
                </p>
              ) : null}
            </div>
          ) : searchConfigured === false ? (
            <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] leading-relaxed text-amber">
              GIF search is not available in this demo. Paste a direct GIF
              link below instead.
            </p>
          ) : (
            <p className="text-[11px] text-dim">Checking GIF search…</p>
          )}

          <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.14em] text-dim">
            <span className="h-px flex-1 bg-line" />
            Or paste a link
            <span className="h-px flex-1 bg-line" />
          </div>

          <label className="block">
            <span className="text-[11px] font-medium text-ink">GIF URL</span>
            <input
              type="url"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setPreviewError(false);
              }}
              maxLength={1000}
              placeholder="https://media.giphy.com/media/…/giphy.gif"
              className="mt-1.5 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none placeholder:text-dim focus:border-lime/50"
            />
          </label>

          {valid ? (
            <div className="overflow-hidden rounded-xl border border-line bg-elevated/40 p-2">
              {previewError ? (
                <p className="py-6 text-center text-xs text-danger">
                  That link could not be loaded as an image. Check that it is a
                  direct GIF URL.
                </p>
              ) : (
                <img
                  src={trimmed}
                  alt="GIF preview"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewError(true)}
                  className="mx-auto max-h-64 rounded-lg object-contain"
                />
              )}
            </div>
          ) : trimmed ? (
            <p className="text-[11px] text-amber">
              Enter a valid https link to a direct GIF.
            </p>
          ) : (
            <p className="text-[11px] text-dim">
              Tip: use the direct media link from Giphy or Tenor, usually ending
              in <span className="font-mono">.gif</span>.
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={sending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={sending} disabled={!valid}>
              Send GIF
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
