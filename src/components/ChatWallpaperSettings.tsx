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

