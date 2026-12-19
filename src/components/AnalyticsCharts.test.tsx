import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { shortDate } from "../lib/format";
import {
  DauBarChart,
  ProgressRing,
  RangeToggle,
  StudyActivityChart,
} from "./AnalyticsCharts";

const POINTS = [
  { date: "2026-12-18", dau: 5, reviews: 12, goals_met: 2 },
  { date: "2026-12-19", dau: 10, reviews: 4, goals_met: 1 },
  { date: "2026-12-20", dau: 0, reviews: 0, goals_met: 0 },
];

describe("analytics range toggle", () => {
  it("switches between 7 and 30 day windows accessibly", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <RangeToggle value={7} onChange={onChange} label="Average DAU window" />,
    );
    const seven = screen.getByRole("button", { name: "7d" });
    const thirty = screen.getByRole("button", { name: "30d" });
    expect(seven).toHaveAttribute("aria-pressed", "true");
    expect(thirty).toHaveAttribute("aria-pressed", "false");
    await user.click(thirty);
    expect(onChange).toHaveBeenCalledWith(30);
  });
});

describe("daily active bar chart", () => {
  it("labels bars, selects a day, and shows exact detail values", async () => {
    const user = userEvent.setup();
    render(<DauBarChart points={POINTS} />);

    const bars = screen.getAllByRole("button");
    expect(bars).toHaveLength(3);
    const latest = screen.getByRole("status", {
      name: /Selected day details/,
    });
    expect(latest.textContent).toContain("0 active");
    expect(screen.getAllByText(shortDate("2026-12-18")).length).toBeGreaterThan(0);

    const peak = screen.getByRole("button", {
      name: `${shortDate("2026-12-19")}: 10 active, 4 reviews, 1 goals met`,
    });
    expect(peak).toHaveAttribute("aria-pressed", "false");
    await user.click(peak);
    expect(peak).toHaveAttribute("aria-pressed", "true");
    const selected = screen.getByRole("status", {
      name: /Selected day details/,
    });
    expect(selected.textContent).toContain("10 active");
    expect(selected.textContent).toContain("4 reviews");
    expect(selected.textContent).toContain("1 goals met");
  });

  it("shows an empty state when there are no points", () => {
    render(<DauBarChart points={[]} />);
    expect(
      screen.getByText("No daily activity recorded in this window yet."),
    ).toBeInTheDocument();
  });
});

describe("study activity chart", () => {
  it("shows review/goal totals and selects a day", async () => {
    const user = userEvent.setup();
    render(<StudyActivityChart points={POINTS} />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
    const first = screen.getByRole("button", {
      name: `${shortDate("2026-12-18")}: 12 reviews, 2 goals met`,
    });
    await user.click(first);
    const detail = screen.getByRole("status", {
      name: /Selected study day details/,
    });
    expect(detail.textContent).toContain("12 reviews");
    expect(detail.textContent).toContain("2 goals met");
    expect(detail.textContent).toContain("5 active");
  });
});

describe("progress ring", () => {
  it("renders a labelled circular gauge with clamped percentage", () => {
    render(
      <ProgressRing
        value={42.4}
        label="DAU / MAU"
        detail="4 of 10 monthly active today"
      />,
    );
    const ring = screen.getByRole("progressbar", { name: "DAU / MAU" });
    expect(ring).toHaveAttribute("aria-valuenow", "42");
    expect(ring).toHaveAttribute("aria-valuetext", "42.4%");
    expect(screen.getByText("42%")).toBeInTheDocument();
    expect(screen.getByText("4 of 10 monthly active today")).toBeInTheDocument();
  });

  it("clamps values above 100%", () => {
    render(<ProgressRing value={130} label="Over" detail="clamped" />);
    const ring = screen.getByRole("progressbar", { name: "Over" });
    expect(ring).toHaveAttribute("aria-valuenow", "100");
    expect(within(ring.parentElement as HTMLElement).getByText("100%")).toBeInTheDocument();
  });
});
