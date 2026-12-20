import type { ReactNode } from "react";

import { JagoFullBody } from "./JagoFullBody";
import { useAuth } from "../context/Auth";
import { cx } from "./ui";

export function JagoCoach({
  title,
  children,
  action,
  className = "",
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const { user } = useAuth();
  const cosmetic =
    user?.gamification_enabled && (user.platform_features.rewards ?? false)
      ? (user.jago_cosmetic ?? "none")
      : "none";
  return (
    <div
      className={cx(
        "flex flex-wrap items-center gap-3 rounded-xl border border-lime/25 bg-lime/[0.04] px-3.5 py-3",
        className,
      )}
    >
      <JagoFullBody
        className="h-[64px] w-auto shrink-0"
        animated
        cosmetic={cosmetic}
      />
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-[0.14em] text-lime">
          Jago suggests
        </p>
        <p className="mt-0.5 text-xs font-semibold text-ink">{title}</p>
        <div className="mt-0.5 text-[11px] leading-relaxed text-muted">
          {children}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
