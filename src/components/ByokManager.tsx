import { Check, CheckCircle2, ChevronDown, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { useToast } from "../context/Toast";
import { Modal, ModalButton } from "./ui";
import { ApiError, api } from "../lib/api";
import type { AiByokKey, AiTutorStatus } from "../lib/types";

const PROVIDERS: Array<{
  key: AiByokKey["provider"];
  label: string;
  model: string;
}> = [
  { key: "gemini", label: "Google Gemini", model: "gemini-3.1-flash-lite" },
  { key: "groq", label: "Groq", model: "openai/gpt-oss-120b" },
  { key: "openrouter", label: "OpenRouter", model: "openrouter/free" },
];

const LABEL: Record<AiByokKey["provider"], string> = {
  gemini: "Gemini",
  groq: "Groq",
  openrouter: "OpenRouter",
};

export function ByokManager({
  status,
  onChanged,
}: {
  status: AiTutorStatus;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState<AiByokKey["provider"]>("gemini");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const keys = status.byok_keys ?? [];
  const selected = PROVIDERS.find((item) => item.key === provider) ?? PROVIDERS[0];

  async function save() {
    if (key.trim().length < 10) return;
    setBusy(true);
    setError(null);
    try {
      await api.put("/ai/key", {
        provider,
        key: key.trim(),
        model: model.trim(),
      });
      setKey("");
      setModel("");
      setOpen(false);
      toast.push(`${LABEL[provider]} key saved`, "success");
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save this key.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: AiByokKey) {
    setRemoving(item.provider);
    setError(null);
    try {
      await api.del(`/ai/key/${item.provider}`);
      toast.push(`${LABEL[item.provider]} key removed`, "success");
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not remove this key.");
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="rounded-[14px] border border-line bg-surface p-3.5">
      <div className="flex min-w-0 items-start gap-2">
        <KeyRound
          className="mt-0.5 size-3.5 shrink-0 text-sky"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-[12px] font-semibold leading-4 text-ink">
            Use your own API key
          </p>
          <p className="mt-0.5 text-[10px] leading-4 text-dim">
            Encrypted · bypasses the daily quota
          </p>
        </div>
      </div>

      {keys.length ? (
        <div className="mt-2.5 space-y-1">
          {keys.map((item) => (
            <div
              key={item.provider}
              className="flex items-center gap-1.5 rounded-lg border border-line/60 bg-elevated/40 px-2 py-1.5 text-[10px]"
            >
              <Check className="size-3 shrink-0 text-lime" aria-hidden="true" />
              <span className="font-medium text-ink">
                {LABEL[item.provider]}
              </span>
              <span className="font-mono text-dim">••••{item.hint}</span>
              <span className="ml-auto shrink-0 text-lime">Quota bypassed</span>
              <button
                type="button"
                onClick={() => void remove(item)}
                disabled={removing !== null}
                aria-label={`Remove ${LABEL[item.provider]} key`}
                className="rounded p-1 text-dim transition hover:text-danger"
              >
                {removing === item.provider ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Trash2 className="size-3" />
                )}
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {!open ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-line bg-elevated/60 px-2.5 text-[11px] font-semibold text-ink transition hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
          >
            <Plus className="size-3" aria-hidden="true" /> Add key
          </button>
          <span className="text-[10px] text-dim">Free tiers run out.</span>
        </div>
      ) : null}

      {open ? (
        <div className="mt-3 space-y-2 border-t border-line/60 pt-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-dim">
                Provider
              </span>
              <select
                value={provider}
                onChange={(event) => {
                  setProvider(event.target.value as AiByokKey["provider"]);
                  setModel("");
                }}
                className="h-8 rounded-lg border border-line bg-elevated px-2 text-[11px] text-ink outline-none focus:border-sky/50"
              >
                {PROVIDERS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-dim">
                Model (optional)
              </span>
              <input
                value={model}
                onChange={(event) => setModel(event.target.value)}
                placeholder={selected.model}
                maxLength={80}
                className="h-8 rounded-lg border border-line bg-elevated px-2 font-mono text-[11px] text-ink outline-none placeholder:text-dim focus:border-sky/50"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-dim">
              API key
            </span>
            <input
              type="password"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder="Paste the key from the provider console"
              autoComplete="off"
              spellCheck={false}
              className="h-8 rounded-lg border border-line bg-elevated px-2 font-mono text-[11px] text-ink outline-none placeholder:text-dim focus:border-sky/50"
            />
          </label>
          {error ? (
            <p role="alert" className="text-[11px] text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy || key.trim().length < 10}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-lime px-3 text-[11px] font-semibold text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
              ) : null}
              Save key
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              disabled={busy}
              className="inline-flex h-8 items-center rounded-lg px-2.5 text-[11px] font-medium text-muted transition hover:bg-elevated hover:text-ink disabled:opacity-50"
            >
              Cancel
            </button>
            <span className="text-[10px] text-dim">
              Stored encrypted on this server.
            </span>
          </div>
        </div>
      ) : null}

    </div>
  );
}


export function ByokModal({
  open,
  onClose,
  status,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  status: AiTutorStatus;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [provider, setProvider] = useState<AiByokKey["provider"]>("gemini");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const keys = status.byok_keys ?? [];
  const selected = PROVIDERS.find((item) => item.key === provider) ?? PROVIDERS[0];

  useEffect(() => {
    if (!open) {
      setKey("");
      setModel("");
      setError(null);
      setBusy(false);
      setRemoving(null);
    }
  }, [open]);

  async function save() {
    if (key.trim().length < 10 || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.put("/ai/key", {
        provider,
        key: key.trim(),
        model: model.trim(),
      });
      toast.push(`${LABEL[provider]} key saved`, "success");
      setKey("");
      setModel("");
      onChanged();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save this key.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: AiByokKey) {
    setRemoving(item.provider);
    setError(null);
    try {
      await api.del(`/ai/key/${item.provider}`);
      toast.push(`${LABEL[item.provider]} key removed`, "success");
      onChanged();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not remove this key.",
      );
    } finally {
      setRemoving(null);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="Use your own API key"
      subtitle="Encrypted on this server · bypasses the shared daily quota"
      icon={KeyRound}
      tone="sky"
      footer={
        <>
          <ModalButton
            variant="ghost"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            loading={busy}
            disabled={key.trim().length < 10}
            onClick={() => void save()}
          >
            <Check className="size-3.5" aria-hidden="true" /> Save key
          </ModalButton>
        </>
      }
    >
      <div className="flex flex-col gap-2.5">
        {keys.length ? (
          <div className="space-y-1.5">
            {keys.map((item) => (
              <div
                key={item.provider}
                className="flex items-center gap-2 rounded-[10px] border border-line bg-elevated px-3 py-[7px] text-[11px]"
              >
                <CheckCircle2
                  className="size-3.5 shrink-0 text-lime"
                  aria-hidden="true"
                />
                <span className="font-medium text-ink">
                  {LABEL[item.provider]}
                </span>
                <span className="font-mono text-dim">••••{item.hint}</span>
                <span className="ml-auto shrink-0 text-[10px] text-lime">
                  Quota bypassed
                </span>
                <button
                  type="button"
                  onClick={() => void remove(item)}
                  disabled={removing !== null}
                  aria-label={`Remove ${LABEL[item.provider]} key`}
                  className="rounded p-0.5 text-dim transition hover:text-danger disabled:opacity-50"
                >
                  {removing === item.provider ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Trash2 className="size-3" />
                  )}
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-2">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-[11px] leading-4 text-muted">Provider</span>
            <span className="relative block">
              <select
                value={provider}
                onChange={(event) => {
                  setProvider(event.target.value as AiByokKey["provider"]);
                  setModel("");
                }}
                className="h-[34px] w-full appearance-none rounded-[8px] border border-line bg-elevated px-3 pr-8 text-[12px] font-medium text-ink outline-none focus:border-sky/50"
              >
                {PROVIDERS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 size-3 -translate-y-1/2 text-dim"
                aria-hidden="true"
              />
            </span>
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-[11px] leading-4 text-muted">
              Model (optional)
            </span>
            <input
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder={selected.model}
              maxLength={80}
              className="h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-sky/50"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] leading-4 text-muted">API key</span>
          <span className="relative block">
            <KeyRound
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim"
              aria-hidden="true"
            />
            <input
              type="password"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder="Paste the key from the provider console"
              autoComplete="off"
              spellCheck={false}
              className="h-[34px] w-full rounded-[8px] border border-line bg-elevated pl-8 pr-3 font-mono text-[11px] text-ink outline-none placeholder:font-sans placeholder:text-[12px] placeholder:text-dim focus:border-sky/50"
            />
          </span>
        </label>

        {error ? (
          <p role="alert" className="text-[11px] leading-4 text-danger">
            {error}
          </p>
        ) : null}
        <p className="text-[10px] leading-[14px] text-dim">
          Stored encrypted on this server. Free tiers run out.
        </p>
      </div>
    </Modal>
  );
}
