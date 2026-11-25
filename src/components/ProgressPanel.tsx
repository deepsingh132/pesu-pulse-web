import {
  CalendarRange,
  CheckCircle2,
  Flame,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";

import { Badge, Button, Card, CardHeader, ProgressBar, Skeleton } from "./ui";
import type { GamificationProgress } from "../lib/types";
import { useApi } from "../lib/useApi";

function goalPercent(value: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, (value / target) * 100);
}

function shortDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function LevelCard({ data }: { data: GamificationProgress }) {
  const { xp } = data;
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl border border-lime/25 bg-lime/10 text-lime">
            <Sparkles className="size-4" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
              Level
            </p>
            <p className="text-sm font-semibold text-ink">Level {xp.level}</p>
          </div>
        </div>
        <Trophy className="size-4 text-amber" />
      </div>

      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="text-3xl font-semibold leading-none text-ink">
          {xp.total.toLocaleString()}
        </span>
        <span className="text-[11px] font-medium text-dim">XP</span>
      </div>
      <p className="mt-1 text-[10px] text-dim">
        {xp.today > 0
          ? `+${xp.today.toLocaleString()} XP today`
          : "Study today to earn your first XP"}
      </p>

      <ProgressBar
        value={xp.progress}
        label="Level progress"
        className="mt-3"
      />
      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-dim">
        <span>
          {xp.remaining.toLocaleString()} XP to Level {xp.next_level}
        </span>
        <span>
          {xp.into_level.toLocaleString()}/{xp.level_span.toLocaleString()}
        </span>
      </div>

      <div className="mt-4 flex items-end gap-1.5">
        {xp.curve.map((step) => {
          const current = step.level === xp.level;
          return (
            <div key={step.level} className="min-w-0 flex-1 text-center">
              <div
                className={`mx-auto flex size-6 items-center justify-center rounded-full border text-[10px] font-semibold ${
                  current
                    ? "border-lime/40 bg-lime/15 text-lime"
                    : "border-line bg-elevated/50 text-dim"
                }`}
              >
                {step.level}
              </div>
              <p className="mt-1 truncate text-[8px] text-dim">
                {step.xp.toLocaleString()}
              </p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

