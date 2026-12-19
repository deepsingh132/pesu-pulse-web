import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AuditPager } from "./AuditPager";

function renderPager(
  overrides: Partial<Parameters<typeof AuditPager>[0]> = {},
) {
  const props = {
    total: 45,
    offset: 20,
    limit: 20,
    page: 2,
    pages: 3,
    hasPrevious: true,
    hasMore: true,
    loading: false,
    onPrevious: vi.fn(),
    onNext: vi.fn(),
    ...overrides,
  };
  render(<AuditPager {...props} />);
  return props;
}

describe("AuditPager", () => {
  it("shows the visible range and navigates between pages", async () => {
    const user = userEvent.setup();
    const props = renderPager();

    expect(
      screen.getByText("Showing 21–40 of 45 entries · Page 2 of 3"),
    ).toBeInTheDocument();
    const previous = screen.getByRole("button", { name: "Previous" });
    const next = screen.getByRole("button", { name: "Next" });
    expect(previous).toBeEnabled();
    expect(next).toBeEnabled();

    await user.click(previous);
    expect(props.onPrevious).toHaveBeenCalledTimes(1);
    await user.click(next);
    expect(props.onNext).toHaveBeenCalledTimes(1);
  });

  it("disables unavailable navigation and shows the last partial range", () => {
    renderPager({
      total: 45,
      offset: 40,
      page: 3,
      hasPrevious: true,
      hasMore: false,
    });
    expect(
      screen.getByText("Showing 41–45 of 45 entries · Page 3 of 3"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("handles an empty trail", () => {
    renderPager({
      total: 0,
      offset: 0,
      page: 1,
      pages: 1,
      hasPrevious: false,
      hasMore: false,
    });
    expect(screen.getByText("No audit entries")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("supports custom item and empty labels", () => {
    renderPager({ itemLabel: "accounts", emptyLabel: "No accounts" });
    expect(
      screen.getByText("Showing 21–40 of 45 accounts · Page 2 of 3"),
    ).toBeInTheDocument();
  });
});
