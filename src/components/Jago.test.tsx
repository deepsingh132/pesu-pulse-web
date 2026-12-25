import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Jago } from "./Jago";
import { JagoHolidayHalo } from "./JagoCompanion";
import { JagoFullBody } from "./JagoFullBody";

describe("Jago companion v2", () => {
  it("renders the full-body illustration with the requested expression and cosmetic", () => {
    const { container } = render(
      <JagoFullBody
        className="h-28 w-auto"
        animated
        animation="thinking"
        cosmetic="shades"
      />,
    );
    const root = container.querySelector("[data-jago-v2]");
    expect(root).toHaveAttribute("role", "img");
    expect(root).toHaveAttribute("aria-label", "Jago the PESU Pulse elephant");
    expect(root).toHaveAttribute("data-jago-pose", "thinking");
    expect(root).toHaveAttribute("data-jago-animation", "thinking");
    expect(root).toHaveAttribute("data-jago-cosmetic", "shades");
    expect(root?.className).toContain("jago2--animated");
    expect(root?.className).toContain("jago2--thinking");
  });

  it("keeps cosmetic slots and cheer effects scoped to their states", () => {
    const { container, rerender } = render(
      <JagoFullBody className="h-20 w-auto" cosmetic="scholar" />,
    );
    expect(container.querySelectorAll("img")).toHaveLength(16);
    expect(container.querySelectorAll(".jago2-sparkle")).toHaveLength(0);

    rerender(
      <JagoFullBody className="h-20 w-auto" animated animation="cheer" />,
    );
    expect(container.querySelectorAll(".jago2-sparkle")).toHaveLength(6);
    expect(container.querySelectorAll(".jago2-confetti")).toHaveLength(10);
  });

  it("maps the legacy Jago icon props onto the v2 character", () => {
    const { container } = render(
      <Jago className="size-14" animated mood="wave" />,
    );
    const body = container.querySelector("[data-jago-v2]");
    expect(body).toHaveAttribute("data-jago-animation", "wave");
    expect(body).toHaveAttribute("data-jago-pose", "greeting");
  });

  it("wears the Figma Santa hat overlay in holiday mode", () => {
    const { container, rerender } = render(
      <JagoFullBody
        className="h-[125px] w-[108px]"
        holiday
        cosmetic="scholar"
      />,
    );
    const body = container.querySelector("[data-jago-v2]");
    expect(body).toHaveAttribute("data-jago-holiday", "true");
    expect(body?.className).not.toContain("jago2--cosmetic-scholar");
    const hat = container.querySelector(".jago2-holiday-hat");
    expect(hat).not.toBeNull();
    expect(hat).toHaveAttribute("aria-hidden", "true");
    expect(hat?.className).toContain("pointer-events-none");

    rerender(<JagoFullBody className="h-[125px] w-[108px]" />);
    expect(container.querySelector(".jago2-holiday-hat")).toBeNull();
    expect(container.querySelector("[data-jago-v2]")).toHaveAttribute(
      "data-jago-holiday",
      "false",
    );
  });

  it("renders the holiday halo at the Figma dark and light opacities", () => {
    const { container, rerender } = render(<JagoHolidayHalo light />);
    const halo = container.querySelector("[data-jago-halo]");
    expect(halo).toHaveStyle({ opacity: "0.15" });
    expect(halo?.className).toContain("blur-[24px]");
    expect(halo?.className).toContain("size-[108px]");
    expect(halo?.className).toContain("bg-[#F5C451]");

    rerender(<JagoHolidayHalo light={false} />);
    expect(container.querySelector("[data-jago-halo]")).toHaveStyle({
      opacity: "0.1",
    });
  });
});
