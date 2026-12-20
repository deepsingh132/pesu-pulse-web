import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Jago } from "./Jago";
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
});
