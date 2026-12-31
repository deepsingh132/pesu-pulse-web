import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { api } from "../lib/api";
import { IsaClassGraph } from "./IsaClassGraph";

describe("IsaClassGraph", () => {
  it("shows class average, personal comparison and highlighted bucket", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      available: true,
      subject_code: "UQ26CA652A",
      subject_name: "Data Structures",
      assessment: "ISA 1",
      max_marks: 40,
      your_score: 30.5,
      class_size: 19,
      average: 23.87,
      median: 30.5,
      highest: 38,
      difference: 6.63,
      percentile: 42.1,
      rank: 9,
      same_score: 3,
      buckets: [
        { label: "0 to 5", count: 2 },
        { label: "5 to 10", count: 0 },
        { label: "10 to 15", count: 6 },
        { label: "30 to 35", count: 3 },
        { label: "35 to 40", count: 8 },
      ],
      your_bucket: 3,
      stale: false,
    });
    try {
      render(
        <IsaClassGraph
          subjectCode="UQ26CA652A"
          assessment="ISA 1"
          subjectName="Data Structures"
        />,
      );
      await waitFor(() =>
        expect(screen.getByText(/Class distribution/)).toBeInTheDocument(),
      );
      expect(get).toHaveBeenCalledWith(
        "/results/graph?subject_code=UQ26CA652A&assessment=ISA+1",
      );
      expect(screen.getByText("19 students · average 23.9/40", { exact: false })).toBeInTheDocument();
      expect(screen.getByLabelText(/ISA marks distribution/)).toHaveAccessibleName(
        /0–5: 2 students/,
      );
      expect(screen.getByText("Your range: 30–35 (3 students)")).toBeInTheDocument();
      expect(screen.getByText("+6.6")).toBeInTheDocument();
      expect(screen.getByText("#9 / 19")).toBeInTheDocument();
      expect(screen.getByText("3 tied · above 42.1%")).toBeInTheDocument();
    } finally {
      get.mockRestore();
    }
  });

  it("shows unavailable reason without crashing", async () => {
    const get = vi
      .spyOn(api, "get")
      .mockResolvedValue({ available: false, reason: "Sync first." });
    try {
      render(
        <IsaClassGraph
          subjectCode="CS1"
          assessment="ISA 1"
          subjectName="Subject"
        />,
      );
      expect(await screen.findByText("Sync first.")).toBeInTheDocument();
    } finally {
      get.mockRestore();
    }
  });
});
