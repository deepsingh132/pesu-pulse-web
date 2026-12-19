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
  const onOpenLanding =
    typeof window !== "undefined" && window.location.pathname === "/open";
  const onAuthPage =
    typeof window !== "undefined" &&
    ["/login", "/forgot-password", "/reset-password", "/verify-email"].includes(
      window.location.pathname,
    );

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
    onOpenLanding ||
    onAuthPage ||
    install.installed ||
    snoozed ||
    !ready
  ) {
    return null;
  }

  const copy = platformCopy();
  const CopyIcon = copy.icon;

  return (
    <aside
      role="region"
      aria-label="Install PESU Pulse"
      className="fixed inset-x-3 bottom-[calc(4.9rem+env(safe-area-inset-bottom))] z-[70] sm:left-auto sm:right-6 sm:w-[26rem] sm:bottom-6"
    >
      <div className="rounded-2xl border border-lime/25 bg-surface/95 p-4 shadow-2xl backdrop-blur">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-lime/15 text-lime">
            <BellRing className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">
              Install PESU Pulse for instant alerts
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Get a push the moment attendance is marked present or absent,
              plus deadlines, results and class reminders — even when the app is
              closed.
            </p>
            <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-sky">
              <CopyIcon className="mt-0.5 size-3.5 shrink-0" />
              <span>{copy.action}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss install prompt"
            className="tap-target flex items-center justify-center rounded-lg text-dim transition hover:bg-elevated hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          {install.canInstall ? (
            <Button size="sm" onClick={() => void installNow()} loading={busy}>
              <Download className="size-3.5" />
              Install app
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={dismiss}>
            Not now
          </Button>
        </div>
      </div>
    </aside>
  );
}
