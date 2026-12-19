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
 * illustration lives in Jago.tsx and JagoClassic.tsx; this is deliberately a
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

          <g className="jago-body-trunk">
            <path
              d="M90 84c-2 18-1 35 4 46 4 9 15 9 18 1 2-6-2-10-7-8-3 1-4 4-2 6"
              fill="none"
              stroke="var(--color-ink)"
              strokeWidth="18"
              strokeLinecap="round"
            />
            <path
              d="M90 84c-2 18-1 35 4 46 4 9 15 9 18 1 2-6-2-10-7-8-3 1-4 4-2 6"
              fill="none"
              stroke="var(--color-lime)"
              strokeWidth="12"
              strokeLinecap="round"
            />
          </g>

          <path d="M74 101c-2 7-1 12 3 15" fill="none" stroke="#fff4d0" strokeWidth="4" strokeLinecap="round" />
          <path d="M106 101c2 7 1 12-3 15" fill="none" stroke="#fff4d0" strokeWidth="4" strokeLinecap="round" />

          {sugarcane ? (
            <g className="jago-body-cane">
              <path d="M108 116 146 91" fill="none" stroke="#477d2f" strokeWidth="8" strokeLinecap="round" />
              <path d="M110 113 146 91" fill="none" stroke="#8fc85c" strokeWidth="4" strokeLinecap="round" />
              <path d="M124 106 120 98 M134 99 130 91 M142 94 139 86" fill="none" stroke="#477d2f" strokeWidth="2" strokeLinecap="round" />
              <path d="M142 91c8-9 13-10 16-7-5 1-7 6-10 9" fill="#8fc85c" stroke="#477d2f" strokeWidth="1.5" />
            </g>
          ) : null}
          {animation === "trumpet" ? (
            <g className="jago-body-sound" fill="none" stroke="var(--color-sky)" strokeWidth="2.5" strokeLinecap="round">
              <path d="M115 76c8-4 13-9 15-16" />
              <path d="M120 84c10-3 17-9 20-18" />
            </g>
          ) : null}
        </g>

        {cosmetic === "scholar" ? (
          <g className="jago-body-cosmetic jago-body-cap">
            <path
              d="M57 37 90 17 123 37 90 51Z"
              fill="#1f2937"
              stroke="#f5c451"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M67 42 90 29 113 42" fill="none" stroke="#f5c451" strokeWidth="2" />
            <path d="M118 38 128 49 126 62" fill="none" stroke="#f5c451" strokeWidth="3" strokeLinecap="round" />
            <circle cx="126" cy="64" r="3.5" fill="#f5c451" />
          </g>
        ) : null}

        {cosmetic === "shades" ? (
          <g className="jago-body-cosmetic jago-body-shades">
            <rect x="67" y="57" width="22" height="15" rx="7" fill="#0b1106" stroke="#f5c451" strokeWidth="1.5" />
            <rect x="91" y="57" width="22" height="15" rx="7" fill="#0b1106" stroke="#f5c451" strokeWidth="1.5" />
            <path d="M89 63 91 63" stroke="#f5c451" strokeWidth="2" />
            <path d="M67 62 58 59 M113 62 122 59" stroke="#f5c451" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        ) : null}

        {cosmetic === "scarf" ? (
          <g className="jago-body-cosmetic jago-body-scarf">
            <path d="M50 107C67 122 113 122 130 107" fill="none" stroke="#d94b38" strokeWidth="13" strokeLinecap="round" />
            <path d="M55 111C70 120 110 120 125 111" fill="none" stroke="#f5c451" strokeWidth="3" strokeLinecap="round" />
            <path d="M113 116 130 151 118 155 103 121Z" fill="#d94b38" stroke="#8f2f23" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M118 126 112 129 M122 136 116 139 M126 146 120 149" stroke="#f5c451" strokeWidth="2" strokeLinecap="round" />
          </g>
        ) : null}
      </g>
    </svg>
  );
}
