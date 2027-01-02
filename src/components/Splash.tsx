import { Activity } from "lucide-react";

const PULSE_PATH = "M0 7h15l2.5-5 3.5 10 4-12 4 10 3-5 2 2H54";

export function Splash() {
  return (
    <div
      role="status"
      aria-label="Loading PESU Pulse"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas"
    >
      <span className="flex size-12 items-center justify-center rounded-[14px] bg-lime text-on-primary">
        <Activity className="size-6" strokeWidth={2.5} aria-hidden="true" />
      </span>
      <p className="text-xs font-semibold uppercase leading-4 tracking-[0.2em] text-dim">
        PESU Pulse
      </p>
      <svg
        width="96"
        height="24"
        viewBox="0 0 54 14"
        aria-hidden="true"
        className="splash-pulse"
      >
        <path d={PULSE_PATH} className="splash-pulse-base" />
        <path d={PULSE_PATH} pathLength={1} className="splash-pulse-trace" />
      </svg>
    </div>
  );
}
