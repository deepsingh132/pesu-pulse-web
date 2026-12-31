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

  it("projects the Distinction Award between 7.75 and 8.50 SGPA", () => {
    render(<ScholarshipPrediction program="MCA" sgpa={8.0} />);
    expect(
      screen.getByRole("heading", { name: "Distinction Award" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/₹3,000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Gain \+0.50 SGPA to reach the 8.50 CNR Rao benchmark/)).toBeInTheDocument();
  });

  it("shows the benchmark gap when no award is projected", () => {
    render(<ScholarshipPrediction program="MCA" sgpa={7.03} />);
    expect(
      screen.getByRole("heading", { name: "No award projected" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/needs \+0.72 to reach the 7.75 Distinction Award benchmark/)).toBeInTheDocument();
  });

  it("still projects Distinction for other courses without applying MCA batch seats", () => {
    render(<ScholarshipPrediction program="B.Tech CSE" sgpa={8.0} />);
    expect(
      screen.getByRole("heading", { name: "Distinction Award" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/configured for the MCA batch/)).toBeInTheDocument();
    expect(screen.queryByText("24 seats")).not.toBeInTheDocument();
  });
});
