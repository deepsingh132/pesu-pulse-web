import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { ScholarshipPrediction } from "./ScholarshipPrediction";

describe("ScholarshipPrediction", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("projects MRD for MCA with the 477 batch seat bands", () => {
    render(<ScholarshipPrediction program="MCA" sgpa={9.12} />);
    expect(
      screen.getByRole("heading", { name: "Prof. MRD Scholarship" }),
    ).toBeInTheDocument();
    expect(screen.getByText("24 seats")).toBeInTheDocument();
    expect(screen.getByText("95 seats")).toBeInTheDocument();
    expect(screen.getByText("119 students")).toBeInTheDocument();
    expect(screen.getByText(/clears the 9.00 MRD benchmark/)).toBeInTheDocument();
    const batchInput = screen.getByLabelText("Course batch size");
    expect(batchInput).toHaveValue("477");
    expect(batchInput).toHaveAccessibleDescription(/MCA preset · 477 students/);
    expect(screen.getByText(/MCA preset · 477 students/)).toBeInTheDocument();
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

  it("shows Distinction for non-MCA courses and lets them enter their own batch size for MRD/CNR seats", () => {
    render(<ScholarshipPrediction program="B.Tech." branch="CSE" sgpa={8.0} />);
    expect(
      screen.getByRole("heading", { name: "Distinction Award" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("24 seats")).not.toBeInTheDocument();
    expect(screen.getAllByText("Set batch size")).toHaveLength(3);
    expect(
      screen.getByText(/Enter your course batch strength to calculate MRD \/ CNR Rao seat bands for B\.Tech\. · CSE/),
    ).toBeInTheDocument();

    const input = screen.getByLabelText("Course batch size");
    fireEvent.change(input, { target: { value: "123" } });
    expect(screen.getByText("6 seats")).toBeInTheDocument();
    expect(screen.getByText("25 seats")).toBeInTheDocument();
    expect(screen.getByText("31 students")).toBeInTheDocument();
    expect(screen.getByText(/Ranks 1–6 · 9\.00\+ benchmark/)).toBeInTheDocument();
    expect(screen.getByText(/Ranks 7–31 · 8\.50\+ benchmark/)).toBeInTheDocument();
    expect(
      screen.getByText(/Top 25% of 123 · B\.Tech\. · CSE batch/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Calculation: top 5% of 123 = 6 seats; next 20% = 25 seats; top 25% = 31 students/)).toBeInTheDocument();
  });

  it("applies MRD and CNR Rao to non-MCA courses with their own batch calculation", () => {
    render(<ScholarshipPrediction program="B.Tech." branch="CSE" sgpa={9.2} />);
    expect(
      screen.getByRole("heading", { name: "Prof. MRD Scholarship" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("24 seats")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Course batch size"), {
      target: { value: "120" },
    });
    expect(screen.getByText("6 seats")).toBeInTheDocument();
    expect(screen.getByText("24 seats")).toBeInTheDocument();
    expect(screen.getByText("30 students")).toBeInTheDocument();
    expect(
      screen.getByText(/In your B\.Tech\. · CSE batch of 120, top 5% = 6 seats \(ranks 1–6\)/),
    ).toBeInTheDocument();
  });

  it("lets MCA users adjust the preset batch size and reset it to 477", () => {
    render(<ScholarshipPrediction program="MCA" sgpa={9.12} />);
    const input = screen.getByLabelText("Course batch size");
    fireEvent.change(input, { target: { value: "400" } });
    expect(screen.getByText("20 seats")).toBeInTheDocument();
    expect(screen.getByText("80 seats")).toBeInTheDocument();
    expect(screen.getByText("100 students")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reset to 477" }));
    expect(input).toHaveValue("477");
    expect(screen.getByText("24 seats")).toBeInTheDocument();
  });
});
