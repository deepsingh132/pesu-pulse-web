import { useEffect, useRef, useState, type CSSProperties } from "react";

import santaHat from "../assets/holiday/santa-hat.svg";
import snow01 from "../assets/holiday/snow-01.svg";
import snow02 from "../assets/holiday/snow-02.svg";
import snow03 from "../assets/holiday/snow-03.svg";
import snow04 from "../assets/holiday/snow-04.svg";
import snow05 from "../assets/holiday/snow-05.svg";
import snow06 from "../assets/holiday/snow-06.svg";
import snow07 from "../assets/holiday/snow-07.svg";
import snow08 from "../assets/holiday/snow-08.svg";
import snow09 from "../assets/holiday/snow-09.svg";
import snow10 from "../assets/holiday/snow-10.svg";
import snow11 from "../assets/holiday/snow-11.svg";
import snow12 from "../assets/holiday/snow-12.svg";
import snow13 from "../assets/holiday/snow-13.svg";
import snow14 from "../assets/holiday/snow-14.svg";
import snow15 from "../assets/holiday/snow-15.svg";
import snowLight01 from "../assets/holiday/light/snow-01.svg";
import snowLight02 from "../assets/holiday/light/snow-02.svg";
import snowLight03 from "../assets/holiday/light/snow-03.svg";
import snowLight04 from "../assets/holiday/light/snow-04.svg";
import snowLight05 from "../assets/holiday/light/snow-05.svg";
import snowLight06 from "../assets/holiday/light/snow-06.svg";
import snowLight07 from "../assets/holiday/light/snow-07.svg";
import snowLight08 from "../assets/holiday/light/snow-08.svg";
import snowLight09 from "../assets/holiday/light/snow-09.svg";
import snowLight10 from "../assets/holiday/light/snow-10.svg";
import snowLight11 from "../assets/holiday/light/snow-11.svg";
import snowLight12 from "../assets/holiday/light/snow-12.svg";
import snowLight13 from "../assets/holiday/light/snow-13.svg";
import snowLight14 from "../assets/holiday/light/snow-14.svg";
import snowLight15 from "../assets/holiday/light/snow-15.svg";
import tree from "../assets/holiday/tree.svg";
import twinkle1 from "../assets/holiday/twinkle-1.svg";
import twinkle2 from "../assets/holiday/twinkle-2.svg";
import twinkle3 from "../assets/holiday/twinkle-3.svg";
import ornament1 from "../assets/holiday/ornament-1.svg";
import ornament2 from "../assets/holiday/ornament-2.svg";
import ornament3 from "../assets/holiday/ornament-3.svg";
import ornament4 from "../assets/holiday/ornament-4.svg";
import ornament5 from "../assets/holiday/ornament-5.svg";
import { getReduceMotion } from "../lib/a11y";
import { useTheme } from "../lib/theme";
import {
  HOLIDAY_CRYSTALS,
  HOLIDAY_DURATION_MS,
  HOLIDAY_FLURRIES,
  HOLIDAY_FRAME_HEIGHT,
  HOLIDAY_FRAME_WIDTH,
  HOLIDAY_ORNAMENTS,
  HOLIDAY_TWINKLES,
} from "./holidayMotion";

const ORNAMENT_ASSETS: Record<string, string> = {
  "ornament-1": ornament1,
  "ornament-2": ornament2,
  "ornament-3": ornament3,
  "ornament-4": ornament4,
  "ornament-5": ornament5,
};

const TWINKLE_ASSETS: Record<string, string> = {
  "twinkle-1": twinkle1,
  "twinkle-2": twinkle2,
  "twinkle-3": twinkle3,
};

const CRYSTAL_ASSETS: Record<string, string> = {
  "snow-01": snow01,
  "snow-02": snow02,
  "snow-03": snow03,
  "snow-04": snow04,
  "snow-05": snow05,
  "snow-06": snow06,
  "snow-07": snow07,
  "snow-08": snow08,
  "snow-09": snow09,
  "snow-10": snow10,
  "snow-11": snow11,
  "snow-12": snow12,
  "snow-13": snow13,
  "snow-14": snow14,
  "snow-15": snow15,
};

/** Frosted-blue Figma light-mode snow palette (node 2263:3943). */
const LIGHT_CRYSTAL_ASSETS: Record<string, string> = {
  "snow-01": snowLight01,
  "snow-02": snowLight02,
  "snow-03": snowLight03,
  "snow-04": snowLight04,
  "snow-05": snowLight05,
  "snow-06": snowLight06,
  "snow-07": snowLight07,
  "snow-08": snowLight08,
  "snow-09": snowLight09,
  "snow-10": snowLight10,
  "snow-11": snowLight11,
  "snow-12": snowLight12,
  "snow-13": snowLight13,
  "snow-14": snowLight14,
  "snow-15": snowLight15,
};

const LIGHT_FLURRY_COLORS: Record<string, [number, number, number]> = {
  "255,255,255": [47, 127, 191],
  "232,244,255": [36, 111, 165],
  "227,255,157": [92, 143, 31],
};

function flurryColor(
  color: [number, number, number],
  light: boolean,
): [number, number, number] {
  if (!light) return color;
  return LIGHT_FLURRY_COLORS[color.join(",")] ?? color;
}

/** 963px Figma frame height converted to viewport-height units. */
function yVh(px: number): number {
  return (px / HOLIDAY_FRAME_HEIGHT) * 100;
}

function crystalTransform(
  tx: number,
  ty: number,
  rotate: number,
  vh = false,
): string {
  return `translate3d(${tx}px, ${vh ? `${yVh(ty)}vh` : `${ty}px`}, 0) rotate(${rotate}deg)`;
}

function flurryTransform(tx: number, ty: number, vh = false): string {
  return `translate3d(${tx}px, ${vh ? `${yVh(ty)}vh` : `${ty}px`}, 0)`;
}

function reducedMotionNow(): boolean {
  if (typeof window === "undefined") return false;
  if (getReduceMotion()) return true;
  if (document.documentElement.dataset.reduceMotion === "true") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function useHolidayReducedMotion(): boolean {
  const [reduced, setReduced] = useState(reducedMotionNow);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!media) return;
    const update = () => setReduced(reducedMotionNow());
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  return reduced;
}

function desktopHolidayNow(): boolean {
  if (typeof window === "undefined") return true;
  if (typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(min-width: 1024px)").matches;
}

/** Responsive density: phones get a lighter snow subset, desktop gets the full layer. */
function useDesktopHoliday(): boolean {
  const [desktop, setDesktop] = useState(desktopHolidayNow);
  useEffect(() => {
    const media = window.matchMedia?.("(min-width: 1024px)");
    if (!media) return;
    const update = () => setDesktop(desktopHolidayNow());
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  return desktop;
}

const ALL_CRYSTALS = HOLIDAY_CRYSTALS.map((item, index) => ({ item, index }));
/** 8 of the 15 crystals, keeping the Figma positions. */
const MOBILE_CRYSTALS = ALL_CRYSTALS.filter(({ index }) => index % 2 === 0);
/** 15 of the 46 flurry dots (every third id), keeping the Figma positions. */
const MOBILE_FLURRIES = HOLIDAY_FLURRIES.filter((item) => item.id % 3 === 0);
const MOBILE_SNOW_OPACITY = 0.8;

/** Santa hat perched on the brand mark in the desktop sidebar. */
export function HolidaySantaHat() {
  return (
    <img
      src={santaHat}
      alt=""
      aria-hidden="true"
      draggable={false}
      className="pointer-events-none absolute left-[7px] top-[-21.8px] z-10 h-[41px] w-[50px] max-w-none select-none"
    />
  );
}

// The 12 fairy-light centres from tree.svg (125 × 150 viewBox). The bulbs are
// re-rendered as live glowing elements so each can warm up and fade on its own
// out-of-phase cycle instead of staying flat vector dots.
const TREE_BULBS = [
  { x: 53.75, y: 43.125, duration: 4.6, delay: -0.4 },
  { x: 63.75, y: 47.5, duration: 5.4, delay: -2.1 },
  { x: 74.375, y: 49.375, duration: 4.1, delay: -3.2 },
  { x: 41.25, y: 73.75, duration: 5.8, delay: -1.0 },
  { x: 55, y: 78.75, duration: 4.8, delay: -2.8 },
  { x: 70, y: 80, duration: 6.1, delay: -4.2 },
  { x: 84.375, y: 77.5, duration: 4.3, delay: -1.5 },
  { x: 28.125, y: 103.75, duration: 5.2, delay: -3.5 },
  { x: 44.375, y: 109.375, duration: 3.9, delay: -0.7 },
  { x: 61.875, y: 111.875, duration: 5.6, delay: -2.4 },
  { x: 79.375, y: 109.375, duration: 4.4, delay: -4.6 },
  { x: 95.625, y: 103.75, duration: 6.0, delay: -1.9 },
] as const;

/** Sidebar Christmas tree, snow mound, glow and caption. */
export function HolidayTree() {
  const { resolved: resolvedTheme } = useTheme();
  const light = resolvedTheme === "light";
  return (
    <div
      data-holiday-tree=""
      aria-hidden="true"
      className="relative mx-auto -mb-[13px] h-[167px] w-full max-w-[216px] shrink-0 select-none"
    >
      <span className="holiday-tree-ambient pointer-events-none absolute left-[28px] top-[2px] size-40 rounded-full bg-amber/10 blur-[48px]" />
      <span
        data-holiday-snow-mound=""
        className="pointer-events-none absolute left-[54px] top-[136px] h-4 w-[108px] rounded-full bg-sky/25 blur-[3px]"
        style={
          light
            ? { backgroundColor: "rgba(169, 210, 242, 0.224)" }
            : undefined
        }
      />
      <span className="holiday-tree-star-glow pointer-events-none absolute" />
      <img
        src={tree}
        alt=""
        draggable={false}
        className="absolute left-[45.5px] top-0 h-[150px] w-[125px] max-w-none select-none"
      />
      <span
        data-holiday-tree-lights=""
        className="pointer-events-none absolute left-[45.5px] top-0 h-[150px] w-[125px]"
      >
        {TREE_BULBS.map(({ x, y, duration, delay }, index) => (
          <span
            key={index}
            data-holiday="tree-bulb"
            className="holiday-tree-bulb"
            style={
              {
                left: `${x}px`,
                top: `${y}px`,
                "--bulb-duration": `${duration}s`,
                "--bulb-delay": `${delay}s`,
              } as CSSProperties
            }
          />
        ))}
      </span>
      <p className="absolute inset-x-0 top-[153px] text-center text-[10px] font-normal leading-[14px] text-dim">
        Happy holidays from PESU Pulse
      </p>
    </div>
  );
}

/**
 * Full-viewport festive layer for the Today/Home screen: hanging baubles,
 * twinkling stars, crystal snowflakes and flurry dots, driven by the
 * 16-second timeline exported from Figma. Desktop gets all 69 pieces; phones
 * get a lighter subset (8 crystals + 15 flurry dots at lower opacity). Pointer
 * events stay off; reduced motion renders the resting frame without starting
 * the loop.
 */
export function HolidayOverlay() {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useHolidayReducedMotion();
  const desktop = useDesktopHoliday();
  const { resolved: resolvedTheme } = useTheme();
  const light = resolvedTheme === "light";

  useEffect(() => {
    const root = rootRef.current;
    if (!root || reduced) return;
    if (typeof Element === "undefined" || typeof Element.prototype.animate !== "function") {
      return;
    }
    const animations: Animation[] = [];
    const timing: KeyframeAnimationOptions = {
      duration: HOLIDAY_DURATION_MS,
      iterations: Infinity,
      easing: "linear",
    };

    root.querySelectorAll<HTMLElement>("[data-holiday='ornament']").forEach((el) => {
      const item = HOLIDAY_ORNAMENTS[Number(el.dataset.index)];
      if (!item) return;
      animations.push(
        el.animate(
          item.times.map((time, index) => ({
            offset: time,
            transform: `rotate(${item.rotate[index]}deg)`,
          })),
          timing,
        ),
      );
    });

    root.querySelectorAll<HTMLElement>("[data-holiday='twinkle']").forEach((el) => {
      const item = HOLIDAY_TWINKLES[Number(el.dataset.index)];
      if (!item) return;
      animations.push(
        el.animate(
          item.times.map((time, index) => ({
            offset: time,
            opacity: item.opacity[index],
            transform: `scale(${item.scale[index]})`,
          })),
          timing,
        ),
      );
    });

    root.querySelectorAll<HTMLElement>("[data-holiday='crystal']").forEach((el) => {
      const item = HOLIDAY_CRYSTALS[Number(el.dataset.index)];
      if (!item) return;
      animations.push(
        el.animate(
          item.k.map(([time, tx, ty, rotate]) => ({
            offset: time,
            transform: crystalTransform(tx, ty, rotate, true),
          })),
          timing,
        ),
      );
    });

    root.querySelectorAll<HTMLElement>("[data-holiday='flurry']").forEach((el) => {
      const item = HOLIDAY_FLURRIES.find(
        (entry) => entry.id === Number(el.dataset.id),
      );
      if (!item) return;
      animations.push(
        el.animate(
          item.k.map(([time, tx, ty]) => ({
            offset: time,
            transform: flurryTransform(tx, ty, true),
          })),
          timing,
        ),
      );
    });

    return () => {
      for (const animation of animations) animation.cancel();
    };
  }, [reduced, desktop]);

  const crystals = desktop ? ALL_CRYSTALS : MOBILE_CRYSTALS;
  const flurries = desktop ? HOLIDAY_FLURRIES : MOBILE_FLURRIES;
  const crystalAssets = light ? LIGHT_CRYSTAL_ASSETS : CRYSTAL_ASSETS;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-holiday-overlay=""
      data-holiday-density={desktop ? "full" : "light"}
      data-holiday-theme={light ? "light" : "dark"}
      className="pointer-events-none fixed inset-0 z-[45] overflow-hidden select-none"
    >
      {/* Snow overlay */}
      {crystals.map(({ item, index }) => {
        const [firstTime, tx, ty, rotate] = item.k[0] ?? [0, 0, 0, 0];
        return (
          <img
            key={item.asset}
            src={crystalAssets[item.asset]}
            alt=""
            draggable={false}
            data-holiday="crystal"
            data-index={index}
            className="absolute max-w-none select-none"
            style={{
              left: `${(item.left / HOLIDAY_FRAME_WIDTH) * 100}%`,
              top: `${(item.top / HOLIDAY_FRAME_HEIGHT) * 100}%`,
              width: item.width,
              height: item.height,
              opacity: desktop ? 1 : MOBILE_SNOW_OPACITY,
              transform: crystalTransform(tx, ty, rotate, true),
            }}
            data-first-offset={firstTime}
          />
        );
      })}
      {flurries.map((item) => {
        const [firstTime, tx, ty] = item.k[0] ?? [0, 0, 0];
        const [red, green, blue] = flurryColor(item.color, light);
        return (
          <span
            key={item.id}
            data-holiday="flurry"
            data-id={item.id}
            className="absolute rounded-full"
            style={{
              left: `${(item.x / HOLIDAY_FRAME_WIDTH) * 100}%`,
              top: `${(item.y / HOLIDAY_FRAME_HEIGHT) * 100}%`,
              width: item.w,
              height: item.h,
              backgroundColor: `rgb(${red}, ${green}, ${blue})`,
              opacity: desktop ? item.opacity : item.opacity * MOBILE_SNOW_OPACITY,
              transform: flurryTransform(tx, ty, true),
            }}
            data-first-offset={firstTime}
          />
        );
      })}

      {/* Hanging ornaments + twinkling sparkles sit along the desktop top edge. */}
      {desktop ? (
        <div>
          {HOLIDAY_ORNAMENTS.map((item, index) => (
            <img
              key={item.asset}
              src={ORNAMENT_ASSETS[item.asset]}
              alt=""
              draggable={false}
              data-holiday="ornament"
              data-index={index}
              className="absolute max-w-none select-none"
              style={
                {
                  left: `${(item.x / HOLIDAY_FRAME_WIDTH) * 100}%`,
                  top: item.y,
                  width: item.w,
                  height: item.h,
                  transform: `rotate(${item.rotate[0]}deg)`,
                } satisfies CSSProperties
              }
            />
          ))}
          {HOLIDAY_TWINKLES.map((item, index) => (
            <img
              key={item.asset}
              src={TWINKLE_ASSETS[item.asset]}
              alt=""
              draggable={false}
              data-holiday="twinkle"
              data-index={index}
              className="absolute max-w-none select-none"
              style={{
                left: `${(item.x / HOLIDAY_FRAME_WIDTH) * 100}%`,
                top: `${(item.y / HOLIDAY_FRAME_HEIGHT) * 100}%`,
                width: item.w,
                height: item.h,
                opacity: item.opacity[0],
                transform: `scale(${item.scale[0]})`,
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
