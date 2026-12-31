import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ScholarshipPrediction } from "./ScholarshipPrediction";

describe("ScholarshipPrediction", () => {
  it("projects MRD for an MCA SGPA at or above 9.00", () => {
    render(<ScholarshipPrediction program="MCA" sgpa={9.12} />);
    expect(screen.getByRole("heading", { name: "Prof. MRD Scholarship" })).toBeInTheDocument();
    expect(screen.getByText("24 seats")).toBeInTheDocument();
    expect(screen.getByText("95 seats")).toBeInTheDocument();
    expect(screen.getByText("119 students")).toBeInTheDocument();
    expect(screen.getByText(/clears the 9.00 MRD benchmark/)).toBeInTheDocument();
  });

  it("projects CNR Rao between 8.50 and 9.00 and shows the MRD gap", () => {
    render(<ScholarshipPrediction program="Master of Computer Applications" sgpa={8.72} />);
    expect(
      screen.getByRole("heading", { name: "Prof. CNR Rao Scholarship" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/0.28 more SGPA reaches the 9.00 MRD benchmark/)).toBeInTheDocument();
  });

  it("shows the benchmark gap when no scholarship is projected", () => {
    render(<ScholarshipPrediction program="MCA" sgpa={7.03} />);
    expect(
      screen.getByRole("heading", { name: "No scholarship projected" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/needs \+1.47 to reach the 8.50 CNR Rao benchmark/)).toBeInTheDocument();
  });

  it("does not apply the MCA 477 batch seats to other courses", () => {
    render(<ScholarshipPrediction program="B.Tech CSE" sgpa={9.2} />);
    expect(screen.getByText(/configured for the/)).toBeInTheDocument();
    expect(screen.queryByText("24 seats")).not.toBeInTheDocument();
  });
});
