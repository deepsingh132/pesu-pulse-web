import { ArrowRight, Check, Compass, Sparkles } from "lucide-react";

import { JagoFullBody } from "../components/JagoFullBody";
import { Badge, Button, Card, CardHeader } from "../components/ui";
import { useAuth } from "../context/Auth";
import { useDiscovery } from "../context/Discovery";
import { usePlatformTour } from "../context/PlatformTour";
import { useJagoHidden, useJagoThoughts } from "../lib/jago";
import type { FeatureCategory, FeatureTour } from "../lib/features";

const ORDER: FeatureCategory[] = [
  "Start here",
  "Study",
  "Attendance",
  "Section",
  "Privacy & data",
];

function statusOf(
  feature: FeatureTour,
  states: Record<string, { seen_at: string | null; dismissed_at: string | null; completed_at: string | null }>,
): { label: string; tone: "lime" | "sky" | "amber" | "muted" } {
  const state = states[feature.key];
  if (state?.completed_at) return { label: "Explored", tone: "lime" };
  if (state?.seen_at) return { label: "Viewed", tone: "sky" };
  if (state?.dismissed_at) return { label: "Skipped", tone: "amber" };
  return { label: "New", tone: "muted" };
}

export function ExplorePage() {
  const { user } = useAuth();
  const { features, states, startTour } = useDiscovery();
  const { start: startPlatformTour } = usePlatformTour();
  const cosmetic =
    user?.gamification_enabled && (user.platform_features.rewards ?? false)
      ? (user.jago_cosmetic ?? "none")
      : "none";
  const { hidden, setHidden } = useJagoHidden();
  const { enabled: thoughtsEnabled, setEnabled: setThoughtsEnabled } =
    useJagoThoughts();
  const completed = features.filter((feature) => states[feature.key]?.completed_at).length;

  return (
    <div className="space-y-5">
      <div data-tour="explore-tour">
      <Card className="overflow-hidden border-lime/25 bg-lime/[0.04] p-5">
        <div className="flex flex-wrap items-center gap-4">
          <JagoFullBody
            className="h-28 w-auto shrink-0"
            animated
            cosmetic={cosmetic}
          />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-lime">
              <Compass className="size-3.5" /> Explore PESU Pulse
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Hi, I’m Jago. Let’s find your next shortcut.
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
              Pick anything that looks useful and I’ll walk you through it on the
              actual page. New tips also appear occasionally — one at a time, and
              never the same feature twice.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="text-[11px] text-dim">
                {completed} of {features.length} features explored
              </p>
              <Button size="sm" variant="secondary" onClick={startPlatformTour}>
                <Sparkles className="size-3.5" /> Replay full tour
              </Button>
              {hidden ? (
                <button
                  type="button"
                  onClick={() => setHidden(false)}
                  className="text-[11px] text-lime hover:underline"
                >
                  Wake Jago
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setThoughtsEnabled(!thoughtsEnabled)}
                  className="text-[11px] text-dim hover:text-ink hover:underline"
                >
                  {thoughtsEnabled ? "Pause Jago’s thoughts" : "Resume Jago’s thoughts"}
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>
      </div>

