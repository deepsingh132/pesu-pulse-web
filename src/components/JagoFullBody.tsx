import type { CSSProperties } from "react";

import { JAGO_ASSETS } from "./jagoAssets";
import { cx } from "./ui";

export type JagoBodyAnimation =
  | "idle"
  | "wave"
  | "jump"
  | "walk"
  | "cheer"
  | "eat"
  | "trumpet"
  | "look"
  | "thinking";

type JagoPose = "idle" | "greeting" | "thinking" | "cheer";

interface PartSpec {
  src: string;
  outer: string;
  inner?: string;
}

const BASE_SPECS = {
  shadow: { src: JAGO_ASSETS.shadow, outer: "91.67% 25.38% 2.33% 25.38%" },
  tail: {
    src: JAGO_ASSETS.tail,
    outer: "55.83% 8.27% 28% 73.08%",
    inner: "-18.8% -32.85% -44.56% -44.67%",
  },
  feet: {
    src: JAGO_ASSETS.feet,
    outer: "78.67% 28.23% 8.9% 28.23%",
    inner: "-17.04% -5.63% -17.03% -5.63%",
  },
  body: {
    src: JAGO_ASSETS.body,
    outer: "35.33% 23.04% 16% 23.04%",
    inner: "-4.79% -5%",
  },
  earLeft: {
    src: JAGO_ASSETS.earLeft,
    outer: "12.33% 58.46% 55% 8.46%",
    inner: "-7.13% -8.15%",
  },
  earRight: {
    src: JAGO_ASSETS.earRight,
    outer: "12.33% 8.46% 55% 58.46%",
    inner: "-7.13% -8.15%",
  },
  tuft: {
    src: JAGO_ASSETS.tuft,
    outer: "1.63% 39.62% 90.67% 40.38%",
    inner: "-22% -9.8% -24.76% -9.8%",
  },
  headShape: {
    src: JAGO_ASSETS.headShape,
    outer: "8.33% 19.62% 45.67% 19.62%",
    inner: "-5.07% -4.44%",
  },
  cheeks: {
    src: JAGO_ASSETS.cheeksIdle,
    outer: "38.67% 28.08% 56% 28.08%",
  },
  brows: {
    src: JAGO_ASSETS.browsIdle,
    outer: "22.6% 33.08% 75.67% 33.08%",
    inner: "-110.03% -6.52% -109.98% -6.52%",
  },
  eyeLeft: {
    src: JAGO_ASSETS.eyeLeftOpen,
    outer: "27.67% 56.92% 63% 34.62%",
  },
  eyeRight: {
    src: JAGO_ASSETS.eyeRightOpen,
    outer: "27.67% 34.62% 63% 56.92%",
  },
  mouth: {
    src: JAGO_ASSETS.mouthIdle,
    outer: "43% 57.69% 55.07% 34.62%",
    inner: "-99.03% -28.68%",
  },
  trunk: {
    src: JAGO_ASSETS.trunk,
    outer: "37.33% 32.62% 23.63% 42.12%",
    inner: "0 -11.64% -6.51% -11.03%",
  },
  armLeft: {
    src: JAGO_ASSETS.armLeftIdle,
    outer: "59.33% 73.46% 23% 20.06%",
    inner: "-43.18% -136.25% -43.17% -136.22%",
  },
  armRight: {
    src: JAGO_ASSETS.armRightIdle,
    outer: "59.33% 20.06% 23% 73.46%",
    inner: "-43.18% -136.22% -43.17% -136.25%",
  },
} satisfies Record<string, PartSpec>;

type BasePartKey = keyof typeof BASE_SPECS;

const POSE_OVERRIDES: Record<
  JagoPose,
  Partial<Record<BasePartKey, PartSpec>>
> = {
  idle: {},
  greeting: {
    brows: {
      src: JAGO_ASSETS.browsGreeting,
      outer: "20.62% 33.08% 77.33% 33.08%",
      inner: "-93.44% -6.52% -93.39% -6.52%",
    },
    mouth: {
      src: JAGO_ASSETS.mouthGreeting,
      outer: "42% 56.92% 53.15% 32.69%",
    },
    armRight: {
      src: JAGO_ASSETS.armRightWave,
      outer: "47.33% 5.38% 40.67% 74.23%",
      inner: "-63.58% -43.3% -63.57% -43.29%",
    },
  },
  thinking: {
    cheeks: {
      src: JAGO_ASSETS.cheeksThinking,
      outer: "38.67% 28.08% 56% 28.08%",
    },
    brows: {
      src: JAGO_ASSETS.browsThinking,
      outer: "19.71% 31.92% 75.67% 33.08%",
      inner: "-41.3% -6.3% -41.28% -6.3%",
    },
    eyeLeft: {
      src: JAGO_ASSETS.eyeLeftThinking,
      outer: "26.67% 55.58% 64.67% 36.35%",
    },
    eyeRight: {
      src: JAGO_ASSETS.eyeRightThinking,
      outer: "26.67% 33.27% 64.67% 58.65%",
    },
    mouth: {
      src: JAGO_ASSETS.mouthThinking,
      outer: "42.8% 60.54% 54.13% 36.69%",
    },
    armRight: {
      src: JAGO_ASSETS.armRightThinking,
      outer: "45.33% 17.58% 40.67% 73.85%",
      inner: "-54.48% -96.8% -54.49% -102.96%",
    },
  },
  cheer: {
    cheeks: {
      src: JAGO_ASSETS.cheeksCheer,
      outer: "38.67% 28.08% 56% 28.08%",
    },
    brows: {
      src: JAGO_ASSETS.browsGreeting,
      outer: "20.62% 33.08% 77.33% 33.08%",
      inner: "-93.44% -6.52% -93.39% -6.52%",
    },
    eyeLeft: {
      src: JAGO_ASSETS.eyeLeftCheer,
      outer: "30.42% 56.15% 66.33% 34.23%",
      inner: "-71.71% -28.05% -71.73% -28.05%",
    },
    eyeRight: {
      src: JAGO_ASSETS.eyeLeftCheer,
      outer: "30.42% 34.23% 66.33% 56.15%",
      inner: "-71.71% -28.05% -71.73% -28.05%",
    },
    mouth: {
      src: JAGO_ASSETS.mouthCheer,
      outer: "42% 55.77% 51.93% 30%",
    },
    armLeft: {
      src: JAGO_ASSETS.armLeftCheer,
      outer: "41.33% 73.85% 40.67% 8.46%",
      inner: "-42.38% -49.89% -42.38% -49.88%",
    },
    armRight: {
      src: JAGO_ASSETS.armRightCheer,
      outer: "41.33% 8.46% 40.67% 73.85%",
      inner: "-42.38% -49.88% -42.38% -49.89%",
    },
  },
};

const SCARF_SPEC: PartSpec = {
  src: JAGO_ASSETS.cosmeticScarf,
  outer: "53.33% 26.15% 20.67% 26.15%",
  inner: "-10.12% -6.39%",
};

const SCHOLAR_SPEC: PartSpec = {
  src: JAGO_ASSETS.cosmeticScholar,
  outer: "2.67% 22.31% 74.67% 26.92%",
  inner: "-10.45% -3% -5.8% -5.4%",
};

const SHADES_SPEC: PartSpec = {
  src: JAGO_ASSETS.cosmeticShades,
  outer: "28% 25.38% 62% 25.38%",
  inner: "-23.68% -5.58%",
};

const CHEER_SPARKLES = [
  { src: JAGO_ASSETS.sparkle1, left: "14%", top: "7%", size: "10%", className: "jago2-sparkle-1" },
  { src: JAGO_ASSETS.sparkle2, left: "80%", top: "4%", size: "12%", className: "jago2-sparkle-2" },
  { src: JAGO_ASSETS.sparkle3, left: "7%", top: "36%", size: "8%", className: "jago2-sparkle-3" },
  { src: JAGO_ASSETS.sparkle4, left: "72%", top: "34%", size: "9%", className: "jago2-sparkle-4" },
  { src: JAGO_ASSETS.sparkle5, left: "46%", top: "-4%", size: "7%", className: "jago2-sparkle-5" },
  { src: JAGO_ASSETS.sparkle6, left: "78%", top: "-6%", size: "6%", className: "jago2-sparkle-6" },
];

const CHEER_CONFETTI = [
  { color: "#ff7d72", width: "4%", height: "5%", tx: "520%", ty: "-90%", rot: "-135deg", delay: "0.31s" },
  { color: "#7cc7ff", width: "4.5%", height: "4.5%", tx: "-540%", ty: "-40%", rot: "-155deg", delay: "0.32s" },
  { color: "#f5c451", width: "4%", height: "5.5%", tx: "-470%", ty: "-420%", rot: "130deg", delay: "0.33s" },
  { color: "#c9f56d", width: "3.5%", height: "4.5%", tx: "490%", ty: "-400%", rot: "-130deg", delay: "0.34s" },
  { color: "#e3ff9d", width: "4%", height: "4.5%", tx: "280%", ty: "310%", rot: "155deg", delay: "0.35s" },
  { color: "#ff7d72", width: "4%", height: "4%", tx: "-180%", ty: "300%", rot: "-190deg", delay: "0.37s" },
  { color: "#7cc7ff", width: "4%", height: "5%", tx: "-570%", ty: "50%", rot: "-185deg", delay: "0.38s" },
  { color: "#f5cf9f", width: "4%", height: "4%", tx: "560%", ty: "70%", rot: "200deg", delay: "0.39s" },
  { color: "#f5c451", width: "4%", height: "4.5%", tx: "190%", ty: "300%", rot: "-100deg", delay: "0.40s" },
  { color: "#ff7d72", width: "3.5%", height: "4%", tx: "-250%", ty: "-380%", rot: "205deg", delay: "0.41s" },
];

function partSpecFor(pose: JagoPose, key: BasePartKey): PartSpec {
  return POSE_OVERRIDES[pose][key] ?? BASE_SPECS[key];
}

function Part({
  spec,
  className,
}: {
  spec: PartSpec;
  className?: string;
}) {
  return (
    <span className={cx("absolute block", className)} style={{ inset: spec.outer }}>
      <span
        className="absolute block"
        style={{ inset: spec.inner ?? "0" }}
      >
        <img
          src={spec.src}
          alt=""
          draggable={false}
          className="absolute block size-full max-w-none select-none"
        />
      </span>
    </span>
  );
}

function Sugarcane() {
  return (
    <svg
      viewBox="0 0 180 220"
      preserveAspectRatio="none"
      className="jago2-cane pointer-events-none absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      <path d="M108 116 146 91" fill="none" stroke="#477d2f" strokeWidth="8" strokeLinecap="round" />
      <path d="M110 113 146 91" fill="none" stroke="#8fc85c" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M124 106 120 98 M134 99 130 91 M142 94 139 86"
        fill="none"
        stroke="#477d2f"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M142 91c8-9 13-10 16-7-4 1-6 6-9 9"
        fill="#8fc85c"
        stroke="#477d2f"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function TrumpetSound() {
  return (
    <svg
      viewBox="0 0 180 220"
      preserveAspectRatio="none"
      className="jago2-sound pointer-events-none absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      <g fill="none" stroke="var(--color-sky)" strokeWidth="2.5" strokeLinecap="round">
        <path d="M118 78c8-4 13-9 15-16" />
        <path d="M124 86c10-3 17-9 20-18" />
      </g>
    </svg>
  );
}

export function JagoFullBody({
  className = "h-[80px] w-auto",
  animated = false,
  animation = "idle",
  sugarcane = false,
  cosmetic = "none",
  holiday = false,
}: {
  className?: string;
  animated?: boolean;
  animation?: JagoBodyAnimation;
  sugarcane?: boolean;
  cosmetic?: string;
  holiday?: boolean;
}) {
  const pose: JagoPose =
    animation === "wave"
      ? "greeting"
      : animation === "thinking"
        ? "thinking"
        : animation === "cheer"
          ? "cheer"
          : "idle";
  const specs = {
    shadow: BASE_SPECS.shadow,
    tail: partSpecFor(pose, "tail"),
    feet: partSpecFor(pose, "feet"),
    body: partSpecFor(pose, "body"),
    earLeft: partSpecFor(pose, "earLeft"),
    earRight: partSpecFor(pose, "earRight"),
    tuft: partSpecFor(pose, "tuft"),
    headShape: partSpecFor(pose, "headShape"),
    cheeks: partSpecFor(pose, "cheeks"),
    brows: partSpecFor(pose, "brows"),
    eyeLeft: partSpecFor(pose, "eyeLeft"),
    eyeRight: partSpecFor(pose, "eyeRight"),
    mouth: partSpecFor(pose, "mouth"),
    trunk: partSpecFor(pose, "trunk"),
    armLeft: partSpecFor(pose, "armLeft"),
    armRight: partSpecFor(pose, "armRight"),
  };
  const scholar = cosmetic === "scholar" && !holiday;
  const shades = cosmetic === "shades";
  const scarf = cosmetic === "scarf";
  const showCane = sugarcane || animation === "eat";

  return (
    <span
      data-jago-v2=""
      data-jago-animation={animation}
      data-jago-pose={pose}
      data-jago-cosmetic={cosmetic}
      data-jago-holiday={holiday ? "true" : "false"}
      role="img"
      aria-label="Jago the PESU Pulse elephant"
      className={cx(
        "jago2 relative inline-block select-none align-middle",
        animated && "jago2--animated",
        `jago2--${animation}`,
        scholar && "jago2--cosmetic-scholar",
        shades && "jago2--cosmetic-shades",
        scarf && "jago2--cosmetic-scarf",
        className,
      )}
      style={{ aspectRatio: "102 / 118" }}
    >
      <Part spec={specs.shadow} className="jago2-shadow" />
      {animation === "wave" ? (
        <img
          src={JAGO_ASSETS.waveLines}
          alt=""
          draggable={false}
          aria-hidden="true"
          className="jago2-wave-lines pointer-events-none absolute max-w-none select-none"
          style={{ left: "78%", top: "29%", width: "18%", height: "17%" }}
        />
      ) : null}
      <span className="jago2-bob absolute inset-0 block">
        <Part spec={specs.tail} className="jago2-tail" />
        <Part spec={specs.feet} className="jago2-feet" />
        <Part spec={specs.body} className="jago2-body" />
        {scarf ? <Part spec={SCARF_SPEC} className="jago2-cosmetic" /> : null}
        <span className="jago2-head absolute inset-0 block">
          <Part spec={specs.earLeft} className="jago2-ear-left" />
          <Part spec={specs.earRight} className="jago2-ear-right" />
          {!scholar ? <Part spec={specs.tuft} className="jago2-tuft" /> : null}
          <Part spec={specs.headShape} className="jago2-head-shape" />
          <Part spec={specs.cheeks} className="jago2-cheeks" />
          <Part spec={specs.brows} className="jago2-brows" />
          <Part spec={specs.eyeLeft} className="jago2-eye jago2-eye-left" />
          <Part spec={specs.eyeRight} className="jago2-eye jago2-eye-right" />
          <Part spec={specs.mouth} className="jago2-mouth" />
          <Part spec={specs.trunk} className="jago2-trunk" />
          {scholar ? <Part spec={SCHOLAR_SPEC} className="jago2-cosmetic" /> : null}
          {shades ? <Part spec={SHADES_SPEC} className="jago2-cosmetic" /> : null}
          {holiday ? (
            <img
              src={JAGO_ASSETS.holidayHat}
              alt=""
              draggable={false}
              aria-hidden="true"
              className="jago2-holiday-hat pointer-events-none absolute max-w-none select-none"
              style={{
                left: "1.296%",
                top: "0.48%",
                width: "100%",
                height: "100%",
              }}
            />
          ) : null}
        </span>
        {showCane ? <Sugarcane /> : null}
        {animation === "trumpet" ? <TrumpetSound /> : null}
        <Part spec={specs.armLeft} className="jago2-arm-left" />
        <Part spec={specs.armRight} className="jago2-arm-right" />
      </span>
      {animated && animation === "cheer" ? (
        <span
          aria-hidden="true"
          className="jago2-cheer-effects pointer-events-none absolute inset-0 block"
        >
          {CHEER_SPARKLES.map((item) => (
            <img
              key={item.className}
              src={item.src}
              alt=""
              draggable={false}
              className={cx(
                "jago2-sparkle pointer-events-none absolute max-w-none select-none",
                item.className,
              )}
              style={{
                left: item.left,
                top: item.top,
                width: item.size,
                height: "auto",
              }}
            />
          ))}
          {CHEER_CONFETTI.map((item, index) => (
            <span
              key={index}
              className="jago2-confetti pointer-events-none absolute rounded-[1px]"
              style={
                {
                  left: "48%",
                  top: "48%",
                  width: item.width,
                  height: item.height,
                  backgroundColor: item.color,
                  animationDelay: item.delay,
                  "--jago-tx": item.tx,
                  "--jago-ty": item.ty,
                  "--jago-rot": item.rot,
                } as CSSProperties
              }
            />
          ))}
        </span>
      ) : null}
    </span>
  );
}
