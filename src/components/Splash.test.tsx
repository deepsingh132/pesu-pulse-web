import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Splash } from "./Splash";

describe("Splash", () => {
  it("shows the PESU Pulse loading mark with the animated pulse line", () => {
    const { container } = render(<Splash />);
    expect(
      screen.getByRole("status", { name: "Loading PESU Pulse" }),
    ).toBeInTheDocument();
    expect(screen.getByText("PESU Pulse")).toBeInTheDocument();
    expect(container.querySelector(".splash-pulse-trace")).toBeInTheDocument();
  });
});
