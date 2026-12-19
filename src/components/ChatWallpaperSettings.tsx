import { Check, CheckCheck, Palette, Plus, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";

import { Modal, ModalButton, cx } from "./ui";
import {
  ChatWallpaper,
  DEFAULT_CHAT_WALLPAPER,
} from "./ChatWallpaper";
import type { ChatWallpaper as ChatWallpaperSettings } from "../lib/types";

const DOODLES: Array<{
  key: ChatWallpaperSettings["doodle"];
  label: string;
}> = [
  { key: "class", label: "Class doodles" },
  { key: "jago", label: "Jago doodles" },
  { key: "study", label: "Study doodles" },
  { key: "none", label: "No doodles" },
];

const DOODLE_COLORS = [
  "#3d6900",
  "#b06a4a",
  "#5b6b8c",
  "#7a5b9e",
  "#0b63b6",
  "#b3261e",
];

const PRESETS: Array<{
  key: string;
  label: string;
  value: ChatWallpaperSettings;
}> = [
  {
    key: "theme",
    label: "Theme",
    value: DEFAULT_CHAT_WALLPAPER,
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    value: {
      style: "solid",
      color: "#efeae2",
      color2: "#e4ddcf",
      doodle: "class",
      doodle_color: "#b5a58a",
    },
  },
  {
    key: "sage",
    label: "Sage",
    value: {
      style: "gradient",
      color: "#e7f0da",
      color2: "#c9ddb5",
      doodle: "study",
      doodle_color: "#5d7d3e",
    },
  },
  {
    key: "midnight",
    label: "Midnight",
    value: {
      style: "gradient",
      color: "#10161c",
      color2: "#1f2a34",
      doodle: "jago",
      doodle_color: "#7cc7ff",
    },
  },
  {
    key: "sunset",
    label: "Sunset",
    value: {
      style: "gradient",
      color: "#fde7cf",
      color2: "#f7c6c7",
      doodle: "class",
      doodle_color: "#b06a4a",
    },
  },
  {
    key: "plain",
    label: "Paper only",
    value: {
      style: "solid",
      color: "#eee7f5",
      color2: "#eee7f5",
      doodle: "none",
      doodle_color: "",
    },
  },
];

export function ChatWallpaperSettings({
  open,
  onClose,
  wallpaper,
  saving,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  wallpaper: ChatWallpaperSettings;
  saving: boolean;
  onSave: (wallpaper: ChatWallpaperSettings) => void;
}) {
  const [draft, setDraft] = useState<ChatWallpaperSettings>(wallpaper);

  useEffect(() => {
    if (open) setDraft(wallpaper);
  }, [open, wallpaper]);

  function patch(update: Partial<ChatWallpaperSettings>) {
    setDraft((current) => ({ ...current, ...update }));
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chat wallpaper"
      subtitle="Only you can see this. It applies to every conversation."
      icon={Palette}
      tone="lime"
      wide
      footer={
        <>
          <ModalButton
            variant="ghost"
            onClick={() => setDraft(DEFAULT_CHAT_WALLPAPER)}
            className="sm:mr-auto"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" /> Reset
          </ModalButton>
          <ModalButton variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            onClick={() => onSave(draft)}
            loading={saving}
          >
            <Check className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Save wallpaper</span>
            <span className="sm:hidden">Save</span>
          </ModalButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="relative h-[132px] overflow-hidden rounded-[12px] border border-line sm:h-[164px]">
          <ChatWallpaper wallpaper={draft} />
          <div className="relative z-10 flex h-full flex-col px-4 py-2.5 sm:px-5 sm:py-3">
            <span className="mx-auto rounded-full border border-line/70 bg-elevated/85 px-2 py-0.5 text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
              Today
            </span>
            <div className="mt-2.5 max-w-[220px] rounded-[10px] rounded-bl-[3px] border border-line bg-elevated/90 px-3 py-2 sm:max-w-[250px]">
              <p className="text-[10px] font-semibold leading-3 text-sky">
                Aarav Sharma
              </p>
              <p className="mt-0.5 text-[11px] leading-4 text-ink">
                This is what your chat will look like.
              </p>
              <p className="mt-0.5 text-right text-[9px] leading-3 text-dim">
                10:02
              </p>
            </div>
            <div className="ml-auto mt-auto max-w-[220px] rounded-[10px] rounded-br-[3px] bg-lime px-3 py-2 sm:max-w-[250px]">
              <p className="text-[11px] leading-4 text-on-primary">
                Nice, I can still read everything.
              </p>
              <p className="mt-0.5 flex items-center justify-end gap-1 text-[9px] leading-3 text-on-primary/70">
                10:05 <CheckCheck className="size-2.5" aria-hidden="true" />
              </p>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
              Presets
            </p>
            <p className="text-[10px] leading-3 text-dim">
              Applies to every conversation
            </p>
          </div>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {PRESETS.map((preset) => {
              const selected =
                draft.style === preset.value.style &&
                draft.color === preset.value.color &&
                draft.color2 === preset.value.color2 &&
                draft.doodle === preset.value.doodle &&
                draft.doodle_color === preset.value.doodle_color;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => setDraft(preset.value)}
                  aria-pressed={selected}
                  className={cx(
                    "overflow-hidden rounded-[10px] border text-left transition",
                    selected
                      ? "border-lime/70 ring-1 ring-lime/20"
                      : "border-line hover:border-lime/40",
                  )}
                >
                  <span className="relative block h-8">
                    <ChatWallpaper wallpaper={preset.value} />
                  </span>
                  <span
                    className={cx(
                      "flex items-center justify-between gap-1 bg-surface px-2 py-1 text-[10px] font-medium leading-4",
                      selected ? "text-lime" : "text-ink",
                    )}
                  >
                    <span className="truncate">{preset.label}</span>
                    {selected ? (
                      <Check className="size-3 shrink-0" aria-hidden="true" />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
            Background
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {(
              [
                ["theme", "Theme"],
                ["solid", "Solid colour"],
                ["gradient", "Gradient"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={draft.style === value}
                onClick={() => patch({ style: value })}
                className={cx(
                  "h-7 rounded-[8px] border px-2.5 text-[10px] font-semibold leading-4 transition",
                  draft.style === value
                    ? "border-lime/35 bg-lime/[0.08] text-lime"
                    : "border-line text-muted hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {draft.style !== "theme" ? (
            <div className="mt-2.5 flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-[10px] text-muted">
                {draft.style === "gradient" ? "Start" : "Colour"}
                <input
                  type="color"
                  value={draft.color}
                  onChange={(event) => patch({ color: event.target.value })}
                  aria-label="Wallpaper colour"
                  className="size-7 cursor-pointer rounded-[8px] border border-line bg-transparent p-0.5"
                />
              </label>
              {draft.style === "gradient" ? (
                <label className="flex items-center gap-2 text-[10px] text-muted">
                  End
                  <input
                    type="color"
                    value={draft.color2}
                    onChange={(event) => patch({ color2: event.target.value })}
                    aria-label="Wallpaper gradient end colour"
                    className="size-7 cursor-pointer rounded-[8px] border border-line bg-transparent p-0.5"
                  />
                </label>
              ) : null}
            </div>
          ) : (
            <p className="mt-1.5 max-w-[460px] text-[10px] leading-[14px] text-dim">
              Theme uses the same surface as the rest of PESU Pulse in light and
              dark mode.
            </p>
          )}
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
            Doodles
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {DOODLES.map((entry) => (
              <button
                key={entry.key}
                type="button"
                aria-pressed={draft.doodle === entry.key}
                onClick={() => patch({ doodle: entry.key })}
                className={cx(
                  "h-7 rounded-[8px] border px-2.5 text-[10px] font-semibold leading-4 transition",
                  draft.doodle === entry.key
                    ? "border-lime/35 bg-lime/[0.08] text-lime"
                    : "border-line text-muted hover:text-ink",
                )}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
            Doodle colour
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={!draft.doodle_color}
              onClick={() => patch({ doodle_color: "" })}
              className={cx(
                "h-7 rounded-[8px] border px-2.5 text-[10px] font-semibold leading-4 transition",
                !draft.doodle_color
                  ? "border-lime/35 bg-lime/[0.08] text-lime"
                  : "border-line text-muted hover:text-ink",
              )}
            >
              Auto
            </button>
            {DOODLE_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Doodle colour ${color}`}
                aria-pressed={draft.doodle_color === color}
                onClick={() => patch({ doodle_color: color })}
                className={cx(
                  "size-[22px] rounded-full border-2 transition",
                  draft.doodle_color === color
                    ? "border-ink"
                    : "border-transparent hover:scale-105",
                )}
                style={{ backgroundColor: color }}
              />
            ))}
            <label
              className="relative flex size-[22px] cursor-pointer items-center justify-center rounded-full border border-dashed border-line text-dim transition hover:text-ink"
              title="Custom doodle colour"
            >
              <Plus className="size-3" aria-hidden="true" />
              <input
                type="color"
                value={draft.doodle_color || "#4b5563"}
                onChange={(event) =>
                  patch({ doodle_color: event.target.value })
                }
                aria-label="Custom doodle colour"
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </label>
          </div>
        </div>
      </div>
    </Modal>
  );
}
