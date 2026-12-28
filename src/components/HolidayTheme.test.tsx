import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setThemeMode } from "../lib/theme";
import {
  HolidayOverlay,
  HolidaySantaHat,
  HolidayTree,
} from "./HolidayTheme";

const animate = vi.fn(() => ({ cancel: vi.fn() }));
const baseMatchMedia = window.matchMedia;
let desktopViewport = true;

beforeEach(() => {
  setThemeMode("dark");
  window.localStorage.clear();
  animate.mockClear();
  desktopViewport = true;
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes("min-width: 1024px") ? desktopViewport : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    writable: true,
    value: animate,
  });
});

afterEach(() => {
  window.matchMedia = baseMatchMedia;
  delete (Element.prototype as { animate?: unknown }).animate;
});

describe("holiday decorations", () => {
  it("renders the tree caption, snow mound and Santa hat", () => {
    render(
      <>
        <HolidayTree />
        <HolidaySantaHat />
      </>,
    );
    expect(
      screen.getByText("Happy holidays from PESU Pulse"),
    ).toBeInTheDocument();
    const images = document.querySelectorAll("img");
    expect(images.length).toBe(2);
    expect(document.querySelectorAll("[data-holiday='tree-bulb']")).toHaveLength(12);
    expect(document.querySelector("[data-holiday-tree-lights]")).not.toBeNull();
  });

  it("renders all 69 layered snow and ornament pieces", () => {
    render(<HolidayOverlay />);
    expect(document.querySelectorAll("[data-holiday='ornament']")).toHaveLength(5);
    expect(document.querySelectorAll("[data-holiday='twinkle']")).toHaveLength(3);
    expect(document.querySelectorAll("[data-holiday='crystal']")).toHaveLength(15);
    expect(document.querySelectorAll("[data-holiday='flurry']")).toHaveLength(46);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("starts one 16-second loop per animated piece and cancels on unmount", async () => {
    const cancels: ReturnType<typeof vi.fn>[] = [];
    animate.mockImplementation(() => {
      const cancel = vi.fn();
      cancels.push(cancel);
      return { cancel };
    });
    const { unmount } = render(<HolidayOverlay />);
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(69));
    expect(animate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ offset: 0, transform: expect.any(String) }),
      ]),
      expect.objectContaining({
        duration: 16000,
        iterations: Infinity,
        easing: "linear",
      }),
    );
    unmount();
    expect(cancels.every((cancel) => cancel.mock.calls.length === 1)).toBe(
      true,
    );
  });

  it("switches snow crystals, flurries and snow mound to the Figma frosted-blue light palette", () => {
    setThemeMode("light");
    render(
      <>
        <HolidayTree />
        <HolidayOverlay />
      </>,
    );
    expect(
      document
        .querySelector("[data-holiday-overlay]")
        ?.getAttribute("data-holiday-theme"),
    ).toBe("light");
    const crystals = [...document.querySelectorAll<HTMLImageElement>(
      "[data-holiday='crystal']",
    )];
    expect(crystals).toHaveLength(15);
    const firstSrc = decodeURIComponent(crystals[0].getAttribute("src") ?? "");
    expect(firstSrc).toMatch(/\/light\/|#2F7FBF/i);
    for (let index = 1; index <= 15; index += 1) {
      const name = `snow-${String(index).padStart(2, "0")}.svg`;
      const expected = index % 2 === 1 ? "#2F7FBF" : "#246FA5";
      const svg = readFileSync(
        resolve(process.cwd(), "src/assets/holiday/light", name),
        "utf8",
      );
      expect(svg).toContain(expected);
      expect(svg).not.toMatch(/white|#E8F4FF/i);
    }

    const flurryColors = new Set(
      [...document.querySelectorAll<HTMLElement>("[data-holiday='flurry']")].map(
        (node) => node.style.backgroundColor,
      ),
    );
    expect(flurryColors.has("rgb(47, 127, 191)")).toBe(true);
    expect(flurryColors.has("rgb(36, 111, 165)")).toBe(true);
    expect(flurryColors.has("rgb(92, 143, 31)")).toBe(true);

    const mound = document.querySelector<HTMLElement>(
      "[data-holiday-snow-mound]",
    );
    expect(mound?.style.backgroundColor).toBe("rgba(169, 210, 242, 0.224)");
  });

  it("renders a lighter snow subset on phone widths", async () => {
    desktopViewport = false;
    render(<HolidayOverlay />);
    expect(
      document.querySelector("[data-holiday-overlay]")?.getAttribute(
        "data-holiday-density",
      ),
    ).toBe("light");
    expect(document.querySelectorAll("[data-holiday='crystal']")).toHaveLength(8);
    expect(document.querySelectorAll("[data-holiday='flurry']")).toHaveLength(15);
    expect(document.querySelectorAll("[data-holiday='ornament']")).toHaveLength(0);
    expect(document.querySelectorAll("[data-holiday='twinkle']")).toHaveLength(0);
    const firstCrystal = document.querySelector<HTMLElement>(
      "[data-holiday='crystal']",
    );
    expect(firstCrystal?.style.opacity).toBe("0.8");
    await waitFor(() => expect(animate).toHaveBeenCalledTimes(23));
    expect(animate).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({
        duration: 16000,
        iterations: Infinity,
        easing: "linear",
      }),
    );
  });

  it("keeps the resting frame and skips animation with reduced motion", async () => {
    window.localStorage.setItem("pulse:reduce-motion", "1");
    render(<HolidayOverlay />);
    expect(animate).not.toHaveBeenCalled();
    const firstCrystal = document.querySelector<HTMLElement>(
      "[data-holiday='crystal']",
    );
    expect(firstCrystal?.style.transform).toContain("translate3d");
  });
});
