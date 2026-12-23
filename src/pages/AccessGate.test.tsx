import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccessGate } from "./AccessGate";
import type { User } from "../lib/types";

const mocks = vi.hoisted(() => {
  class ApiError extends Error {
    status: number;
    constructor(message: string, status = 400) {
      super(message);
      this.name = "ApiError";
      this.status = status;
    }
  }
  return {
    ApiError,
    api: { post: vi.fn() },
    auth: {
      current: null as User | null,
      refresh: vi.fn(),
      logout: vi.fn(),
    },
    toast: { push: vi.fn() },
  };
});

vi.mock("../lib/api", () => ({ api: mocks.api, ApiError: mocks.ApiError }));
vi.mock("../context/Auth", () => ({
  useAuth: () => ({
    user: mocks.auth.current,
    refresh: mocks.auth.refresh,
    logout: mocks.auth.logout,
  }),
}));
vi.mock("../context/Toast", () => ({ useToast: () => mocks.toast }));

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 42,
    email: "aarav@example.com",
    display_name: "Aarav Sharma",
    is_admin: false,
    linked: false,
    srn: null,
    name: null,
    class_name: null,
    photo: null,
    section: null,
    branch: null,
    program: null,
    needs_relogin: false,
    access_status: "pending",
    status_reason: null,
    requested_at: "2026-12-23T08:00:00Z",
    approved_at: null,
    support_email: "support@pesupulse.app",
    gamification_enabled: true,
    onboarding_completed: true,
    platform_features: {},
    profile_frame: "none",
    theme_accent: "lime",
    jago_cosmetic: "none",
    profile_title: "",
    is_owner: false,
    email_verified: false,
    mfa_enabled: false,
    mfa_required: false,
    mfa_recent: false,
    mfa_step_up_minutes: 0,
    ...overrides,
  };
}

beforeEach(() => {
  mocks.auth.current = makeUser();
  mocks.auth.refresh.mockReset().mockResolvedValue(null);
  mocks.auth.logout.mockReset().mockResolvedValue(undefined);
  mocks.api.post.mockReset();
  mocks.toast.push.mockReset();
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AccessGate", () => {
  it("renders the two-step pending flow for an unverified email", () => {
    render(<AccessGate />);

    expect(
      screen.getByRole("heading", {
        name: "Two quick steps to unlock PESU Pulse.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Pending approval")).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("Verify your email")).toBeInTheDocument();
    expect(screen.getByText("Action needed")).toBeInTheDocument();
    expect(screen.getByText("Why we verify email")).toBeInTheDocument();
    expect(screen.getByText("Get approved by an admin")).toBeInTheDocument();
    expect(screen.getByText("15–30 min")).toBeInTheDocument();
    expect(screen.getByText("Action needed")).toBeInTheDocument();
    expect(screen.getByText("While you wait")).toBeInTheDocument();
    expect(
      screen.queryByText(/No PESU credentials have been stored/i),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Contact admin" }),
    ).toHaveAttribute(
      "href",
      "mailto:support@pesupulse.app?subject=PESU%20Pulse%20access%20request",
    );
  });

  it("shows the loading state and toast when resending verification", async () => {
    let resolveRequest: (() => void) | undefined;
    mocks.api.post.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    render(<AccessGate />);

    const button = screen.getByRole("button", {
      name: /Resend verification email/i,
    });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");

    resolveRequest?.();
    await waitFor(() =>
      expect(mocks.toast.push).toHaveBeenCalledWith(
        "Verification email sent. Check your inbox.",
        "success",
      ),
    );
    expect(button).not.toBeDisabled();
  });

  it("renders the verified receipt and active approval step", () => {
    mocks.auth.current = makeUser({ email_verified: true });
    render(<AccessGate />);

    expect(
      screen.getByRole("heading", {
        name: "Email verified — one step left.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Step 2 of 2")).toBeInTheDocument();
    expect(screen.getByText("Email verified")).toBeInTheDocument();
    expect(screen.getByText("Done")).toBeInTheDocument();
    expect(screen.getByText("In review")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Resend verification email/i }),
    ).not.toBeInTheDocument();
  });

  it("renders suspended and declined states with reasons and next steps", () => {
    mocks.auth.current = makeUser({
      access_status: "suspended",
      email_verified: true,
      status_reason: "Attendance sync flagged unusual activity.",
    });
    const { rerender } = render(<AccessGate />);

    expect(
      screen.getByRole("heading", { name: "Your access is paused." }),
    ).toBeInTheDocument();
    expect(screen.getByText("Access suspended")).toBeInTheDocument();
    expect(screen.getByText("Reason from admin")).toBeInTheDocument();
    expect(
      screen.getByText("Attendance sync flagged unusual activity."),
    ).toBeInTheDocument();
    expect(screen.getByText("What happens next")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Nothing is deleted while your access is paused — your data is still here.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Checked automatically every 60 seconds for updates."),
    ).toBeInTheDocument();

    mocks.auth.current = makeUser({
      access_status: "rejected",
      email_verified: true,
      status_reason: "We couldn't confirm your class and section.",
    });
    rerender(<AccessGate />);
    expect(
      screen.getByRole("heading", { name: "Your request wasn't approved." }),
    ).toBeInTheDocument();
    expect(screen.getByText("Access declined")).toBeInTheDocument();
    expect(screen.getByText("Your saved data is untouched.")).toBeInTheDocument();
  });

  it("reports check-status outcomes and handles the verification hand-off", async () => {
    mocks.auth.refresh.mockResolvedValueOnce(null).mockResolvedValueOnce(
      makeUser({ email_verified: false }),
    );
    const { rerender } = render(<AccessGate />);

    const check = screen.getByRole("button", { name: "Check status" });
    fireEvent.click(check);
    await waitFor(() =>
      expect(mocks.toast.push).toHaveBeenCalledWith(
        "Could not check your status right now. We'll keep trying.",
        "error",
      ),
    );

    mocks.auth.current = makeUser({ email_verified: true });
    rerender(<AccessGate />);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Get approved by an admin" }),
      ).toHaveFocus(),
    );
  });
});
