export type JagoBodyAnimation =
  | "idle"
  | "wave"
  | "jump"
  | "walk"
  | "cheer"
  | "eat"
  | "trumpet"
  | "look";

/**
 * Full-body Jago for the floating companion. The original head-and-shoulders
 * illustration lives in Jago.tsx; this is deliberately a
 * separate character sheet so the sidebar can stay calm while the companion
 * gets proper body language.
 */
export function JagoFullBody({
  className = "h-20 w-auto",
  animated = false,
  animation = "idle",
  sugarcane = false,
  cosmetic = "none",
}: {
  className?: string;
  animated?: boolean;
  animation?: JagoBodyAnimation;
  sugarcane?: boolean;
  cosmetic?: string;
}) {
  return (
    <svg
      viewBox="0 0 180 220"
      className={`jago-body ${animated ? "jago-body--animated" : ""} jago-body--${animation} ${className}`}
      role="img"
      aria-label="Jago the PESU Pulse elephant"
    >
      <ellipse
        className="jago-body-shadow"
        cx="90"
        cy="207"
        rx="43"
        ry="7"
        fill="var(--color-ink)"
        opacity="0.14"
      />

      <g className="jago-body-tail">
        <path
          d="M130 145c18-4 26-17 22-30"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="151" cy="112" r="5" fill="var(--color-lime)" stroke="var(--color-ink)" strokeWidth="2.5" />
      </g>

      <g className="jago-body-legs">
        <g className="jago-body-leg jago-body-leg-left">
          <rect x="57" y="158" width="25" height="43" rx="11" fill="var(--color-lime)" stroke="var(--color-ink)" strokeWidth="3.5" />
          <ellipse cx="69" cy="196" rx="10" ry="4" fill="var(--color-elevated)" opacity="0.65" />
        </g>
        <g className="jago-body-leg jago-body-leg-right">
          <rect x="98" y="158" width="25" height="43" rx="11" fill="var(--color-lime)" stroke="var(--color-ink)" strokeWidth="3.5" />
          <ellipse cx="110" cy="196" rx="10" ry="4" fill="var(--color-elevated)" opacity="0.65" />
        </g>
      </g>

      <g className="jago-body-breathe">
        <ellipse cx="90" cy="145" rx="49" ry="49" fill="var(--color-lime)" stroke="var(--color-ink)" strokeWidth="3.5" />
        <ellipse cx="90" cy="152" rx="29" ry="30" fill="var(--color-surface)" opacity="0.2" />

        <path
          d="M60 117c17 8 43 8 60 0"
          fill="none"
          stroke="var(--color-sky)"
          strokeWidth="8"
          strokeLinecap="round"
        />

        <g className="jago-body-arm jago-body-arm-left">
          <path d="M52 126c-9 10-11 22-7 32" fill="none" stroke="var(--color-ink)" strokeWidth="17" strokeLinecap="round" />
          <path d="M52 126c-9 10-11 22-7 32" fill="none" stroke="var(--color-lime)" strokeWidth="11" strokeLinecap="round" />
        </g>
        <g className="jago-body-arm jago-body-arm-right">
          <path d="M128 126c9 10 11 22 7 32" fill="none" stroke="var(--color-ink)" strokeWidth="17" strokeLinecap="round" />
          <path d="M128 126c9 10 11 22 7 32" fill="none" stroke="var(--color-lime)" strokeWidth="11" strokeLinecap="round" />
        </g>

        <g className="jago-body-head">
          <g className="jago-body-ear jago-body-ear-left">
            <ellipse cx="46" cy="72" rx="22" ry="28" fill="var(--color-elevated)" stroke="var(--color-ink)" strokeWidth="3" />
            <ellipse cx="49" cy="73" rx="11" ry="17" fill="var(--color-surface)" opacity="0.55" />
          </g>
          <g className="jago-body-ear jago-body-ear-right">
            <ellipse cx="134" cy="72" rx="22" ry="28" fill="var(--color-elevated)" stroke="var(--color-ink)" strokeWidth="3" />
            <ellipse cx="131" cy="73" rx="11" ry="17" fill="var(--color-surface)" opacity="0.55" />
            <circle cx="147" cy="92" r="4" fill="none" stroke="#f5c451" strokeWidth="2.5" />
          </g>

          <ellipse cx="90" cy="72" rx="39" ry="39" fill="var(--color-lime)" stroke="var(--color-ink)" strokeWidth="3.5" />
          <path d="M84 34c3-7 8-9 13-4 3-6 8-6 10 1" fill="none" stroke="var(--color-ink)" strokeWidth="3" strokeLinecap="round" />

          <path d="M72 56c4-3 9-3 13-1" fill="none" stroke="var(--color-ink)" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M95 55c4-2 9-1 12 2" fill="none" stroke="var(--color-ink)" strokeWidth="2.4" strokeLinecap="round" />
          <g className="jago-body-eyes">
            <ellipse cx="78" cy="65" rx="4.5" ry="5.5" fill="var(--color-ink)" />
            <ellipse cx="102" cy="65" rx="4.5" ry="5.5" fill="var(--color-ink)" />
            <circle cx="79.5" cy="63" r="1.6" fill="var(--color-surface)" />
            <circle cx="103.5" cy="63" r="1.6" fill="var(--color-surface)" />
          </g>

          <circle cx="69" cy="79" r="5" fill="var(--color-danger)" opacity="0.18" />
          <circle cx="111" cy="79" r="5" fill="var(--color-danger)" opacity="0.18" />

