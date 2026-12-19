import type { ReactNode } from "react";

export function StatRing({
  value,
  size = 148,
  stroke = 11,
  color = "var(--color-lime)",
  label = "Attendance percentage",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
  children?: ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference * (1 - clamped / 100);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-valuetext={`${clamped.toFixed(1)}%`}
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <svg aria-hidden="true" width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-stat-track)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 700ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}

export function Sparkline({
  values,
  color = "var(--color-lime)",
  height = 56,
  className,
}: {
  values: number[];
  color?: string;
  height?: number;
  className?: string;
}) {
  if (values.length < 2) {
    return (
      <div
        className={`flex items-center justify-center text-[11px] text-dim ${className ?? ""}`}
        style={{ height }}
      >
        Not enough history yet
      </div>
    );
  }

  const width = 320;
  const padding = 4;
  const min = Math.min(...values) - 4;
  const max = Math.max(...values) + 4;
  const span = Math.max(1, max - min);
  const step = (width - padding * 2) / (values.length - 1);

  const points = values.map((value, index) => {
    const x = padding + index * step;
    const y = padding + (1 - (value - min) / span) * (height - padding * 2);
    return [x, y] as const;
  });

  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${padding},${height - padding} ${line} ${width - padding},${height - padding}`;

  const last = values[values.length - 1];
  const first = values[0];
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={className}
      style={{ width: "100%", height }}
      role="img"
      aria-label={`Attendance trend: ${first.toFixed(1)}% at the start, ${last.toFixed(1)}% now, over ${values.length} captured points`}
    >
      <polygon points={area} fill={color} opacity={0.09} />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx={points[points.length - 1][0]}
        cy={points[points.length - 1][1]}
        r={2.6}
        fill={color}
      />
    </svg>
  );
}

export function MiniBars({
  values,
  color = "var(--color-lime)",
  height = 34,
  colorFor,
  label,
}: {
  values: number[];
  color?: string;
  height?: number;
  colorFor?: (value: number) => string;
  label?: string;
}) {
  if (!values.length) return null;
  const max = Math.max(...values, 1);
  return (
    <div
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="flex w-fit max-w-full items-end gap-[3px]"
      style={{ height }}
    >
      {values.map((value, index) => (
        <span
          key={index}
          className="w-[6px] flex-none rounded-full"
          style={{
            height: `${Math.max(8, (value / max) * 100)}%`,
            background: colorFor ? colorFor(value) : color,
            opacity: colorFor ? 0.9 : 0.35 + (index / values.length) * 0.65,
          }}
        />
      ))}
    </div>
  );
}
