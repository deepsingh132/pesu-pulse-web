import { Film, Loader2, Search, Send, Smile } from "lucide-react";
import { useEffect, useState } from "react";

import { Modal, ModalButton, cx } from "./ui";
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

const GIF_TILES: Array<{ label: string; query: string; className: string }> = [
  { label: "LOL", query: "lol", className: "border-lime/35 bg-lime/[0.08] text-lime" },
  { label: "Yay!", query: "yay", className: "border-sky/35 bg-sky/[0.08] text-sky" },
  { label: "Nope", query: "nope", className: "border-danger/35 bg-danger/[0.08] text-danger" },
  { label: "GG", query: "gg", className: "border-amber/35 bg-amber/[0.08] text-amber" },
  { label: "Hi!", query: "hi", className: "border-sky/35 bg-sky/[0.08] text-sky" },
  { label: "Wow", query: "wow", className: "border-lime/35 bg-lime/[0.08] text-lime" },
];

export function ChatGifButton({
  onSend,
  disabled,
  compact = false,
}: {
  onSend: (url: string) => Promise<boolean>;
  disabled?: boolean;
  compact?: boolean;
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

  const previewHost = (() => {
    if (!valid) return "media.giphy.com";
    try {
      return new URL(trimmed).hostname;
    } catch {
      return "media.giphy.com";
    }
  })();
  const hasResults = results.length > 0 && query.trim().length >= 2;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        aria-label="Send a GIF"
        data-tooltip="Send a GIF"
        className={cx(
          "tap-target flex shrink-0 items-center justify-center border border-line text-muted transition hover:bg-elevated hover:text-ink disabled:opacity-50",
          compact
            ? "h-6 w-7 rounded-md"
            : "rounded-xl",
        )}
      >
        {compact ? (
          <span className="text-[8.5px] font-medium leading-3 tracking-[0.02em]">
            GIF
          </span>
        ) : (
          <Film className="size-4" aria-hidden="true" />
        )}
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
        icon={Film}
        tone="sky"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={sending}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="primary"
              type="submit"
              form="send-gif-form"
              loading={sending}
              disabled={!valid}
            >
              <Send className="size-3.5" aria-hidden="true" /> Send GIF
            </ModalButton>
          </>
        }
      >
        <form
          id="send-gif-form"
          className="flex flex-col gap-2.5"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {searchConfigured === true ? (
            <div>
              <label className="block">
                <span className="text-[11px] font-medium leading-4 text-muted">
                  Search GIFs
                </span>
                <span className="relative mt-1 block">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim"
                    aria-hidden="true"
                  />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    maxLength={80}
                    autoFocus
                    placeholder="Search Tenor or Giphy…"
                    className="h-[34px] w-full rounded-[8px] border border-line bg-elevated pl-8 pr-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/50"
                  />
                </span>
              </label>
              <div className="mt-2 min-h-[44px]">
                {searching ? (
                  <p className="flex h-[88px] items-center justify-center gap-1.5 text-[11px] text-dim">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Searching…
                  </p>
                ) : searchError ? (
                  <p className="py-2 text-[11px] text-amber">{searchError}</p>
                ) : hasResults ? (
                  <div className="grid max-h-44 grid-cols-3 gap-2 overflow-y-auto">
                    {results.map((result) => (
                      <button
                        key={result.id}
                        type="button"
                        onClick={() => {
                          setUrl(result.url);
                          setPreviewError(false);
                        }}
                        data-tooltip={result.title} data-tooltip-variant="overflow"
                        aria-label={`Use GIF: ${result.title}`}
                        className={cx(
                          "overflow-hidden rounded-[8px] border-2 bg-elevated transition",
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
                ) : query.trim().length >= 2 ? (
                  <p className="py-2 text-[11px] text-dim">
                    No GIFs found for that search.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {GIF_TILES.map((tile) => (
                      <button
                        key={tile.label}
                        type="button"
                        onClick={() => setQuery(tile.query)}
                        className={cx(
                          "h-[42px] rounded-[8px] border text-[13px] font-semibold leading-4 transition hover:brightness-110",
                          tile.className,
                        )}
                      >
                        {tile.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] leading-3 text-dim">
                <span>
                  Powered by{" "}
                  {provider ? (provider === "tenor" ? "Tenor" : "Giphy") : "Giphy"}
                </span>
                <span>Tap a tile to preview</span>
              </div>
            </div>
          ) : searchConfigured === false ? (
            <p className="rounded-[10px] border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] leading-relaxed text-amber">
              GIF search is not configured on this server. Paste a direct GIF
              link below instead.
            </p>
          ) : (
            <p className="text-[11px] text-dim">Checking GIF search…</p>
          )}

          <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.06em] text-dim">
            <span className="h-px flex-1 bg-line" />
            Or paste a link
            <span className="h-px flex-1 bg-line" />
          </div>

          <label className="block">
            <span className="text-[10px] font-medium uppercase leading-3 tracking-[0.06em] text-muted">
              GIF URL
            </span>
            <input
              type="url"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setPreviewError(false);
              }}
              maxLength={1000}
              placeholder="https://media.giphy.com/media/…/giphy.gif"
              className="mt-1 h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/50"
            />
          </label>

          <div className="flex min-h-[96px] flex-col items-center justify-center overflow-hidden rounded-[10px] border border-line bg-elevated/40 px-3 py-3">
            {valid && !previewError ? (
              <img
                src={trimmed}
                alt="GIF preview"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setPreviewError(true)}
                className="mx-auto max-h-56 rounded-lg object-contain"
              />
            ) : previewError ? (
              <p className="py-4 text-center text-[11px] leading-relaxed text-danger">
                That link could not be loaded as an image. Check that it is a
                direct GIF URL.
              </p>
            ) : (
              <>
                <Smile className="size-5 text-lime" aria-hidden="true" />
                <p className="mt-1.5 text-[11px] font-medium leading-4 text-ink">
                  GIF preview
                </p>
                <p className="mt-0.5 text-[10px] leading-3 text-dim">
                  {previewHost}
                </p>
              </>
            )}
          </div>

          {trimmed && !valid ? (
            <p className="text-[10px] leading-[14px] text-amber">
              Enter a valid https link to a direct GIF.
            </p>
          ) : (
            <p className="text-[10px] leading-[14px] text-dim">
              Tip: use the direct media link from Giphy or Tenor, usually ending
              in .gif.
            </p>
          )}
        </form>
      </Modal>
    </>
  );
}
