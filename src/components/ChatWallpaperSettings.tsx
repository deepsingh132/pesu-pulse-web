import { RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";

import { Button, Modal, cx } from "./ui";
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
      wide
    >
      <div className="space-y-5">
        <div className="relative h-44 overflow-hidden rounded-2xl border border-line">
          <ChatWallpaper wallpaper={draft} />
          <div className="relative z-10 flex h-full flex-col justify-end gap-2 p-4">
            <div className="max-w-[75%] rounded-2xl rounded-bl-md border border-line bg-elevated px-3 py-2 text-[11px] text-ink shadow-sm">
              This is what your chat will look like.
            </div>
            <div className="ml-auto max-w-[75%] rounded-2xl rounded-br-md bg-lime px-3 py-2 text-[11px] text-on-primary shadow-sm">
              Nice, I can still read everything.
            </div>
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold text-ink">Presets</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => setDraft(preset.value)}
                className="overflow-hidden rounded-xl border border-line text-left transition hover:border-lime/50"
              >
                <span className="relative block h-12">
                  <ChatWallpaper wallpaper={preset.value} />
                </span>
                <span className="block bg-surface px-2 py-1.5 text-[10px] font-medium text-ink">
                  {preset.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold text-ink">Background</p>
          <div className="mt-2 flex flex-wrap gap-2">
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
                  "rounded-lg border px-3 py-1.5 text-[11px] font-medium transition",
                  draft.style === value
                    ? "border-lime/50 bg-lime/10 text-lime"
                    : "border-line text-muted hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {draft.style !== "theme" ? (
            <div className="mt-3 flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-[11px] text-muted">
                {draft.style === "gradient" ? "Start" : "Colour"}
                <input
                  type="color"
                  value={draft.color}
                  onChange={(event) => patch({ color: event.target.value })}
                  aria-label="Wallpaper colour"
                  className="size-8 cursor-pointer rounded-lg border border-line bg-transparent p-0.5"
                />
              </label>
              {draft.style === "gradient" ? (
                <label className="flex items-center gap-2 text-[11px] text-muted">
                  End
                  <input
                    type="color"
                    value={draft.color2}
                    onChange={(event) => patch({ color2: event.target.value })}
                    aria-label="Wallpaper gradient end colour"
                    className="size-8 cursor-pointer rounded-lg border border-line bg-transparent p-0.5"
                  />
                </label>
              ) : null}
            </div>
          ) : (
            <p className="mt-2 text-[10px] text-dim">
              Theme uses the same surface as the rest of PESU Pulse in light and
              dark mode.
            </p>
          )}
        </div>

        <div>
          <p className="text-[11px] font-semibold text-ink">Doodles</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {DOODLES.map((entry) => (
              <button
                key={entry.key}
                type="button"
                aria-pressed={draft.doodle === entry.key}
                onClick={() => patch({ doodle: entry.key })}
                className={cx(
                  "rounded-lg border px-3 py-1.5 text-[11px] font-medium transition",
                  draft.doodle === entry.key
                    ? "border-lime/50 bg-lime/10 text-lime"
                    : "border-line text-muted hover:text-ink",
                )}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold text-ink">Doodle colour</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={!draft.doodle_color}
              onClick={() => patch({ doodle_color: "" })}
              className={cx(
                "rounded-lg border px-2.5 py-1.5 text-[10px] transition",
                !draft.doodle_color
                  ? "border-lime/50 bg-lime/10 text-lime"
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
                  "size-7 rounded-full border-2 transition",
                  draft.doodle_color === color
                    ? "scale-110 border-ink"
                    : "border-transparent hover:scale-105",
                )}
                style={{ backgroundColor: color }}
              />
            ))}
            <input
              type="color"
              value={draft.doodle_color || "#4b5563"}
              onChange={(event) =>
                patch({ doodle_color: event.target.value })
              }
              aria-label="Custom doodle colour"
              className="size-8 cursor-pointer rounded-lg border border-line bg-transparent p-0.5"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
          <Button
            variant="ghost"
            onClick={() => setDraft(DEFAULT_CHAT_WALLPAPER)}
          >
            <RotateCcw className="size-3.5" /> Reset
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => onSave(draft)} loading={saving}>
              Save wallpaper
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
