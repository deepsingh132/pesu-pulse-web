import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PlacementMarkdown } from "./PlacementMarkdown";

describe("PlacementMarkdown", () => {
  it("renders headings, bold labels, nested bullets and safe links", () => {
    const { container } = render(
      <PlacementMarkdown
        markdown={`# Interview & Offer — Acme
## Interview Experience

- **Round 1**
  - **Description:** Online assessment
  - **Key questions:** Graphs and OS
- **Round 2**
  - **Description:** System design

Paragraph with **bold** and [a link](https://example.com/story).
`}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Interview & Offer — Acme" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Interview Experience" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Round 1").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Description:").length).toBeGreaterThan(0);
    expect(screen.getByText("Graphs and OS")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "a link" });
    expect(link).toHaveAttribute("href", "https://example.com/story");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(container.querySelector("script")).toBeNull();
  });

  it("never renders raw HTML or unsafe link schemes as markup", () => {
    const { container } = render(
      <PlacementMarkdown
        markdown={`Hello <script>alert("xss")</script> and [bad](javascript:alert(1))

- <img src=x onerror=alert(1)>
`}
      />,
    );

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(container.textContent).toContain('<script>alert("xss")</script>');
    expect(container.textContent).toContain("bad");
  });

  it("renders numbered lists", () => {
    render(<PlacementMarkdown markdown={"1. First step\n2. Second step"} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "First step",
      "Second step",
    ]);
  });
});
