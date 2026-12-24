import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  HolidayOverlay,
  HolidaySantaHat,
  HolidayTree,
} from "./HolidayTheme";

const animate = vi.fn(() => ({ cancel: vi.fn() }));

beforeEach(() => {
  window.localStorage.clear();
  animate.mockClear();
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    writable: true,
    value: animate,
  });
});

afterEach(() => {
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
