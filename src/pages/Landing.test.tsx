import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { renderLanding } from "../entry-server";
import { LANDING_TITLE } from "../lib/landingContent";
import { LandingPage } from "./Landing";

describe("public landing page", () => {
  it("renders the search-facing hero, features, privacy and FAQ content", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Your whole semester, on one pulse.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Open PESU Pulse" })[0],
    ).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(screen.getByRole("link", { name: "Read Trust & Privacy" })).toHaveAttribute(
      "href",
      "/trust",
    );
    expect(screen.getByText("Today at a glance")).toBeInTheDocument();
    expect(
      screen.getByLabelText("PESU Pulse 57-second product demo"),
    ).toHaveAttribute("poster", "/demo-poster.jpg");
    expect(screen.getAllByText(/Projected SGPA/i).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Prof\. CNR Rao Scholarship/),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/₹3,000/).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Unofficial student project, not a PESU product/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "What is PESU Pulse?",
      }),
    ).toBeInTheDocument();
    expect(document.title).toBe(LANDING_TITLE);
  });

  it("server-renders the landing copy and FAQ for crawlers", () => {
    const { html, jsonLd } = renderLanding();
    expect(html).toContain("Your whole semester, on one pulse.");
    expect(html).toContain("See it in motion.");
    expect(html).toContain('poster="/demo-poster.jpg"');
    expect(html).not.toContain("Know exactly how many classes you can skip.");
    expect(html).toContain("Prof. CNR Rao Scholarship");
    expect(html).toContain("What is PESU Pulse?");
    expect(JSON.stringify(jsonLd)).toContain("FAQPage");
    expect(JSON.stringify(jsonLd)).toContain("VideoObject");
  });
});
