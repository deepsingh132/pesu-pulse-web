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

export function DailyGoalCard({ data }: { data: GamificationProgress }) {
  const goal = data.goals.daily;
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl border border-amber/25 bg-amber/10 text-amber">
            <Target className="size-4" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
              Daily goal
            </p>
            <p className="text-sm font-semibold text-ink">
              {goal.reviewed} / {goal.cards} reviews
            </p>
          </div>
        </div>
        <Badge tone={goal.met ? "lime" : "muted"}>
          {goal.met ? "Complete" : "In progress"}
        </Badge>
      </div>

      <ProgressBar
        value={goalPercent(goal.reviewed, goal.cards)}
        color="var(--color-amber)"
        label="Daily goal progress"
        className="mt-4"
      />
      <p className="mt-2 text-[10px] leading-relaxed text-dim">
        {goal.met
          ? `+${goal.xp} XP earned. Every extra review is a bonus.`
          : `${Math.max(0, goal.cards - goal.reviewed)} more review${
              goal.cards - goal.reviewed === 1 ? "" : "s"
            } for +${goal.xp} XP.`}
      </p>

      <div className="mt-4 flex items-center justify-between border-t border-line/60 pt-3 text-[10px]">
        <span className="flex items-center gap-1.5 text-dim">
          <Flame className="size-3 text-amber" />
          {data.streak.current === 1
            ? "1 day streak"
            : `${data.streak.current} day streak`}
        </span>
        <span className="text-dim">
          {data.xp.week.toLocaleString()} XP this week
        </span>
      </div>
    </Card>
  );
}

export function WeeklyGoalCard({ data }: { data: GamificationProgress }) {
  const goal = data.goals.weekly;
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl border border-sky/25 bg-sky/10 text-sky">
            <CalendarRange className="size-4" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
              Weekly goal
            </p>
            <p className="text-sm font-semibold text-ink">
              {goal.reviewed} / {goal.cards} reviews
            </p>
          </div>
        </div>
        <Badge tone={goal.met ? "lime" : "sky"}>
          {goal.met ? "Complete" : `${goal.days_active} active days`}
        </Badge>
      </div>

      <ProgressBar
        value={goalPercent(goal.reviewed, goal.cards)}
        color="var(--color-sky)"
        label="Weekly goal progress"
        className="mt-4"
      />
      <p className="mt-2 text-[10px] leading-relaxed text-dim">
        {goal.met
          ? "That is five study days' worth of reviews. Nicely done."
          : `${Math.max(0, goal.cards - goal.reviewed)} more review${
              goal.cards - goal.reviewed === 1 ? "" : "s"
            } before Sunday.`}
      </p>

      <div className="mt-4 flex items-center justify-between border-t border-line/60 pt-3 text-[10px]">
        <span className="text-dim">
          {shortDate(goal.week_start)} – {shortDate(goal.week_end)}
        </span>
        <span className="flex items-center gap-1 text-dim">
          <CheckCircle2 className="size-3 text-sky" />
          {goal.days_goal_met} daily goal{goal.days_goal_met === 1 ? "" : "s"} met
        </span>
      </div>
    </Card>
  );
}

