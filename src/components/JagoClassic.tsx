/**
 * Frozen v1 of Jago's original head-and-shoulders illustration.
 *
 * Kept as a design backup. The sidebar, header and feature-tour cards still use
 * this version; the floating companion uses JagoFullBody.
 */
export type JagoAnimation = "idle" | "wave" | "bounce" | "ear" | "trunk";

export function Jago({
  className = "size-10",
  mood = "happy",
  animated = false,
  animation = "idle",
}: {
  className?: string;
  mood?: "happy" | "wave";
  animated?: boolean;
  animation?: JagoAnimation;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={`jago ${animated ? "jago--animated" : ""} jago--${animation} ${className}`}
      role="img"
      aria-label="Jago the PESU Pulse elephant"
    >
      <circle cx="60" cy="60" r="56" fill="var(--color-lime)" opacity="0.16" />
      <g className="jago-bob">
        <g className="jago-ear jago-ear-left">
          <ellipse
            cx="26"
            cy="56"
            rx="18"
            ry="23"
            fill="var(--color-elevated)"
            stroke="var(--color-ink)"
            strokeWidth="3"
          />
        </g>
        <g className="jago-ear jago-ear-right">
          <ellipse
            cx="94"
            cy="56"
            rx="18"
            ry="23"
            fill="var(--color-elevated)"
            stroke="var(--color-ink)"
            strokeWidth="3"
          />
        </g>
        <ellipse
          cx="60"
          cy="57"
          rx="35"
          ry="34"
          fill="var(--color-lime)"
          stroke="var(--color-ink)"
          strokeWidth="3.5"
        />
        <g className="jago-trunk">
          <path
            d="M51 78c0 12 4 21 12 21 9 0 12-8 8-14-3-4-7-4-8-1"
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M54 88c-6 0-9 4-8 8 2 4 7 5 11 3"
            fill="none"
            stroke="var(--color-lime)"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
        <g className="jago-eyes">
          <ellipse cx="48" cy="49" rx="4.5" ry="5.5" fill="var(--color-ink)" />
          <ellipse cx="72" cy="49" rx="4.5" ry="5.5" fill="var(--color-ink)" />
          <circle cx="49.5" cy="47" r="1.6" fill="var(--color-surface)" />
          <circle cx="73.5" cy="47" r="1.6" fill="var(--color-surface)" />
        </g>
        <path
          d="M52 64c4 3 12 3 16 0"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {mood === "wave" || animation === "wave" ? (
          <path
            className="jago-arm"
            d="M92 82c6-5 8-12 6-18"
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="5"
            strokeLinecap="round"
          />
        ) : null}
        <circle cx="43" cy="61" r="4" fill="var(--color-danger)" opacity="0.2" />
        <circle cx="77" cy="61" r="4" fill="var(--color-danger)" opacity="0.2" />
      </g>
    </svg>
  );
}
