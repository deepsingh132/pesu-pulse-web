import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CompanyLogo } from "./CompanyLogo";

describe("CompanyLogo", () => {
  it("renders a lazy decorative self-hosted logo image when provided", () => {
    render(<CompanyLogo name="IBM" logoUrl="/api/placements/companies/3/logo" />);
    const image = document.querySelector("img");
    expect(image).not.toBeNull();
    expect(image).toHaveAttribute("src", "/api/placements/companies/3/logo");
    expect(image).toHaveAttribute("alt", "");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
    expect(screen.queryByText("IBM")).not.toBeInTheDocument();
  });

  it("uses a deterministic monogram fallback when no logo exists", () => {
    const { rerender } = render(<CompanyLogo name="Goldman Sachs" />);
    expect(screen.getByText("GS")).toBeInTheDocument();
    rerender(<CompanyLogo name="IBM" />);
    expect(screen.getByText("IBM")).toBeInTheDocument();
    rerender(<CompanyLogo name="Unknown" logoUrl={null} />);
    expect(screen.getByText("UNK")).toBeInTheDocument();
  });

  it("falls back to the monogram when the image fails to load", () => {
    render(<CompanyLogo name="Goldman Sachs" logoUrl="/api/placements/companies/89/logo" />);
    const image = document.querySelector("img");
    expect(image).not.toBeNull();
    fireEvent.error(image!);
    expect(screen.getByText("GS")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });
});
