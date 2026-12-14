import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Capture the event even if it fires before the React tree mounts.
let earlyPrompt: BeforeInstallPromptEvent | null = null;

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean })
    .standalone;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    Boolean(iosStandalone)
  );
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    earlyPrompt = event as BeforeInstallPromptEvent;
    window.dispatchEvent(new Event("pulse:install-available"));
  });
}

/** Captures Chrome/Edge's install prompt and exposes it as a button action. */
export function useInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    earlyPrompt,
  );
  const [installed, setInstalled] = useState(isStandalone);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      earlyPrompt = event as BeforeInstallPromptEvent;
      setDeferred(earlyPrompt);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      earlyPrompt = null;
    };
    const onAvailable = () => setDeferred(earlyPrompt);
    const media = window.matchMedia("(display-mode: standalone)");
    const onDisplay = () => {
      if (media.matches) onInstalled();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("pulse:install-available", onAvailable);
    media.addEventListener("change", onDisplay);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("pulse:install-available", onAvailable);
      media.removeEventListener("change", onDisplay);
    };
  }, []);

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    if (choice?.outcome === "accepted") setInstalled(true);
    setDeferred(null);
    earlyPrompt = null;
  }

  return {
    canInstall: Boolean(deferred),
    installed,
    install,
    dismissPrompt: () => setDeferred(null),
  };
}
