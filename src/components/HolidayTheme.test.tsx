import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  HolidayOverlay,
  HolidaySantaHat,
  HolidayTree,
} from "./HolidayTheme";

const animate = vi.fn(() => ({ cancel: vi.fn() }));
const baseMatchMedia = window.matchMedia;
let desktopViewport = true;

beforeEach(() => {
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
