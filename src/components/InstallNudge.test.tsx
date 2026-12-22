import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InstallNudge } from "./InstallNudge";

function GoToLogin() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate("/login")}>
      Go to login
    </button>
  );
}

beforeEach(() => {
  localStorage.removeItem("pulse:install-prompt-until");
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe("InstallNudge", () => {
  it("hides after the app redirects to an auth page", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <GoToLogin />
        <InstallNudge />
      </MemoryRouter>,
    );

    act(() => {
      vi.advanceTimersByTime(2300);
    });
    expect(
      screen.getByRole("region", { name: "Install PESU Pulse" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Go to login" }));
    expect(
      screen.queryByRole("region", { name: "Install PESU Pulse" }),
    ).not.toBeInTheDocument();
  });
});
