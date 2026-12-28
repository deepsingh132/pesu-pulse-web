import { Clock3, ImagePlus, Loader2, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { useToast } from "../../context/Toast";
import { ApiError, api } from "../../lib/api";
import type { StoryItem } from "../../lib/types";
import { Button, Modal, ModalButton } from "../ui";
import { STORY_CAPTION_LIMIT, prepareStoryImage } from "./helpers";

export function StoryComposer({
  open,
  canPost,
  pending,
  limits,
  onClose,
  onChanged,
}: {
  open: boolean;
  canPost: boolean;
  pending: StoryItem | null;
  limits?: { daily_submissions: number; ttl_hours: number; max_upload_bytes: number };
  onClose: () => void;
  onChanged: () => Promise<void> | void;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [prepared, setPrepared] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [consent, setConsent] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPrepared(null);
    setPreviewUrl(null);
    setCaption("");
    setConsent(false);
    setPreparing(false);
    setBusy(false);
    setWithdrawing(false);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }, [open]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function pickFile(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setPreparing(true);
    try {
      const next = await prepareStoryImage(file);
      setPrepared(next);
      setPreviewUrl(URL.createObjectURL(next));
    } catch (err) {
      setPrepared(null);
      setPreviewUrl(null);
      setError(err instanceof Error ? err.message : "Could not open that photo.");
    } finally {
      setPreparing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function withdrawPending() {
    if (!pending || withdrawing) return;
    setWithdrawing(true);
    setError(null);
    try {
      await api.del(`/stories/${encodeURIComponent(pending.public_id)}`);
      toast.push("Submission withdrawn.", "success");
      await onChanged();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not withdraw the submission.",
      );
    } finally {
      setWithdrawing(false);
    }
  }

  async function submit() {
    if (!prepared || !consent || busy) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", prepared, prepared.name || "story.jpg");
      form.append("caption", caption.trim());
      await api.postForm("/stories", form);
      toast.push("Story sent for review. A moderator will check it soon.", "success");
      await onChanged();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not send your story. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const footer = pending && canPost ? (
    <ModalButton variant="secondary" onClick={onClose}>
      Close
    </ModalButton>
  ) : !canPost ? (
    <ModalButton variant="secondary" onClick={onClose}>
      Close
    </ModalButton>
  ) : (
    <>
      <ModalButton variant="secondary" onClick={onClose} disabled={busy}>
        Cancel
      </ModalButton>
      <Button
        onClick={() => void submit()}
        disabled={!prepared || !consent || preparing || busy}
        loading={busy}
      >
        Send for review
      </Button>
    </>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Have something interesting to share?"
      subtitle="Share a campus moment that happened today — not everything needs to be posted. A moderator reviews every photo before it goes live."
      icon={ImagePlus}
      tone="lime"
      footer={footer}
    >
      {!canPost ? (
        <div className="space-y-3 py-1">
          <div className="flex items-start gap-3 rounded-xl border border-warning-border bg-warning-bg p-3.5">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">
                Link your PESU Academy account to post
              </p>
              <p className="text-xs leading-relaxed text-muted">
                Only verified PESU Pulse students with a linked PESU Academy
                account can submit Campus Stories. You can still view and react
                to everyone else’s stories.
              </p>
            </div>
          </div>
          <Link
            to="/settings"
            onClick={onClose}
            className="inline-flex min-h-11 items-center text-xs font-semibold text-lime hover:underline"
          >
            Open Settings to link your account
          </Link>
        </div>
      ) : pending ? (
        <div className="space-y-3 py-1">
          <div className="flex items-start gap-3 rounded-xl border border-warning-border bg-warning-bg p-3.5">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-ink">Your story is in review</p>
              <p className="text-xs leading-relaxed text-muted">
                A moderator will approve or decline it soon. You can submit
                another story once this one is reviewed or withdrawn.
              </p>
              {pending.caption ? (
                <p className="truncate pt-1 text-[11px] text-ink">
                  “{pending.caption}”
                </p>
              ) : null}
            </div>
          </div>
          {error ? <p className="text-xs text-danger">{error}</p> : null}
          <Button
            variant="danger"
            size="sm"
            loading={withdrawing}
            onClick={() => void withdrawPending()}
          >
            Withdraw submission
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label="Choose a photo for your story"
            onChange={(event) => void pickFile(event.target.files?.[0])}
          />

          {previewUrl ? (
            <div className="overflow-hidden rounded-2xl border border-line bg-black/30">
              <img
                src={previewUrl}
                alt="Selected story preview"
                className="mx-auto max-h-72 w-auto max-w-full object-contain"
              />
              <div className="flex items-center justify-between gap-2 border-t border-line bg-surface px-3 py-2">
                <span className="min-w-0 truncate text-[11px] text-muted">
                  {prepared?.name || "story.jpg"} · ready to upload
                </span>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={busy || preparing}
                  className="min-h-9 shrink-0 rounded-lg px-2.5 text-[11px] font-semibold text-lime hover:bg-hover disabled:opacity-50"
                >
                  Change photo
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={preparing || busy}
              className="flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-elevated px-4 py-6 text-center transition hover:border-lime/50 hover:bg-hover disabled:opacity-60"
            >
              {preparing ? (
                <Loader2 className="size-5 animate-spin text-lime" aria-hidden="true" />
              ) : (
                <ImagePlus className="size-5 text-lime" aria-hidden="true" />
              )}
              <span className="text-sm font-semibold text-ink">
                {preparing ? "Preparing photo…" : "Choose a photo"}
              </span>
              <span className="max-w-xs text-[11px] leading-relaxed text-muted">
                JPEG, PNG or WebP · one photo per story · resized automatically
                before upload.
              </span>
            </button>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="story-caption" className="text-xs font-semibold text-ink">
                Caption <span className="font-normal text-dim">(optional)</span>
              </label>
              <span className="text-[10px] tabular-nums text-dim">
                {caption.length}/{STORY_CAPTION_LIMIT}
              </span>
            </div>
            <textarea
              id="story-caption"
              value={caption}
              onChange={(event) =>
                setCaption(event.target.value.slice(0, STORY_CAPTION_LIMIT))
              }
              rows={2}
              maxLength={STORY_CAPTION_LIMIT}
              placeholder="What's happening on campus? Share something interesting…"
              className="w-full resize-none rounded-xl border border-line bg-elevated px-3 py-2.5 text-sm text-ink placeholder:text-dim focus:border-lime/60 focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-elevated/60 p-3 text-[11px] leading-relaxed text-muted">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-lime"
            />
            <span>
              This is my photo or I have permission to share it. It doesn’t show
              private information, ID cards, phone numbers or anyone who hasn’t
              consented. I understand it will be reviewed before going live.
            </span>
          </label>

          {error ? (
            <p role="alert" className="text-xs leading-relaxed text-danger">
              {error}
            </p>
          ) : null}

          <p className="text-[10px] leading-relaxed text-dim">
            Stories stay live for {limits?.ttl_hours ?? 24} hours after approval
            and are visible to approved PESU Pulse students only. Up to{" "}
            {limits?.daily_submissions ?? 3} submissions per day; one can wait
            for review at a time.
          </p>
        </div>
      )}
    </Modal>
  );
}
