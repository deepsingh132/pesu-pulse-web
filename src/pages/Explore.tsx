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
  "Career",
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
  const { hidden, isDefault, setHidden } = useJagoHidden();
  const { enabled: thoughtsEnabled, setEnabled: setThoughtsEnabled } =
    useJagoThoughts();
  const completed = features.filter((feature) => states[feature.key]?.completed_at).length;

  return (
    <div className="space-y-5">
      <div data-tour="explore-tour">
      <Card className="overflow-hidden border-lime/25 bg-lime/[0.04] p-5">
        <div className="flex flex-wrap items-center gap-4">
          <JagoFullBody
            className="h-[112px] w-auto shrink-0"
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
                <>
                  <button
                    type="button"
                    onClick={() => setHidden(false)}
                    className="text-[11px] text-lime hover:underline"
                  >
                    Wake Jago
                  </button>
                  {isDefault ? (
                    <span className="text-[10px] leading-4 text-dim">
                      Jago is off by default on phones to keep the screen clear.
                    </span>
                  ) : null}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setThoughtsEnabled(!thoughtsEnabled)}
                    className="text-[11px] text-dim hover:text-ink hover:underline"
                  >
                    {thoughtsEnabled ? "Pause Jago’s thoughts" : "Resume Jago’s thoughts"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHidden(true)}
                    className="text-[11px] text-dim hover:text-ink hover:underline"
                  >
                    Hide Jago
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </Card>
      </div>

      {ORDER.map((category) => {
        const items = features.filter((feature) => feature.category === category);
        if (!items.length) return null;
        return (
          <Card key={category}>
            <CardHeader
              title={category}
              subtitle={`${items.length} feature${items.length === 1 ? "" : "s"}`}
              icon={<Sparkles className="size-4" />}
            />
            <div className="grid gap-2 p-4 sm:grid-cols-2">
              {items.map((feature) => {
                const Icon = feature.icon;
                const status = statusOf(feature, states);
                return (
                  <div
                    key={feature.key}
                    className="flex flex-col rounded-xl border border-line/70 bg-elevated/30 p-3.5"
                  >
                    <div className="flex items-start gap-2">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-lime">
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-ink">{feature.title}</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-muted">
                          {feature.short}
                        </p>
                      </div>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-dim">{feature.category}</span>
                      <Button
                        size="sm"
                        variant={states[feature.key]?.completed_at ? "secondary" : "primary"}
                        onClick={() => startTour(feature)}
                      >
                        {states[feature.key]?.completed_at ? (
                          <>
                            <Check className="size-3.5" /> Revisit
                          </>
                        ) : (
                          <>
                            Show me <ArrowRight className="size-3.5" />
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}

      <p className="text-[11px] leading-relaxed text-dim">
        Jago tips are independent per student and stored on your account, so a
        feature you have already seen will not keep appearing automatically.
        Everything remains available here.
      </p>
    </div>
  );
}
