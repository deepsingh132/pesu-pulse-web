import { ArrowUpRight, ExternalLink, Smartphone } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

import { Button, Card } from "../components/ui";

/**
 * Public landing page for email CTAs.
 *
 * Android App Links should intercept this before the page loads. If the current
 * browser or email client does not honor them, this page offers an explicit
 * intent:// button and a normal web fallback.
 */
export function OpenAppPage() {
  const [params] = useSearchParams();
  const raw = params.get("to") || "/";
  const target =
    raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  const isAndroid =
    typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
  // Keep the browser fallback on whichever host the student opened. The
  // Android App Link host stays on the custom domain configured in the app.
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://pesupulse.vercel.app";
  const webUrl = `${origin}${target}`;
  const intentUrl =
    `intent://pesupulse.mandeep.app${target}` +
    "#Intent;scheme=https;package=com.pesupulse.app;" +
    `S.browser_fallback_url=${encodeURIComponent(webUrl)};end`;

  useEffect(() => {
    if (!isAndroid) return;
    const timer = window.setTimeout(() => {
      window.location.href = intentUrl;
    }, 250);
    return () => window.clearTimeout(timer);
  }, [intentUrl, isAndroid]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-md p-6 text-center">
        <span className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-lime text-on-primary">
          <Smartphone className="size-5" />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-ink">
          Open PESU Pulse
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          If the app does not open automatically, use the button below. Your
          session and notifications stay on this device.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <a href={isAndroid ? intentUrl : webUrl}>
            <Button className="w-full">
              Open in app <ArrowUpRight className="size-4" />
            </Button>
          </a>
          <a href={webUrl}>
            <Button className="w-full" variant="secondary">
              Continue in browser <ExternalLink className="size-4" />
            </Button>
          </a>
        </div>
        <p className="mt-4 text-[10px] leading-relaxed text-dim">
          Android opens the installed app when App Links are verified. If it is
          not installed, the browser version is used.
        </p>
      </Card>
    </main>
  );
}
