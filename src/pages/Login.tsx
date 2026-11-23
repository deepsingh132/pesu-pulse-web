import { Activity, ArrowRight, Database, Sparkles } from "lucide-react";
import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";

import { ThemeToggleButton } from "../components/ThemeToggle";
import { Button } from "../components/ui";
import { useAuth } from "../context/Auth";
import { ApiError } from "../lib/api";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get("next") || "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) return <Navigate to={next} replace />;

  async function enterDemo() {
    setBusy(true);
    setError(null);
    try {
      await login();
      navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not open the demo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.05fr_1fr]">
      <div className="fixed right-4 top-[calc(1rem+env(safe-area-inset-top))] z-50">
        <ThemeToggleButton className="size-10 bg-surface/85 backdrop-blur" />
      </div>
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-surface px-12 py-10 lg:flex">
        <div
          className="pointer-events-none absolute -left-24 top-1/3 size-[420px] rounded-full opacity-20 blur-[110px]"
          style={{ background: "var(--color-lime)" }}
        />
        <div className="relative flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-lime text-on-primary">
            <Activity className="size-5" strokeWidth={2.5} />
          </span>
          <span>
            <span className="block text-sm font-semibold">PESU Pulse</span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-dim">
              your class, in sync
            </span>
          </span>
        </div>

        <div className="relative max-w-lg">
          <h1 className="text-4xl font-semibold leading-[1.12] tracking-tight">
            Know exactly how many classes you can{" "}
            <span className="text-lime">skip</span>.
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-muted">
            An interactive frontend showcase: attendance budgets, exam countdowns,
            study decks, section chat and a little gamification, all running on
            synthetic demo data in your browser.
          </p>

          <div className="mt-10 space-y-4">
            {[
              ["Live bunk maths", "Targets, projections and recovery plans per subject."],
              ["Daily brief", "Attendance risk, classes, deadlines and due cards in one view."],
              ["Study loop", "Flashcards, exam mode, duels and section chat."],
            ].map(([title, body]) => (
              <div key={title} className="flex items-start gap-3">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-lime" />
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-xs text-muted">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[11px] leading-relaxed text-dim">
          Unofficial project, not affiliated with PES University. Demo build only —
          no backend, no real accounts and no personal data.
        </p>
      </div>

      <div className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-xl bg-lime text-on-primary">
              <Activity className="size-5" strokeWidth={2.5} />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold">PESU Pulse</span>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-dim">
                your class, in sync
              </span>
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/25 bg-lime/10 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-lime">
            <Database className="size-3" /> Demo mode
          </span>
          <h2 className="mt-4 text-xl font-semibold tracking-tight">
            Explore the student experience
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            This source-available build runs entirely in your browser with a local
            mock API and seeded synthetic data.
          </p>

          {error ? (
            <p className="mt-5 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </p>
          ) : null}

          <Button
            type="button"
            loading={busy}
            className="mt-6 w-full"
            onClick={() => void enterDemo()}
          >
            Enter the demo <ArrowRight className="size-4" />
          </Button>

          <div className="mt-6 space-y-2 border-t border-line/70 pt-4 text-[11px] leading-relaxed text-dim">
            <p>All names, marks, chats and attendance in this demo are fictional.</p>
            <p>No network requests leave your browser; data resets on refresh.</p>
            <p>Unofficial project, not affiliated with PES University.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
