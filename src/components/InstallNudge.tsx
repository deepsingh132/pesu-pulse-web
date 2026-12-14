import { BellRing, Download, Share, Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "./ui";
import { useInstallPrompt } from "../lib/useInstallPrompt";

const SNOOZE_KEY = "pulse:install-prompt-until";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function platformCopy() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const inApp = /FBAN|FBAV|Instagram|Line\//i.test(ua) || /; wv\)/i.test(ua);
  const firefox = /Firefox|FxiOS/i.test(ua);
  const safari =
    /Safari/i.test(ua) &&
    !/Chrome|CriOS|Edg|OPR|Firefox|FxiOS/i.test(ua);

  if (inApp) {
    return {
      action: "Open this page in Chrome or Safari to install the app.",
      icon: Share,
    };
  }
  if (ios && safari) {
    return {
      action: "Tap Share, then “Add to Home Screen”.",
      icon: Share,
    };
  }
  if (android) {
    return {
      action: "Use the browser menu → “Install app” or “Add to Home screen”.",
      icon: Smartphone,
    };
  }
  if (firefox) {
    return {
      action: "Install is not available in Firefox. Open in Chrome or Edge for the app.",
      icon: Smartphone,
    };
  }
  if (safari) {
    return {
      action: "Use File → “Add to Dock” (macOS) or Share → “Add to Home Screen”.",
      icon: Share,
    };
  }
  return {
    action: "Use the install icon in your browser’s address bar.",
    icon: Download,
  };
}

/**
 * A site-wide install prompt. It appears only when the PWA is not already
 * running standalone, and snoozes for a week when dismissed.
 */
export function InstallNudge() {
  const install = useInstallPrompt();
  const [snoozed, setSnoozed] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const embedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("embed");
  const onAuthPage =
    typeof window !== "undefined" && window.location.pathname === "/login";

  useEffect(() => {
    try {
      const until = Number(localStorage.getItem(SNOOZE_KEY) || "0");
      setSnoozed(Number.isFinite(until) && until > Date.now());
    } catch {
      setSnoozed(false);
    }
    const timer = window.setTimeout(() => setReady(true), 2200);
    return () => window.clearTimeout(timer);
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
    } catch {
      /* private mode */
    }
    setSnoozed(true);
  }

  async function installNow() {
    setBusy(true);
    try {
      await install.install();
    } finally {
      setBusy(false);
    }
  }

  if (
    embedded ||
    onAuthPage ||
    install.installed ||
    snoozed ||
    !ready
  ) {
    return null;
  }

  const copy = platformCopy();
  const CopyIcon = copy.icon;

